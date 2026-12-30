/**
 * Combat Roll Math — Canonical Attack/Damage Resolver
 *
 * ARCHITECTURE: Single source of truth for combat bonus math.
 *
 * Both the actual roll path (attacks.js) and the breakdown/tooltip path
 * (weapons-engine.js → weapon-tooltip.js) delegate to resolveAttackBonus()
 * and resolveDamageBonus() here. This guarantees that sheets, tooltips, and
 * debug breakdowns never under- or over-report compared with the formulas
 * used in actual attack and damage rolls.
 *
 * Import graph:  attacks.js ──┐
 *                              ├──► combat-roll-math.js
 *               weapons-engine.js ┘
 *
 * Do NOT import attacks.js or weapons-engine.js from this module.
 */

import { evaluateStatePredicates } from "/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-state.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { isNpcStatblockMode } from "/systems/foundryvtt-swse/scripts/actors/npc/npc-mode-adapter.js";
import { getStockAttackFlatBonus, getStockDamageFormula } from "/systems/foundryvtt-swse/scripts/actors/droid/droid-mode-adapter.js";
import { buildStockDroidDamageFormula } from "/systems/foundryvtt-swse/scripts/domain/droids/stock-droid-damage-formula.js";
import {
  getDamageAbilityResolution,
  sizeUnresolvedError,
  getHalfLevelDamageBonus,
  getRangePenalty,
  getWeaponAttackAbility,
  getWeaponAttunementAndUpgradeModifiers,
  getWeaponFlatAttackBonus,
  getWeaponFlatDamageBonus,
  isVehicleWeapon,
  getCriticalMultiplier as getWeaponBaseCriticalMultiplier
} from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { CombatOptionResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js";
import { RageEngine } from "/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js";
import { ModifierEngine } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js";
import { ModifierUtils } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js";
import { getStackingRule, ModifierType } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js";
import { buildModifierLedger } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/modifier-breakdown-builder.js";
import { resolveAttackWeaponRuntime, resolveCanonicalAttackProficiency, resolveCanonicalAbilityAttackBonus, rangeBandForDistance, summarizeAttackRuntime, resolveCanonicalDamage, summarizeCanonicalDamage } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/attack-consumer.js";
import { WeaponRuntimeError, ERROR_CODES } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/errors.js";
import { replaceBaseDieSize, evaluateConditionalDamage } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/special-mechanics.js";
import { normalizeRangeBand, canonicalDamageRangePenalty } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/canonical-range.js";
import { ImplantEffectRules } from "/systems/foundryvtt-swse/scripts/engine/implants/ImplantEffectRules.js";
import { ScopedCombatFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feat/scoped-combat-feat-resolver.js";
import { SkillFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js";
import { resolveArmorUsageEffects } from "/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js";
import { ResolutionContext } from "/systems/foundryvtt-swse/scripts/engine/resolution/resolution-context.js";
import { RULES } from "/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-enum.js";
import { resolveTalentDamageContributions } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-talent-contributions.js";
import { infiltratorUnarmedStunDice } from "/systems/foundryvtt-swse/scripts/engine/combat/class-infiltrator-unarmed-stun.js";
import { isPistolWeapon } from "/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js";
import { markBonusFor, markDamageBonus } from "/systems/foundryvtt-swse/scripts/engine/combat/class-assassin-mark.js";
import { trustySidearmDamageBonus } from "/systems/foundryvtt-swse/scripts/engine/combat/class-gunslinger-trusty-sidearm.js";
import { collectSharedDamageDiceTerms } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-item-dice-contributions.js";
import { resolveVehicleWeaponDamage } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-weapon-damage.js";
import { findAidForAttack } from "/systems/foundryvtt-swse/scripts/engine/actions/aid-another/aid-another-records.js";
import { canonicalFeatSlug } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/ability-selector.js";
import { criticalPostMultiplierDice } from "/systems/foundryvtt-swse/scripts/engine/customization/modification-v2-runtime/modification-effects.js";

// ─────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

function actorHasTalentNamed(actor, names = []) {
  const wanted = new Set((Array.isArray(names) ? names : [names])
    .map(name => String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ''))
    .filter(Boolean));
  if (!wanted.size) return false;
  try {
    return Array.from(actor?.items ?? []).some(item => {
      if (item?.type !== 'talent') return false;
      // Phase 5D-H: canonical ability identity first; display name only for an ability that carries none
      const key = String(canonicalFeatSlug(item) ?? item.name ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
      return wanted.has(key);
    });
  } catch (_err) {
    return false;
  }
}

function actorHasFeatNamed(actor, names = []) {
  const wanted = new Set((Array.isArray(names) ? names : [names])
    .map(name => String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ''))
    .filter(Boolean));
  if (!wanted.size) return false;
  try {
    return Array.from(actor?.items ?? []).some(item => {
      if (item?.type !== 'feat') return false;
      // Phase 5D-H: canonical ability identity first; display name only for an ability that carries none
      const key = String(canonicalFeatSlug(item) ?? item.name ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
      return wanted.has(key);
    });
  } catch (_err) {
    return false;
  }
}

function normalizeProficiencyKey(value = '') {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '')
    .replace(/weapons$/, 'weapon');
}

function weaponProficiencyCandidates(weapon) {
  const system = weapon?.system ?? {};
  const values = [
    weapon?.name,
    system.proficiency,
    system.proficiencyGroup,
    system.weaponProficiency,
    system.weaponGroup,
    system.group,
    system.weaponCategory,
    system.category,
    system.subcategory,
    system.type,
    system.weaponType
  ];
  const candidates = new Set(values.map(normalizeProficiencyKey).filter(Boolean));
  const text = values.filter(Boolean).join(' ').toLowerCase();
  if (text.includes('simple')) candidates.add('simpleweapon');
  if (text.includes('pistol')) candidates.add('pistol');
  if (text.includes('rifle')) candidates.add('rifle');
  if (text.includes('heavy')) candidates.add('heavyweapon');
  if (text.includes('advanced') && text.includes('melee')) candidates.add('advancedmeleeweapon');
  if (text.includes('lightsaber')) candidates.add('lightsaber');
  return candidates;
}

function actorWeaponProficiencyKeys(actor) {
  const keys = new Set();
  const addKey = (value) => {
    const key = normalizeProficiencyKey(value);
    if (key) keys.add(key);
  };

  try {
    const structured = actor?.system?.proficiencies?.weapon;
    if (structured instanceof Set) for (const entry of structured) addKey(entry);
    else if (Array.isArray(structured)) for (const entry of structured) addKey(entry);
    else if (structured && typeof structured === 'object') {
      for (const [key, value] of Object.entries(structured)) if (value === true) addKey(key);
    }

    const legacy = actor?.system?.weaponProficiencies ?? actor?.system?.proficiencies?.weapons;
    if (Array.isArray(legacy)) for (const entry of legacy) addKey(entry);
    else if (legacy && typeof legacy === 'object') {
      for (const [key, value] of Object.entries(legacy)) if (value === true) addKey(key);
    }

    const unlockWeapon = actor?._unlockGrants?.proficiencies?.weapon;
    if (unlockWeapon instanceof Set) for (const entry of unlockWeapon) addKey(entry);
    else if (Array.isArray(unlockWeapon)) for (const entry of unlockWeapon) addKey(entry);

    for (const item of actor?.items ?? []) {
      if (item?.type !== 'feat') continue;
      const name = normalizeProficiencyKey(item.name);
      if (name === 'advancedmeleeweaponproficiency') addKey('advancedmeleeweapon');
      if (name === 'lightsaberproficiency' || name === 'weaponproficiencylightsaber') addKey('lightsaber');
      if (!name.startsWith('weaponproficiency')) continue;
      if (name.includes('simple')) addKey('simpleweapon');
      if (name.includes('pistol')) addKey('pistol');
      if (name.includes('rifle')) addKey('rifle');
      if (name.includes('heavy')) addKey('heavyweapon');
      if (name.includes('advancedmelee')) addKey('advancedmeleeweapon');
      if (name.includes('lightsaber')) addKey('lightsaber');
    }
  } catch (_err) {
    return keys;
  }

  return keys;
}

function actorHasWeaponProficiencyForWeapon(actor, weapon) {
  const candidates = weaponProficiencyCandidates(weapon);
  if (!candidates.size) return false;
  const proficiencies = actorWeaponProficiencyKeys(actor);
  for (const candidate of candidates) {
    if (proficiencies.has(candidate)) return true;
    if (candidate.endsWith('weapon') && proficiencies.has(candidate.replace(/weapon$/, ''))) return true;
    if (proficiencies.has(`${candidate}weapon`)) return true;
  }
  return false;
}

function currentCombatEncounterId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : 'out-of-combat';
}

function inquisitionAttackBonus(actor, context = {}) {
  if (!actorHasTalentNamed(actor, 'Inquisition')) return 0;
  const target = getTargetActorFromOptions(context);
  if (!target || !actorHasFeatNamed(target, 'Force Sensitivity')) return 0;
  return 1;
}

function unsettlingPresenceAttackPenalty(actor) {
  const state = actor?.getFlag?.('foundryvtt-swse', 'forceAdept.unsettlingPresence') ?? null;
  if (!state || state.encounterId !== currentCombatEncounterId()) return 0;
  return Number(state.attackPenalty ?? -2) || -2;
}

function actorIsProficientForAttack(actor, weapon) {
  const explicit = weapon?.system?.proficient;
  if (explicit !== false) return true;
  if (ImplantEffectRules.ignoresWeaponProficiencyPenalty(actor, weapon)) return true;
  if (actorHasTalentNamed(actor, 'Spacehound') && isVehicleWeapon(weapon)) return true;
  return actorHasWeaponProficiencyForWeapon(actor, weapon);
}

// Phase 5D-A: canonical weapons resolve proficiency per selected profile through the weapon-runtime resolver;
// Implant / Spacehound are supplied as its explicit integration inputs, not reimplemented. Legacy path above is unchanged.
function resolveCanonicalProficiencyForAttack(runtime, actor, weapon) {
  return resolveCanonicalAttackProficiency(runtime, actor, {
    ignoresProficiencyPenalty: ImplantEffectRules.ignoresWeaponProficiencyPenalty(actor, weapon) === true,
    spacehoundVehicleWeapon: actorHasTalentNamed(actor, 'Spacehound') && isVehicleWeapon(weapon)
  });
}

function shootingIntoMeleePenalty(actor, context = {}) {
  const applies = context.shootingIntoMelee === true
    || context.firingIntoMelee === true
    || context.rangedIntoMelee === true
    || context.targetInMelee === true;
  if (!applies) return 0;
  if (actorHasFeatNamed(actor, 'Precise Shot')) return 0;
  const penalty = Number(context.shootingIntoMeleePenalty ?? context.firingIntoMeleePenalty ?? -5);
  return Number.isFinite(penalty) ? penalty : -5;
}

function asArray(value) {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}

function normalizeRollKey(value = '') {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase();
}

function buildEffectIntentRollContext(weapon, options = {}, extra = {}) {
  const system = weapon?.system ?? {};
  const weaponGroup = options.weaponGroup
    ?? system.weaponGroup ?? system.group ?? system.proficiencyGroup ?? system.category ?? '';
  const weaponCategory = options.weaponCategory ?? options.attackType
    ?? system.weaponCategory ?? system.category ?? system.type
    ?? system.meleeOrRanged ?? system.weaponRangeType ?? '';
  const damageType = options.damageType ?? system.damageType ?? system.damage?.type ?? '';
  const damageTypes = [
    ...asArray(options.damageTypes),
    ...asArray(system.damageTypes),
    ...asArray(damageType)
  ].map(normalizeRollKey).filter(Boolean);
  return {
    ...(options || {}),
    ...(extra || {}),
    item: weapon,
    itemId: weapon?.id ?? weapon?._id ?? options.itemId ?? options.weaponId ?? '',
    weapon,
    weaponId: weapon?.id ?? weapon?._id ?? options.weaponId ?? '',
    weaponGroup,
    group: weaponGroup,
    weaponCategory,
    category: weaponCategory,
    attackType: weaponCategory,
    damageType,
    damageTypes,
    customTags: Array.isArray(options.customTags) ? options.customTags : []
  };
}

function actorHpValueForSithEffects(actor) {
  return Number(
    actor?.system?.hp?.value ??
    actor?.system?.hitPoints?.value ??
    actor?.system?.attributes?.hp?.value ?? 1
  ) || 0;
}

function sourceActorStillThreatening(sourceActorId) {
  if (!sourceActorId) return true;
  const source = game?.actors?.get?.(sourceActorId) ?? null;
  if (!source) return true;
  return actorHpValueForSithEffects(source) > 0;
}

function activeSithCommanderEffect(actor, key) {
  const state = actor?.getFlag?.('foundryvtt-swse', `sithCommander.${key}`) ?? null;
  if (!state || state.encounterId !== currentCombatEncounterId()) return null;
  if (key === 'focusTerror') {
    const round = Number(game?.combat?.round ?? 0) || 0;
    const expires = Number(state.expiresAfterRound ?? 0) || 0;
    if (expires > 0 && round > expires) return null;
  }
  if (key === 'inciteRage' && !sourceActorStillThreatening(state.sourceActorId)) return null;
  return state;
}

function sithCommanderAttackModifier(actor) {
  let total = 0;
  const focus = activeSithCommanderEffect(actor, 'focusTerror');
  if (focus) total += Number(focus.attackPenalty ?? -2) || -2;
  const rage = activeSithCommanderEffect(actor, 'inciteRage');
  if (rage) total += Number(rage.attackBonus ?? 1) || 1;
  return total;
}

function rapidAlchemyDamageBonusInternal(actor, weapon) {
  const state = rapidAlchemyState(actor);
  if (!state?.sacrificePending) return 0;
  return weaponMatchesId(weapon, state.weaponId) ? Number(state.damageBonus ?? 5) || 5 : 0;
}

// P5C-RATCHET-AMEND-35: Aid Another, attack-roll side, DECLARED CONTEXT. The table declares that this attack roll was aided by an ally
// (`aidedByAlly`, same name and parsing as the Skill Engine consumer) or that the opponent was interfered with (`aidAnotherInterference`).
// Core Rulebook, Aid Another: a successful aid attack gives a single ally +2 on its attack roll; a successful interference gives the opponent
// -2 on its next attack roll; no bonus type is printed (untyped, as the skill side). Owner ruling 2026-12-30 (AID-ATTACK-RQ-001): ordinary
// Aid Another is ONE +2 aid bonus per recipient roll; several helpers do not stack. Published exception modeled: Scavenger's Guide to Droids,
// HKB-3 Hunter-Killer Droid "Simultaneous Fire" (multiple HKB-3 droids using Aid Another stack their attack bonuses), declared as
// `aidAnotherSimultaneousFireAiders` (a count of HKB-3 aiders). Talent riders that change an aid value are NOT encoded (recorded gap).
// Nothing here verifies that assistance was possible or that the aid roll succeeded; the GM may overrule. Provenance is `player-declared`,
// or `gm-confirmed` only when the acting user really is a GM (a caller-supplied source string alone never elevates). No cross-actor writes.
const AID_DECLARED_SOURCES = ['player-declared', 'gm-confirmed'];
function isDeclaredTrue(v) { return v === true || v === 'true' || v === 1 || v === '1'; }
function readAidDeclaration(context = {}, key) {
  return context?.[key] ?? context?.workflowContext?.[key];
}
export function resolveDeclaredAidContributions(context = {}, existingContributions = [], { actor = null } = {}) {
  const wanted = (readAidDeclaration(context, 'aidAnotherSource') ?? 'player-declared');
  let aidSource = AID_DECLARED_SOURCES.includes(wanted) ? wanted : 'player-declared';
  if (aidSource === 'gm-confirmed' && globalThis.game?.user?.isGM !== true) aidSource = 'player-declared';
  const already = (test) => (Array.isArray(existingContributions) ? existingContributions : [])
    .some(c => typeof c?.id === 'string' && test(c.id));
  const entry = (id, value, name, description, extra = {}) => ({
    id, sourceId: 'aid-another', source: 'aid-another', sourceName: name, type: 'untyped', value,
    target: 'global.attack', enabled: true, aidSource, description, ...extra
  });
  const out = [];
  const perAid = SkillFeatResolver.AID_ANOTHER_BASE_BONUS;
  const sfRaw = Number(readAidDeclaration(context, 'aidAnotherSimultaneousFireAiders'));
  const sfCount = Number.isInteger(sfRaw) && sfRaw >= 1 ? sfRaw : 0;
  if (!already(id => id === 'aid-another' || id.startsWith('aid-another-simultaneous-fire'))) {
    const gmConfirmed = globalThis.game?.user?.isGM === true;
    if (sfCount >= 2 && gmConfirmed) {
      for (let i = 1; i <= sfCount; i++) {
        out.push(entry(`aid-another-simultaneous-fire-${i}`, perAid, 'Aid Another (HKB-3 Simultaneous Fire)',
          `Aid Another: +${perAid} (${aidSource}: HKB-3 Simultaneous Fire aider ${i} of ${sfCount}; published exception, attack bonuses stack; GM-confirmed)`));
      }
    } else if (sfCount >= 1 || isDeclaredTrue(readAidDeclaration(context, 'aidedByAlly'))) {
      // AMEND-44: the single aid bonus needs a RECORDED, successful aid attack bound to this recipient and this opponent (unconsumed). A bare
      // declaration no longer grants it; it is not re-declarable every roll. The attack roll consumes the record once (attacks.js).
      const targetActor = getTargetActorFromOptions(context);
      const bound = findAidForAttack(actor, { opponentId: targetActor?.id ?? targetActor?._id ?? null });
      if (bound) {
        const note = sfCount >= 2
          ? '; stacking above one aid requires GM confirmation (HKB-3 Simultaneous Fire count not applied)'
          : '; one aid bonus per roll';
        out.push(entry('aid-another', Number(bound.bonus) || perAid, 'Aid Another',
          `Aid Another: +${Number(bound.bonus) || perAid} (${aidSource}: a successful aid attack by ${bound.aiderId ?? 'an ally'} is recorded for this attacker${note}; consumed by this attack roll; the GM may overrule)`,
          { aidOperationId: bound.id }));
      }
    }
  }
  if (!already(id => id === 'aid-another-interference') && isDeclaredTrue(readAidDeclaration(context, 'aidAnotherInterference'))) {
    out.push(entry('aid-another-interference', -perAid, 'Aid Another (interference)',
      `Aid Another: -${perAid} (${aidSource}: this attacker was interfered with by an opponent's aid attack; the GM may overrule)`));
  }
  return out;
}

function forceItemState(weapon) {
  return weapon?.getFlag?.('foundryvtt-swse', 'forceItem') ?? weapon?.flags?.['foundryvtt-swse']?.forceItem ?? null;
}

function forceItemAttackBonus(actor, weapon) {
  const state = forceItemState(weapon);
  if (String(state?.attuned?.actorId ?? '') !== String(actor?.id ?? '')) return 0;
  return Number(state.attuned.attackBonus ?? 1) || 1;
}

function actorFromTargetRef(value) {
  if (!value) return null;
  if (value.actor?.items) return value.actor;
  if (value.items) return value;
  if (typeof value === 'string') return game?.actors?.get?.(value) ?? null;
  return null;
}

function actorFromTokenId(id) {
  if (!id) return null;
  return canvas?.tokens?.placeables?.find?.(token => String(token.id) === String(id) || String(token.document?.id) === String(id))?.actor ?? null;
}

function actorFromCombatantId(id) {
  if (!id) return null;
  const combatant = game?.combat?.combatants?.get?.(id)
    ?? Array.from(game?.combat?.combatants ?? []).find(c => String(c?.id) === String(id));
  return combatant?.actor ?? null;
}

function actorFromTargetContext(ctx = {}) {
  if (!ctx || typeof ctx !== 'object') return null;
  return actorFromTargetRef(ctx.actor)
    ?? actorFromTargetRef(ctx.target)
    ?? actorFromTokenId(ctx.tokenId)
    ?? actorFromCombatantId(ctx.combatantId)
    ?? actorFromTargetRef(ctx.actorId)
    ?? actorFromTargetRef(ctx.targetActorId)
    ?? actorFromTargetRef(ctx.targetId)
    ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Exported helpers (re-used by attacks.js)
// ─────────────────────────────────────────────────────────────────────────────

export function getTargetActorFromOptions(options = {}) {
  return actorFromTargetRef(options.targetActor)
    ?? actorFromTargetRef(options.target)
    ?? actorFromTargetContext(options.targetContext)
    ?? actorFromTargetContext(options.combatContext?.targetContext)
    ?? actorFromTargetContext(options.workflowContext?.targetContext)
    ?? actorFromTokenId(options.tokenId)
    ?? actorFromTokenId(options.targetTokenId)
    ?? actorFromCombatantId(options.combatantId)
    ?? actorFromTargetRef(options.actorId)
    ?? actorFromTargetRef(options.targetActorId)
    ?? actorFromTargetRef(options.targetId)
    ?? game.user?.targets?.first?.()?.actor
    ?? null;
}

export function weaponMatchesId(weapon, id) {
  if (!weapon || !id) return false;
  return String(weapon.id ?? weapon._id ?? '') === String(id);
}

export function rapidAlchemyState(actor) {
  const state = actor?.getFlag?.('foundryvtt-swse', 'rapidAlchemy') ?? null;
  if (!state || state.encounterId !== currentCombatEncounterId()) return null;
  return state;
}

export function rapidAlchemyAttackBonus(actor, weapon) {
  const state = rapidAlchemyState(actor);
  if (!state?.active || state?.sacrificed === true) return 0;
  return weaponMatchesId(weapon, state.weaponId) ? Number(state.attackBonus ?? 2) || 2 : 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Canonical resolvers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Published "cannot be Flanked" protection of a defender (Uncanny Dodge II, stock creatures that carry
 * RULES.CANNOT_BE_FLANKED as published data). Read through the one canonical rule snapshot; no actor-name
 * checks. Used by resolveAttackBonus() to withhold the flanking benefit and by the attack dialog to say why.
 * @returns {{prevented:boolean, rule:string|null}}
 */
export function getFlankingPrevention(targetActor) {
  const prevented = !!targetActor && new ResolutionContext(targetActor).hasRule(RULES.CANNOT_BE_FLANKED);
  return { prevented, rule: prevented ? RULES.CANNOT_BE_FLANKED : null };
}

export function resolveAttackBonus(actor, weapon, actionId = null, context = {}) {
  // PHASE 3 — Droid Stock-Statblock Authority: a stock-imported droid's
  // integrated weapon Items carry their PUBLISHED attack total in
  // system.attackBonus (see scripts/engine/import/stock-droid-importer-engine.js).
  // getWeaponFlatAttackBonus() below reads that same field as an ordinary
  // flat/enhancement bonus meant to be ADDED to BAB — for a stock droid that
  // would double-count the entire published total on top of BAB. The
  // published total REPLACES the BAB + ability + enhancement + proficiency
  // composition (those are already baked into the printed number), never
  // the whole roll — every situational/runtime modifier below (range,
  // firing into melee, condition track, attack penalty, combat options,
  // rage, talents, state effects, and every scoped/effect-intent bonus)
  // still applies on top of it, exactly as it would for a normal attack
  // roll. Decision logic for WHETHER a weapon uses the flat total lives in
  // getStockAttackFlatBonus() (droid-mode-adapter.js) so it stays a single,
  // unit-testable authority instead of duplicated inline here.
  const stockAttackFlat = getStockAttackFlatBonus(actor, weapon);
  const isStockDroidFlat = stockAttackFlat !== null;

  // Math Integrity Freeze, Attack Bonus round: an NPC statblock's own
  // published flat attack total (weapon.flags.foundryvtt-swse.npc.{useFlat,
  // flatAttackBonus}, populated by the NPC importer -- see
  // packs/nonheroic.db) follows the IDENTICAL contract as the stock-droid
  // branch immediately above: the printed number replaces BAB + ability +
  // enhancement + proficiency, never the whole roll. This branch used to be
  // an unconditional early `return` that skipped every situational
  // modifier below it (range, firing into melee, condition track, attack
  // penalty, combat options, rage, talents, state effects, armor ACP) --
  // the stock-droid branch's own doc comment already asserted it "mirrors
  // the NPC statblock-flat pattern," but the NPC branch had never actually
  // been corrected to match. It is folded into the same
  // isFlatOverride/flatOverrideValue composition below instead of returning
  // early, so a publicized-statblock NPC's range/condition-track/combat-
  // option modifiers reach its attack roll exactly like every other actor.
  let npcAttackFlat = null;
  if (!isStockDroidFlat && actor?.type === 'npc' && isNpcStatblockMode(actor)) {
    const npc = weapon?.flags?.['foundryvtt-swse']?.npc;
    if (npc?.useFlat === true && Number.isFinite(npc.flatAttackBonus)) {
      npcAttackFlat = Number(npc.flatAttackBonus) || 0;
    }
  }
  const isNpcFlat = npcAttackFlat !== null;
  const isFlatOverride = isStockDroidFlat || isNpcFlat;
  const flatOverrideValue = isStockDroidFlat ? stockAttackFlat : (isNpcFlat ? npcAttackFlat : 0);

  // Phase 5D-A: resolve the canonical weapon/selected profile first (throws WeaponRuntimeError for a bad canonical
  // identity/selection -- never a legacy fallback). For a canonical weapon the selected profile's branch is the attack
  // type seen by everything downstream (combat options, scoped feats, effect-intent context, default ability).
  const weaponRuntime = resolveAttackWeaponRuntime(weapon, context);
  if (weaponRuntime.source === 'canonical') {
    context = { ...context, weaponRuntime, ...(weaponRuntime.branch ? { attackType: weaponRuntime.branch } : {}) };
  }
  const bab = isFlatOverride ? 0 : SchemaAdapters.getBAB(actor);
  const attackOptionModifiers = CombatOptionResolver.collectAttackModifiers(actor, weapon, context);
  const abilityKey = getWeaponAttackAbility(actor, weapon, context);
  const abilityMod = isFlatOverride ? 0 : (SchemaAdapters.getAbilityMod(actor, abilityKey) + Number(attackOptionModifiers.attackAbilityBonus || 0));

  const miscBonus = isFlatOverride ? 0 : getWeaponFlatAttackBonus(weapon);
  // Phase 5D-I-D-E: a stated distance (squares, from the player/GM; no token geometry required) names the band through the wielder's
  // range facet (a granted range table such as Distant Discblade Throw's pistol range). An explicit rangeBand always wins.
  const distanceBand = (context.rangeBand == null && context.range == null && context.distanceSquares != null
    && weaponRuntime.source === 'canonical')
    ? rangeBandForDistance(weaponRuntime, actor, context.distanceSquares) : null;
  const rangeContext = distanceBand ? { ...context, rangeBand: distanceBand, weaponRuntime } : context;
  const rangePenalty = getRangePenalty(weapon, rangeContext);
  const firingIntoMeleePenalty = shootingIntoMeleePenalty(actor, context);
  const rageModifiers = RageEngine.collectAttackModifiers(actor, weapon, context);
  const ctPenalty = actor.system?.derived?.damage?.conditionPenalty ?? actor.system?.conditionTrack?.penalty ?? 0;
  const attackPenalty = actor.system?.attackPenalty ?? 0;
  // Flat-total (stock droid / NPC statblock) weapons never evaluate proficiency: the published total already bakes it in.
  const canonicalProficiency = (weaponRuntime.source === 'canonical' && !isFlatOverride)
    ? resolveCanonicalProficiencyForAttack(weaponRuntime, actor, weapon) : null;
  const proficient = canonicalProficiency ? canonicalProficiency.proficient : actorIsProficientForAttack(actor, weapon);
  // A stock-statblock droid's or NPC's published total already assumes
  // whatever proficiency the printed creature has with its own weapon — a
  // proficiency penalty must not be layered on top of either flat total.
  const proficiencyPenalty = isFlatOverride ? 0 : (proficient ? 0 : -5);
  // Phase 5D-I-D-E: an attack bonus a held ability grants with this weapon (Siang Lance Mastery +1; suppressed by an overlapping Weapon Focus)
  const abilityWeaponAttack = (weaponRuntime.source === 'canonical' && !isFlatOverride)
    ? resolveCanonicalAbilityAttackBonus(weaponRuntime, actor) : { total: 0, entries: [] };

  // Math Integrity Freeze, Attack Bonus round (blocker fix): an NPC's
  // flatAttackBonus is authored by the importer from the creature's PRINTED
  // sourcebook attack line (packs/nonheroic.db — e.g. "Goon"/"Dark Jedi"/
  // "Rodian Black Sun Vigo" all carry a persistent, unselected "Weapon
  // Focus" feat item alongside a useFlat weapon). A published SWSE
  // statblock's printed attack bonus already bakes in every PERSISTENT
  // trait the creature always has -- Weapon Focus, Weapon Specialization,
  // and similar scoped feat bonuses foremost among them -- unlike genuinely
  // roll-time/encounter-state modifiers (range, condition track, an
  // actively toggled combat option) which by definition cannot be baked
  // into a static number. No importer doc or rules text was found stating
  // the opposite (a prior audit, docs/audits/rolling-system-alignment-
  // phase-3.md, independently flagged this exact composition question as
  // "ambiguous — preserved, not guessed" for the vehicle-formula case).
  // Layering ScopedCombatFeatResolver's Weapon Focus bonus, or
  // TalentActionLinker's persistent talent bonus, on top of an NPC's
  // already-baked flat total would double-count it the moment that NPC's
  // Weapon Focus selection is ever properly recorded (today it silently
  // doesn't double-count only because imported NPC feat items happen to
  // carry no selection for ScopedCombatFeatResolver to match against --
  // an accident of import data shape, not a guaranteed contract). Both are
  // therefore suppressed for the NPC-flat branch specifically -- NOT the
  // stock-droid branch, whose own established composition contract
  // (already certified in an earlier round) is unchanged here.
  let talentBonus = 0;
  const TalentActionLinker = window.SWSE?.TalentActionLinker;
  if (!isNpcFlat && actionId && TalentActionLinker?.MAPPING) {
    const bonusInfo = TalentActionLinker.calculateBonusForAction(actor, actionId);
    talentBonus = bonusInfo?.value ?? 0;
  }

  let stateBonus = 0;
  try {
    if (actor?.items) {
      const enrichedContext = { weapon, ...context };
      for (const item of actor.items) {
        if (item.system?.executionModel !== 'PASSIVE' || item.system?.subType !== 'STATE') continue;
        const meta = item.system?.abilityMeta;
        if (!meta?.modifiers || !Array.isArray(meta.modifiers)) continue;
        for (const modifier of meta.modifiers) {
          const targets = Array.isArray(modifier.target) ? modifier.target : [modifier.target];
          const appliesToAttack = targets.some(t => t === 'attack' || t === 'attack.bonus');
          if (!appliesToAttack) continue;
          const predicatesMatch = evaluateStatePredicates(actor, modifier.predicates || [], enrichedContext);
          if (modifier.allowLegacyStateAttackBonus !== true) continue;
          if (predicatesMatch && modifier.value) stateBonus += modifier.value;
        }
      }
    }
  } catch (err) {
    console.error('[SWSE] Error evaluating PASSIVE/STATE in attack bonus:', err);
  }

  // Math Integrity Freeze, Attack Bonus round 3-4 (blocker fixes): typed,
  // collision-eligible attack contributions -- Basic Effect Intent
  // modifiers, situational contextual contributions (Charge, Flanking --
  // built by roll-config.js#computeAttackSituationalContext and threaded
  // through here via context.situationalContributions), any typed
  // combat-option contribution (Relentless Attack's competence bonus, Prime
  // Shot's circumstance bonus -- both emitted via attackOptionModifiers.
  // attackContributions instead of the flat attackBonus number they used to
  // fold into), and the CURRENT weapon's own typed attack.bonus
  // contributions (an attuned lightsaber's +1, an installed crystal/
  // upgrade's attack modifier -- combat-stat-rules.js#
  // getWeaponAttunementAndUpgradeModifiers(), weapon-scoped so another
  // equipped weapon's contributions never leak into this roll) -- must
  // resolve stacking TOGETHER, in ONE pass, not as separately pre-summed
  // numbers added afterward. Previously each was reduced to a scalar in
  // its own isolated stacking pass (or, for the combat-option and weapon
  // channels, not stacking-resolved -- or not even collected -- at all)
  // before being summed here, so a same-type collision across channels --
  // e.g. an Active Effect's +4 competence bonus and Charge's own +2
  // competence bonus -- would silently both apply in full (+6) instead of
  // only the higher winning (+4), per this codebase's own COMPETENCE
  // stacking rule (STACKING_RULES.competence === 'highestOnly'). Mirrors
  // the identical fix already shipped for the Grapple domain
  // (grappling-system.js#_rollGrappleBonus /
  // collectContextualGrappleModifiers's own doc comment) -- reusing the
  // same shared authority (ModifierUtils.resolveStacking()), not a new
  // attack-specific stacking engine.
  //
  // Deliberately NOT included here (structural mirrors of core arithmetic
  // already computed above -- adding them again would double-count them):
  // the weapon's flat enhancement bonus (system.combat.attack.bonus,
  // already read by getWeaponFlatAttackBonus() into miscBonus) and the
  // nonproficiency penalty (already computed into proficiencyPenalty).
  // getWeaponAttunementAndUpgradeModifiers() intentionally never emits
  // either of those two.
  //
  // Target-alias normalization: this project's Modifier vocabulary has two
  // historical spellings for an attack-roll bonus target -- 'global.attack'
  // (Effect Intent, situational, typed combat-option contributions) and
  // 'attack.bonus' (WeaponsEngine's weapon-sourced modifiers). Both must
  // resolve stacking in the SAME pass, not two universes keyed by
  // spelling. Normalized here, in memory only, immediately before
  // stacking resolution -- the original Modifier objects (and any
  // persisted item/actor data) are never mutated, and every other field
  // (source, sourceId, sourceName, type, value, priority) survives
  // verbatim into the ledger for provenance.
  const effectIntentModifiers = ModifierEngine.getEffectIntentModifiersForContext(
    actor, { context: buildEffectIntentRollContext(weapon, context, { rollType: 'attack' }), includeBroad: true }
  );
  const situationalContributions = Array.isArray(context.situationalContributions) ? context.situationalContributions : [];
  // AMEND-35: declared Aid Another joins the combat-option contributions, so it resolves in the SAME typed pool and pass.
  const declaredAidContributions = resolveDeclaredAidContributions(context, situationalContributions, { actor });
  const typedCombatOptionContributions = [
    ...(Array.isArray(attackOptionModifiers.attackContributions) ? attackOptionModifiers.attackContributions : []),
    ...declaredAidContributions
  ];
  // Math Integrity Freeze, Attack Bonus round 6: the SAME target resolver
  // the rest of this file already exports (getTargetActorFromOptions) is
  // reused here -- not a second target resolver -- so a CONDITIONAL_ATTACK
  // crystal (Heart of the Guardian, Hurikane) sees the roll's authoritative
  // target. No target resolvable at all yields no conditional contribution.
  const resolvedTargetActor = getTargetActorFromOptions(context);
  const weaponAttackContributions = getWeaponAttunementAndUpgradeModifiers(actor, weapon, { targetActor: resolvedTargetActor });
  const ATTACK_TARGET_ALIASES = new Set(['global.attack', 'attack.bonus']);
  const normalizeAttackModifierTarget = (mod) => (mod && mod.target !== 'global.attack' && ATTACK_TARGET_ALIASES.has(mod.target))
    ? { ...mod, target: 'global.attack' }
    : mod;
  // Flanking is resolved HERE, per attack, by the one resolver (CombatOptionResolver.resolveFlankingState): the dialog only
  // declares it. A declaration contributes only when CONFIRMED (authenticated GM user); a published CANNOT_BE_FLANKED
  // defender, a ranged attack or a vehicle attack withholds it. Withheld contributions stay in the ledger with the reason.
  const flankingDeclarations = situationalContributions.filter((mod) => mod && mod.type === ModifierType.FLANKING);
  const flankingResolution = flankingDeclarations.length
    ? CombatOptionResolver.resolveFlankingState({
        declared: true,
        attackType: context.attackType ?? null,
        domain: isVehicleWeapon(weapon) ? 'vehicle' : 'character',
        targetActor: resolvedTargetActor,
        user: game.user ?? null
      })
    : null;
  const preventedFlanking = flankingResolution && !flankingResolution.bonusAllowed ? flankingDeclarations : [];
  const allowedSituationalContributions = flankingResolution && flankingResolution.bonusAllowed
    ? situationalContributions
    : (preventedFlanking.length ? situationalContributions.filter((mod) => !preventedFlanking.includes(mod)) : situationalContributions);
  const typedAttackModifierPool = ModifierUtils.filterModifiers(
    [...effectIntentModifiers, ...allowedSituationalContributions, ...typedCombatOptionContributions, ...weaponAttackContributions]
      .map(normalizeAttackModifierTarget),
    'global.attack', true
  );
  const appliedTypedModifiers = ModifierUtils.resolveStacking(typedAttackModifierPool);
  const typedModifierTotal = ModifierUtils.sumModifiers(appliedTypedModifiers);
  // Math Integrity Freeze, Attack Bonus round 4: the suppression reason
  // must describe the ACTUAL stacking rule that suppressed this
  // contribution (per STACKING_RULES[type]), not a hardcoded "highestOnly"
  // string -- circumstance, for example, uses stackUnlessSameCircumstance, and a
  // suppressed circumstance contribution must never be mislabeled as
  // highestOnly.
  const describeStackingSuppression = (type) => {
    const rule = getStackingRule(type);
    if (rule === 'highestOnly') return `suppressed: another ${type} contribution has an equal or higher value and already applies (highestOnly stacking)`;
    if (rule === 'lowestOnly') return `suppressed: another ${type} contribution has an equal or lower value and already applies (lowestOnly stacking)`;
    if (rule === 'stackUnlessSameCircumstance') return `suppressed: another ${type} contribution for the same circumstance has an equal or higher value and already applies (stackUnlessSameCircumstance stacking)`;
    return `suppressed: another ${type} contribution already applies (${rule} stacking)`;
  };
  const suppressedTypedModifiers = [
    ...typedAttackModifierPool
      .filter(mod => !appliedTypedModifiers.includes(mod))
      .map(modifier => ({ modifier, reason: describeStackingSuppression(modifier.type) })),
    ...preventedFlanking.map(modifier => ({ modifier: normalizeAttackModifierTarget(modifier), reason: `withheld: ${flankingResolution.reason}` }))
  ];
  const typedModifierLedger = buildModifierLedger(appliedTypedModifiers, suppressedTypedModifiers, 'combat.attack');

  const combatOptionBonus = attackOptionModifiers.attackBonus || 0;
  const rageBonus = rageModifiers.attackBonus || 0;
  const sithMod = sithCommanderAttackModifier(actor);
  const inquisitionMod = inquisitionAttackBonus(actor, context);
  const unsettlingMod = unsettlingPresenceAttackPenalty(actor);
  const rapidAlchemyMod = rapidAlchemyAttackBonus(actor, weapon);
  const forceItemMod = forceItemAttackBonus(actor, weapon);
  // Suppressed for the NPC-flat branch — see the talentBonus comment above
  // (same "already baked into the printed total" risk; Weapon Focus is the
  // concrete, data-confirmed case).
  const scopedFeatBonus = isNpcFlat ? 0 : ScopedCombatFeatResolver.getBonus(actor, weapon, 'attack', context);

  // Math Integrity Freeze Batch 2A: worn body armor's Armor Check Penalty
  // (0 when proficient, its own listed value -- or the light/medium/heavy
  // category default when the item carries none -- when not) and every
  // active Energy Shield's ACP (which always applies once active,
  // proficient or not) both apply to attack rolls, not just skills. This
  // was previously missing from attack math entirely.
  const armorUsageEffects = resolveArmorUsageEffects(actor);
  const armorAcpPenalty = armorUsageEffects.attackCheckPenalty || 0;

  const total =
    flatOverrideValue +
    bab + abilityMod + miscBonus + rangePenalty + firingIntoMeleePenalty + attackPenalty + ctPenalty +
    proficiencyPenalty + abilityWeaponAttack.total + talentBonus + stateBonus + combatOptionBonus + rageBonus +
    sithMod + inquisitionMod + unsettlingMod + rapidAlchemyMod + forceItemMod + typedModifierTotal + scopedFeatBonus +
    armorAcpPenalty;

  const components = {};
  if (isStockDroidFlat) {
    components['Published Statblock Total'] = stockAttackFlat;
  } else if (isNpcFlat) {
    components['NPC Flat'] = npcAttackFlat;
  } else {
    components['BAB'] = bab;
    components[`Ability (${abilityKey.toUpperCase()})`] = abilityMod;
    if (miscBonus !== 0) components['Enhancement'] = miscBonus;
  }
  if (rangePenalty !== 0) components['Range Penalty'] = rangePenalty;
  if (firingIntoMeleePenalty !== 0) components['Firing Into Melee'] = firingIntoMeleePenalty;
  if (attackPenalty !== 0) components['Attack Penalty'] = attackPenalty;
  if (ctPenalty !== 0) components['CT Penalty'] = ctPenalty;
  if (proficiencyPenalty !== 0) components['Proficiency'] = proficiencyPenalty;
  for (const e of abilityWeaponAttack.entries) if (e.applied) components[e.ability] = (components[e.ability] ?? 0) + e.bonus;
  if (talentBonus !== 0) components['Talent'] = talentBonus;
  if (stateBonus !== 0) components['State'] = stateBonus;
  // Math Integrity Freeze, Attack Bonus round 3: each active combat
  // option's own contribution is surfaced by name (already computed by
  // CombatOptionResolver.collectAttackModifiers()'s breakdown array)
  // instead of collapsed into one anonymous "Combat Option" number -- e.g.
  // Powerful Charge keeps its own provenance-bearing row distinct from any
  // other simultaneously active option. Typed/collision-eligible
  // contributions (Relentless Attack, Prime Shot) are routed through
  // attackContributions/typedModifierLedger above instead, and are
  // deliberately excluded from this loop (their breakdown push was removed
  // at the source) to avoid a duplicate ledger entry.
  for (const entry of (attackOptionModifiers.breakdown || [])) {
    if (entry?.type !== 'attack' || !Number(entry.value)) continue;
    components[entry.label] = (components[entry.label] ?? 0) + Number(entry.value);
  }
  if (rageBonus !== 0) components['Rage'] = rageBonus;
  if (sithMod !== 0) components['Sith Commander'] = sithMod;
  if (inquisitionMod !== 0) components['Inquisition'] = inquisitionMod;
  if (unsettlingMod !== 0) components['Unsettling Presence'] = unsettlingMod;
  if (rapidAlchemyMod !== 0) components['Rapid Alchemy'] = rapidAlchemyMod;
  if (forceItemMod !== 0) components['Force Item'] = forceItemMod;
  if (scopedFeatBonus !== 0) components['Scoped Feat'] = scopedFeatBonus;
  // Named per-source so an active Energy Shield's ACP is explicit in the
  // chat/breakdown, not hidden inside a collapsed misc number.
  for (const part of armorUsageEffects.parts) {
    if (part.effect === 'attackAndSkillCheckPenalty' && part.value) {
      components[part.sourceName] = part.value;
    }
  }

  // vehicle-attack-math.js's resolveVehicleAttackBonus() branches on
  // flags.npcFlat to decide whether a gunner's baseline can be decomposed
  // into Gunner BAB + Vehicle INT — preserved verbatim so that contract is
  // unaffected by this branch no longer being an unconditional early return.
  const flags = isStockDroidFlat ? { stockDroidFlat: true } : (isNpcFlat ? { npcFlat: true } : {});
  // AMEND-35: declared Aid Another provenance (the ledger keeps the description, not the `aidSource` field), so a card or preview can say
  // the aid was declared, never verified. Empty when nothing was declared.
  const declaredAid = declaredAidContributions.map(({ id, value, aidSource, description, aidOperationId }) => ({ id, value, aidSource, description, ...(aidOperationId ? { aidOperationId } : {}) }));
  // Resolved flanking state of this attack (declaration source and why a bonus was or was not granted), for the ledger and chat card.
  if (flankingResolution) flags.flanking = { state: flankingResolution.state, source: flankingResolution.source, reason: flankingResolution.reason };
  return { total, components, flags, typedModifierLedger, declaredAid, weaponRuntime: summarizeAttackRuntime(weaponRuntime, canonicalProficiency) };
}

// PHASE — Stock-Droid Damage Contract. The damage-side counterpart to the
// stock-attack flat-bonus branch above: a stock-imported droid's integrated
// weapon Items carry their PUBLISHED damage formula in
// flags.foundryvtt-swse.stockDroidAttack.publishedDamage (see
// scripts/engine/import/stock-droid-importer-engine.js), but until this
// function existed nothing ever consumed it — resolveDamageBonus() applied
// the normal half-level/ability/enhancement composition on top of the
// weapon's base dice for every actor, droid or not, silently double-
// counting damage that was already baked into the published formula.
// Mirrors getStockAttackFlatBonus()'s pattern: gated by the same
// isDroidStatblockMode()/stockDroidAttack.sourceStatblock contract (see
// getStockDamageFormula() in droid-mode-adapter.js), so an attack and its
// paired damage roll can never disagree about whether a weapon is still
// "stock". Only situational damage modifiers (rage, Rapid Alchemy, effect
// intents, combat options, scoped feats) still apply on top of the
// published formula — half-level, ability, and weapon enhancement are
// withheld exactly like resolveAttackBonus() withholds BAB/ability/
// enhancement for stock attack rolls, because those are already baked into
// the printed damage.
//
// Returns null when the published formula should NOT be used (playable-
// derived mode, non-droid actor, or a weapon with no stock damage
// contract) — callers then fall through to normal damage composition.
export function resolveStockDroidDamageContract(actor, weapon, context = {}) {
  const publishedFormula = getStockDamageFormula(actor, weapon);
  if (publishedFormula === null) return null;

  const optionModifiers = CombatOptionResolver.collectAttackModifiers(actor, weapon, context);
  const rageMod = RageEngine.collectAttackModifiers(actor, weapon, context).damageBonus || 0;
  const rapidAlchemyMod = rapidAlchemyDamageBonusInternal(actor, weapon);
  const typedDamagePool = computeTypedDamageModifierPool(actor, weapon, context, optionModifiers);
  const combatOptionDamage = optionModifiers.damageBonus || 0;
  const scopedFeatDamage = ScopedCombatFeatResolver.getBonus(actor, weapon, 'damage', context);

  // Damage SSOT correction (independent review of 4d05a80, "Blocker 3 —
  // stock-droid dice modifiers are applied twice"): this used to ALSO
  // apply damageDieStepIncreases/damageExtraWeaponDice to the published
  // formula HERE (via buildStockDroidDamageFormula's dice-mutation args),
  // producing an already-stepped/already-extra-dice'd string that
  // resolveDamageComposition() then treated as its dice.base and stepped/
  // extra-dice'd AGAIN in buildDamageFormula() — a genuine double
  // application (e.g. a +1 die-step + +1 extra die stock formula would
  // reach the roll stepped twice and with the extra die added twice).
  // The published formula's dice portion is now returned RAW (only
  // re-rendered for canonical spacing, never mutated) — the single
  // generic dieStepIncreases/extraWeaponDice application inside
  // resolveDamageComposition()/buildDamageFormula() now runs exactly
  // once, uniformly, for stock and ordinary weapons alike.
  const formula = buildStockDroidDamageFormula(publishedFormula);

  const situationalTotal = rageMod + rapidAlchemyMod + typedDamagePool.total + combatOptionDamage + scopedFeatDamage;

  const components = { 'Published Statblock Formula': formula };
  if (rageMod !== 0) components['Rage'] = rageMod;
  if (rapidAlchemyMod !== 0) components['Rapid Alchemy'] = rapidAlchemyMod;
  if (typedDamagePool.total !== 0) components['Effect Intent'] = typedDamagePool.total;
  if (combatOptionDamage !== 0) components['Combat Option'] = combatOptionDamage;
  if (scopedFeatDamage !== 0) components['Scoped Feat'] = scopedFeatDamage;

  return { formula, total: situationalTotal, components, flags: { stockDroidFlat: true, stockDamageFormula: formula }, typedModifierLedger: typedDamagePool.ledger };
}

export function resolveDamageBonus(actor, weapon, context = {}) {
  const stockContract = resolveStockDroidDamageContract(actor, weapon, context);
  if (stockContract) {
    return { total: stockContract.total, components: stockContract.components, flags: stockContract.flags, typedModifierLedger: stockContract.typedModifierLedger };
  }

  const optionModifiers = CombatOptionResolver.collectAttackModifiers(actor, weapon, context);

  if (optionModifiers?.flags?.damageBaseOnly === true) {
    const enhancement = getWeaponFlatDamageBonus(weapon);
    const optDmgBonus = optionModifiers.damageBonus || 0;
    const total = enhancement + optDmgBonus;
    const components = { 'Enhancement (Base Only)': enhancement };
    if (optDmgBonus !== 0) components['Combat Option'] = optDmgBonus;
    return { total, components, flags: { damageBaseOnly: true } };
  }

  const halfLvl = getHalfLevelDamageBonus(actor, weapon, { ...context, weapon, isWeaponDamage: true });
  // AMEND-40: an ability term that cannot be settled (two-handed Strength, light status depends on an unrecorded wielder size) is an explicit unresolved result:
  // the total is null (never a number), `unresolved` names the GM's question, and the damage rollers refuse it
  const abilityResolution = getDamageAbilityResolution(actor, weapon, context);
  if (abilityResolution.unresolved) {
    const unresolvedComponents = {};
    const halfLvlPart = halfLvl; if (halfLvlPart !== 0) unresolvedComponents['½ Level'] = halfLvlPart;
    unresolvedComponents['Ability'] = null;
    return { total: null, unresolved: abilityResolution.unresolved, components: unresolvedComponents, flags: { damageBaseOnly: false, abilityUnresolved: abilityResolution.unresolved }, typedModifierLedger: [] };
  }
  const abilityMod = abilityResolution.value;
  const enhancement = getWeaponFlatDamageBonus(weapon);
  const rageMod = RageEngine.collectAttackModifiers(actor, weapon, context).damageBonus || 0;
  const rapidAlchemyMod = rapidAlchemyDamageBonusInternal(actor, weapon);
  // Damage SSOT correction (independent review of 4d05a80, "Blocker 2"):
  // the unified typed pool (Effect-Intent damage modifiers + item-authored
  // abilityMeta.modifiers damage aliases, stacking-resolved together) is
  // now the ONLY path either contributes through — see
  // computeTypedDamageModifierPool()'s own header comment. This is the
  // fix, not merely a ledger; the pool's stacked total is what actually
  // reaches `total` below, so the ledger can never disagree with the roll.
  const typedDamagePool = computeTypedDamageModifierPool(actor, weapon, context, optionModifiers);
  const combatOptionDamage = optionModifiers.damageBonus || 0;
  const scopedFeatDamage = ScopedCombatFeatResolver.getBonus(actor, weapon, 'damage', context);
  // Gunslinger Trusty Sidearm is a pre-critical weapon-damage bonus.
  // Resolve through the same pistol authority used by other combat rules.
  const trustySidearm = trustySidearmDamageBonus(actor,{isPistol:isPistolWeapon(weapon)});

  // Assassin Mark: pre-critical, so the critical multiplier doubles it with the rest of the flat total.
  const assassinMark = markBonusFor(actor) > 0 ? markDamageBonus(actor, getTargetActorFromOptions(context)) : 0; // only an Assassin resolves a target here

  const total = halfLvl + enhancement + abilityMod + rageMod + rapidAlchemyMod + typedDamagePool.total + combatOptionDamage + scopedFeatDamage + trustySidearm + assassinMark;

  const components = {};
  if (halfLvl !== 0) components['½ Level'] = halfLvl;
  components['Ability'] = abilityMod;
  if (enhancement !== 0) components['Enhancement'] = enhancement;
  if (rageMod !== 0) components['Rage'] = rageMod;
  if (rapidAlchemyMod !== 0) components['Rapid Alchemy'] = rapidAlchemyMod;
  if (typedDamagePool.total !== 0) components['Effect Intent'] = typedDamagePool.total;
  if (combatOptionDamage !== 0) components['Combat Option'] = combatOptionDamage;
  if (scopedFeatDamage !== 0) components['Scoped Feat'] = scopedFeatDamage;
  if (trustySidearm !== 0) components['Trusty Sidearm'] = trustySidearm;
  if (assassinMark !== 0) components['Mark'] = assassinMark;

  return { total, components, flags: { damageBaseOnly: false, ...(abilityResolution.unresolved ? { abilityUnresolved: abilityResolution.unresolved } : {}) }, typedModifierLedger: typedDamagePool.ledger };
}

// ─────────────────────────────────────────────────────────────────────────────
// Damage Modifier SSOT — resolveDamageComposition() / buildDamageFormula()
//
// Damage audit + Damage audit correction #1
// (docs/audits/v2-damage-modifier-authority-audit.md,
// docs/audits/v2-damage-modifier-authority-audit-correction-1.md) confirmed
// a severe live bug: the production damage-roll path every player reaches
// (sheet Damage button + post-attack chat-card Damage button, both
// damage.js#rollDamage()) never applied damageExtraWeaponDice/
// damageDieStepIncreases/criticalDamageDieStepBonus, while a second,
// narrower rollDamage() in attacks.js applied them correctly but had no
// live UI caller for ordinary weapon attacks. This section is the single
// canonical authority both now delegate to.
//
// resolveDamageBonus() above is UNCHANGED and remains the canonical
// ADDITIVE-ONLY numeric bonus resolver — it does not grow new meaning here.
// resolveDamageComposition() is a HIGHER-LEVEL seam in the same module that
// also owns dice-count/die-step/critical composition, which nothing
// downstream of resolveDamageBonus() previously owned. buildDamageFormula()
// is the one pure formula-string assembler both damage.js and attacks.js
// call instead of each hand-rolling `formulaParts.push(...)` independently.
// ─────────────────────────────────────────────────────────────────────────────

/** Timing of a damage contribution relative to the canonical weapon damage multiplier (Phase 5D-E correction). */
export const DAMAGE_STAGE = Object.freeze({
  PRE_WEAPON_MULTIPLIER: 'PRE_WEAPON_MULTIPLIER',
  WEAPON_MULTIPLIER: 'WEAPON_MULTIPLIER',
  POST_WEAPON_MULTIPLIER: 'POST_WEAPON_MULTIPLIER',
  CRITICAL: 'CRITICAL',
  SEPARATE_DAMAGE_COMPONENT: 'SEPARATE_DAMAGE_COMPONENT',
});

const DAMAGE_DIE_LADDER = [2, 3, 4, 6, 8, 10, 12];

function getPrimaryDamageDieFormula(baseFormula) {
  const match = String(baseFormula ?? '').match(/(?:^|[^\d])(\d*)d(\d+)/i);
  if (!match) return null;
  const sides = Number(match[2]);
  return Number.isFinite(sides) && sides > 0 ? `d${sides}` : null;
}

export function buildExtraWeaponDiceFormula(baseFormula, extraDice) {
  const count = Number(extraDice ?? 0);
  if (!Number.isFinite(count) || count <= 0) return '';
  const die = getPrimaryDamageDieFormula(baseFormula);
  if (!die) return '';
  return ` + ${count}${die}`;
}

export function stepDamageDieFormula(baseFormula, steps = 0) {
  const count = Number(steps ?? 0);
  if (!Number.isFinite(count) || count === 0) return String(baseFormula ?? '1d6');
  return String(baseFormula ?? '1d6').replace(/(\d*)d(\d+)/gi, (match, diceCount, sidesText) => {
    const sides = Number(sidesText);
    const index = DAMAGE_DIE_LADDER.indexOf(sides);
    if (index < 0) return match;
    const nextIndex = Math.max(0, Math.min(DAMAGE_DIE_LADDER.length - 1, index + count));
    return `${diceCount || '1'}d${DAMAGE_DIE_LADDER[nextIndex]}`;
  });
}

// ─── Critical Multiplier SSOT ──────────────────────────────────────────────
// Damage audit correction #1 §2/main command "CRITICAL MULTIPLIER SSOT":
// three independent implementations were confirmed before this fix —
// combat-stat-rules.js#getCriticalMultiplier(weapon, fallback) (weapon-only,
// no actor/rule awareness — damage.js's standalone path used this),
// combat-utils.js#getCriticalMultiplier(actor, weapon) (actor/RULES.
// MODIFY_CRITICAL_MULTIPLIER-aware, but not CombatOptionResolver's own
// criticalMultiplierMin-aware), and attacks.js#rollAttack()'s own inline
// Math.max(weapon base, optionModifiers.criticalMultiplierMin) (that
// resolver-aware, but not RULES.MODIFY_CRITICAL_MULTIPLIER-aware). None
// considered both rule sources. This is the one function that does, and the
// only place either duplicate should be called from going forward.
export function resolveCriticalMultiplier(actor, weapon, context = {}, precomputedOptionModifiers = null) {
  let highest = getWeaponBaseCriticalMultiplier(weapon, 2);

  const optionModifiers = precomputedOptionModifiers ?? CombatOptionResolver.collectAttackModifiers(actor, weapon, context);
  const optionMin = Number(optionModifiers?.criticalMultiplierMin);
  if (Number.isFinite(optionMin) && optionMin > 0) highest = Math.max(highest, optionMin);

  if (actor) {
    try {
      const ctx = new ResolutionContext(actor);
      const multRules = ctx.getRuleInstances(RULES.MODIFY_CRITICAL_MULTIPLIER);
      const weaponProf = weapon?.system?.proficiency;
      for (const rule of multRules) {
        if (rule.proficiency === weaponProf && Number(rule.multiplier) > 0) {
          highest = Math.max(highest, Number(rule.multiplier));
        }
      }
    } catch (_err) {
      // ResolutionContext unavailable (actor without frozen rule snapshots
      // yet, e.g. a test fixture) — weapon+option-derived multiplier above
      // still applies; this is not a hard dependency.
    }
  }

  // A prior attack roll (the chat-card Damage button's live path) already
  // resolved a canonical multiplier via this same function inside
  // rollAttack() — reused as a FLOOR, never returned blindly. Hardening
  // (independent review of 4d05a80): the original version returned a
  // finite, positive carried value immediately, before ever consulting
  // the weapon/option/rule sources above — a stale or otherwise-invalid
  // carried value could then suppress a currently-active
  // RULES.MODIFY_CRITICAL_MULTIPLIER increase or criticalMultiplierMin
  // option that this exact call just computed. Taking the max of the
  // carried value against every other source keeps the "don't recompute
  // what the attack roll already resolved" intent (a canonical carried
  // value can never be LOWER than what a fresh resolution would produce,
  // since it was produced by this same function) while making a stale/
  // arbitrary caller-supplied value unable to override current rules.
  const carried = Number(context?.critMultiplier);
  if (Number.isFinite(carried) && carried > 0) highest = Math.max(highest, carried);

  return highest;
}

// ─── Damage target vocabulary unification ──────────────────────────────────
// Damage audit correction #1 §3/§5: ModifierEngine declares 'global.damage'
// (ModifierTypes.js VALID_TARGET_PATTERNS) as the canonical damage target,
// but real pack data (talents.db) uses four historical alias spellings —
// 'damage' | 'damage.weapon' | 'damage.melee' | 'damage.ranged' — consumed
// by CombatOptionResolver's own collectModifierRollBonuses(), a second,
// independent decision point from ModifierEngine's Effect-Intent registry.
// Normalized here, in memory only, immediately before stacking resolution —
// mirrors resolveAttackBonus()'s own ATTACK_TARGET_ALIASES normalization
// for 'global.attack'/'attack.bonus' above. The original Modifier objects
// (and any persisted item/actor data) are never mutated.
const DAMAGE_TARGET_ALIASES = new Set(['damage', 'damage.weapon', 'damage.melee', 'damage.ranged', 'global.damage']);
function normalizeDamageModifierTarget(mod) {
  return (mod && mod.target !== 'global.damage' && DAMAGE_TARGET_ALIASES.has(mod.target))
    ? { ...mod, target: 'global.damage' }
    : mod;
}

function getDamageEffectIntentModifiers(actor, weapon, context = {}) {
  try {
    return ModifierEngine.getEffectIntentModifiersForContext(
      actor, { context: buildEffectIntentRollContext(weapon, context, { rollType: 'damage' }), includeBroad: true }
    );
  } catch (err) {
    console.warn('[SWSE] Failed to collect damage effect-intent modifiers', err);
    return [];
  }
}

// Damage SSOT correction (independent review of 4d05a80, "Blocker 2 —
// typed Damage stacking is currently cosmetic"): the first pass built the
// unified typed pool but only surfaced it as an inspection ledger,
// leaving resolveDamageBonus()'s own total computed from the OLD,
// independent, non-stacking-aware sum (getBasicEffectIntentBonus()'s own
// isolated pool + CombatOptionResolver's now-typed-but-still-separately-
// summed damageBonus) — so a same-typed collision across the two sources
// (e.g. an Effect +4 competence bonus and an item-alias +2 competence
// bonus) could show "+4 applied / +2 suppressed" in the ledger while the
// actual roll still received +6. This is the ONE place the typed pool is
// now computed, and its result feeds directly into resolveDamageBonus()'s
// (and resolveStockDroidDamageContract()'s) own additive total — not a
// parallel, cosmetic-only computation. Shared so the two additive
// resolvers can never independently drift on how this pool stacks.
function computeTypedDamageModifierPool(actor, weapon, context, optionModifiers) {
  const effectIntentDamageModifiers = getDamageEffectIntentModifiers(actor, weapon, context);
  const typedDamagePool = [...effectIntentDamageModifiers, ...(optionModifiers?.damageContributions || [])]
    .map(normalizeDamageModifierTarget);
  const filteredTypedPool = ModifierUtils.filterModifiers(typedDamagePool, 'global.damage', true);
  const appliedTypedModifiers = ModifierUtils.resolveStacking(filteredTypedPool);
  const total = ModifierUtils.sumModifiers(appliedTypedModifiers);
  const suppressedTypedModifiers = filteredTypedPool
    .filter(mod => !appliedTypedModifiers.includes(mod))
    .map(modifier => ({ modifier, reason: `suppressed: another ${modifier.type} contribution already applies (${getStackingRule(modifier.type)} stacking)` }));
  const ledger = buildModifierLedger(appliedTypedModifiers, suppressedTypedModifiers, 'combat.damage');
  return { total, appliedTypedModifiers, suppressedTypedModifiers, ledger };
}

/**
 * Canonical Damage composition seam. Returns a structured object — not
 * merely a formula string — so every contribution category stays
 * distinct and inspectable: a dice-shaped modifier (Deadeye's extra
 * weapon die, Sneak Attack's Nd6) is never collapsed into the flat
 * integer total.
 *
 * @param {Actor} actor
 * @param {Item} weapon
 * @param {Object} [context={}] — same roll-context shape resolveDamageBonus()
 *   already accepts (target, critical/isCritical, twoHanded, ...).
 * @returns {{
 *   bonus: {total:number, components:Object, flags:Object},
 *   dice: {base:string, extraWeaponDice:number, dieStepIncreases:number,
 *     criticalDieStepIncreases:number, talentDice:string[], otherDiceTerms:string[]},
 *   critical: {isCritical:boolean, multiplier:number, bonusFormula:string},
 *   damageTypes: string[],
 *   riders: {onHit:Array, onCritical:Array},
 *   flags: Object,
 *   ledger: Array
 * }}
 */
export function resolveDamageComposition(actor, weapon, context = {}) {
  let bonus = resolveDamageBonus(actor, weapon, context);
  const optionModifiers = CombatOptionResolver.collectAttackModifiers(actor, weapon, context);
  // Phase 5D-C: the canonical runtime supplies WHAT the selected attack form's base damage is (resolved once by the caller
  // and passed as context.canonicalDamage, or resolved here from the carried/explicit form ids); everything below -- die
  // steps, extra dice, ability/half-level/enhancement, typed stacking, critical -- is the unchanged certified arithmetic.
  // An invalid canonical selection throws (never the Item default); a form with no ordinary damage cannot be composed.
  const canonicalDamage = context.canonicalDamage ?? resolveCanonicalDamage(weapon, { ...context, actor });
  if (canonicalDamage.source === 'canonical' && (canonicalDamage.status === 'no-damage' || canonicalDamage.status === 'special')) {
    throw new WeaponRuntimeError(ERROR_CODES.NO_ORDINARY_DAMAGE, `${canonicalDamage.selection?.identityKey}/${canonicalDamage.selection?.profileId} has no ordinary damage roll (${canonicalDamage.reason})`, { ...canonicalDamage.selection, reason: canonicalDamage.reason });
  }
  const canonicalBase = (canonicalDamage.source === 'canonical' && canonicalDamage.status === 'ordinary') ? canonicalDamage.base : null;
  const isCriticalRoll = context?.critical === true || context?.isCritical === true;

  // ── Dice shape ────────────────────────────────────────────────────────
  // A stock-statblock droid's published formula (see
  // resolveStockDroidDamageContract() above) already IS the base dice —
  // die-step/extra-dice still adjust it (R4-4, preserved verbatim), it is
  // simply the starting formula instead of weapon.system.damage.
  // precedence: stock-statblock published formula (flat contract) > canonical selected-form damage > legacy Item-level damage
  // Phase 5D-E: AUTO damage mechanics of the selected canonical form (multiplier, critical die replacement / bonus formula, riders)
  // are consumed HERE, in the one composition -- never by a second damage engine. A stock-statblock flat contract is untouched.
  // P6B: a weapon installed on a vehicle through the sealed Shipyard ledger uses the Core vehicle formula
  // (weapon damage dice x damage multiplier) -- never the printed "NdMxK" string as dice, and no ability/half-level terms.
  // P6C-2B: a published weapon battery's extra hits come from the attack outcome carried on the card (validated against the
  // weapons actually participating inside resolveVehicleWeaponDamage); any other weapon refuses a non-zero value.
  const batteryExtraHits = Number(context.batteryExtraHits ?? context.combatContext?.battery?.extraHits ?? context.workflowContext?.battery?.extraHits ?? 0);
  const vehicleDamage = (canonicalBase === null && !bonus.flags?.stockDamageFormula) ? resolveVehicleWeaponDamage(weapon, { batteryExtraHits, fireModeExtraDice: Number(context.workflowContext?.vehicleFireMode?.extraDice ?? context.vehicleFireMode?.extraDice ?? 0) }) : null;
  if (vehicleDamage && !vehicleDamage.ok)
    throw new WeaponRuntimeError(ERROR_CODES.NO_ORDINARY_DAMAGE, `${weapon?.name ?? 'vehicle weapon'} has no ordinary damage roll (${vehicleDamage.reason})`, { reason: vehicleDamage.reason });
  if (vehicleDamage) bonus = { total: 0, components: {}, flags: { damageBaseOnly: true, vehicleWeaponFormula: true }, typedModifierLedger: [] };
  const shape = (canonicalBase !== null && !bonus.flags?.stockDamageFormula) ? (canonicalDamage.damageShape ?? null) : null;
  let canonicalBaseForRoll = canonicalBase;
  if (shape && isCriticalRoll) {
    for (const r of shape.criticalDieReplacements) canonicalBaseForRoll = replaceBaseDieSize(canonicalBaseForRoll, r.fromDieSize, r.toDieSize);
  }
  const base = bonus.flags?.stockDamageFormula ?? canonicalBaseForRoll ?? vehicleDamage?.formula ?? String(weapon?.system?.damage ?? weapon?.system?.damageFormula ?? '1d6');
  const weaponMultiplier = shape?.baseMultiplier ?? vehicleDamage?.multiplier ?? 1;
  const criticalDieStepIncreases = isCriticalRoll ? Number(optionModifiers.criticalDamageDieStepBonus || 0) : 0;
  const dieStepIncreases = Number(optionModifiers.damageDieStepIncreases || 0) + criticalDieStepIncreases;
  // Damage audit correction #1 "COLLAPSE damageExtraWeaponDice /
  // damageDiceStepBonus DUPLICATE SURFACE": every producer in
  // CombatOptionResolver already populates both fields with the identical
  // value (a historical dual-write, not two independent contributions) —
  // this composition reads ONLY the canonical damageExtraWeaponDice field,
  // never damageDiceStepBonus, so a source populating both can never be
  // double-counted.
  // Declared Unarmed Stun contributes extra dice of the same weapon die
  // through the existing PRE-multiplier weapon-dice compositor.
  const infiltratorDice = infiltratorUnarmedStunDice(actor,weapon,
    context.damageMode ?? context.workflowContext?.attack?.damageMode ?? null);
  const extraWeaponDice = Number(optionModifiers.damageExtraWeaponDice || 0) + infiltratorDice;

  // Phase 5D-I-A: weapon-declared conditional damage terms (point-blank equipment bonus, adjacent-target die) of the selected form
  const conditionalDamage = shape
    ? evaluateConditionalDamage(shape.conditionalDamage, { rangeBand: normalizeRangeBand(context.rangeBand ?? context.workflowContext?.rangeBand ?? context.range) ?? null, answers: context.special?.answers ?? context.workflowContext?.special?.answers ?? {}, distance: context.adjacent === true ? 'adjacent' : context.distance })
    : { flat: 0, diceTerms: [], applied: [], unresolved: [] };
  // Phase 5D-I-A: a form whose range penalty applies to DAMAGE (CR-1 blast cannon) takes the band penalty here; its attack roll takes none
  const damageRangePenalty = canonicalDamage.source === 'canonical'
    ? canonicalDamageRangePenalty(canonicalDamage.runtime?.range, context.rangeBand ?? context.workflowContext?.rangeBand ?? context.range)
    : 0;
  if (damageRangePenalty !== 0) conditionalDamage.flat += damageRangePenalty;
  const talentContributions = resolveTalentDamageContributions(actor, context);
  const otherDiceTerms = collectSharedDamageDiceTerms(actor, weapon, context);

  // ── Critical state ───────────────────────────────────────────────────
  const multiplier = resolveCriticalMultiplier(actor, weapon, context, optionModifiers);
  const mechanicBonusFormulas = (shape && isCriticalRoll) ? shape.criticalBonusFormulas.map((f) => f.formula) : [];
  // Modification V2 (Durasteel Bonding): certified dice added after the critical multiplier, sized from this attack's rolled weapon die
  const modificationCritical = isCriticalRoll ? criticalPostMultiplierDice(weapon, stepDamageDieFormula(base, dieStepIncreases)) : { terms: [], unresolved: [] };
  const bonusFormula = isCriticalRoll ? [getCriticalDamageBonusFormula(actor, weapon), ...mechanicBonusFormulas, ...modificationCritical.terms].filter(Boolean).join(' + ') : '';

  // ── Typed damage-modifier vocabulary unification ────────────────────
  // Damage SSOT correction (independent review of 4d05a80, "Blocker 2"):
  // this used to independently recompute the SAME typed stacking pool
  // resolveDamageBonus() also computed, for ledger display only — a
  // cosmetic duplicate that could disagree with the numeric total, since
  // bonus.total was computed from a different, non-stacking-aware sum.
  // resolveDamageBonus() (and resolveStockDroidDamageContract()) are now
  // the ONE place this pool is computed, and its stacked result already
  // feeds bonus.total directly — this just reads the ledger they already
  // built, rather than rebuilding it a second time.
  const typedModifierLedger = bonus.typedModifierLedger || [];

  // Phase 5D-E correction: every contribution carries the stage it occupies relative to the canonical weapon damage multiplier.
  // PRE: part of the weapon damage expression (multiplied by xN).  POST: added after the weapon multiplier.
  // CRITICAL: the critical multiplier / critical-only terms.  SEPARATE_DAMAGE_COMPONENT: its own damage event (riders).
  const PRE = DAMAGE_STAGE.PRE_WEAPON_MULTIPLIER, POST = DAMAGE_STAGE.POST_WEAPON_MULTIPLIER;
  const ledger = [
    ...Object.entries(bonus.components || {}).map(([label, value]) => ({
      id: `bonus-${label}`, label, value: Number(value) || 0, category: 'additive', sourceName: label, applied: true, stage: PRE
    })),
    ...(dieStepIncreases !== 0 ? [{ id: 'die-step', label: 'Die-Size Step', value: dieStepIncreases, category: 'dieStep', applied: true, stage: PRE }] : []),
    ...(extraWeaponDice !== 0 ? [{ id: 'extra-weapon-dice', label: 'Extra Weapon Dice', value: extraWeaponDice, category: 'extraWeaponDice', applied: true, stage: PRE }] : []),
    ...(infiltratorDice ? [{ id: 'infiltrator-unarmed-stun', label: 'Unarmed Stun', value: infiltratorDice, category: 'classWeaponDice', applied: true, stage: PRE }] : []),
    ...(vehicleDamage?.battery ? [{ id: 'battery-extra-hit-dice', label: `Weapon battery: ${vehicleDamage.battery.extraHits} extra hit(s) of ${vehicleDamage.battery.participatingWeapons} weapons (Core p. 170)`, value: vehicleDamage.battery.extraDice, category: 'included', applied: false, stage: PRE }] : []),
    ...(weaponMultiplier > 1 ? [{ id: 'weapon-multiplier', label: vehicleDamage ? 'Vehicle Weapon Damage Multiplier (Core)' : 'Weapon Damage Multiplier', value: weaponMultiplier, category: 'weaponMultiplier', applied: true, stage: DAMAGE_STAGE.WEAPON_MULTIPLIER }] : []),
    ...talentContributions.breakdown.map((label, index) => ({ id: `talent-dice-${index}`, label, value: talentContributions.bonusDice[index] ?? null, category: 'additionalDice', applied: true, stage: POST })),
    ...otherDiceTerms.map((term, index) => ({ id: `other-dice-${index}`, label: 'Force Item / Inquisition', value: term, category: 'additionalDice', applied: true, stage: POST })),
    ...(damageRangePenalty !== 0 ? [{ id: 'range-penalty-damage', label: 'Range Penalty (applies to damage)', value: damageRangePenalty, category: 'additive', sourceName: 'Range Penalty', applied: true, stage: PRE }] : []),
    ...conditionalDamage.applied.map((a) => ({ id: `conditional-${a.id}`, label: a.kind === 'flat' ? `Weapon ${a.bonusType} bonus` : 'Weapon bonus die', value: a.kind === 'flat' ? a.value : a.formula, category: a.kind === 'flat' ? 'equipmentBonus' : 'additionalDice', applied: true, stage: a.kind === 'flat' ? PRE : POST })),
    ...(isCriticalRoll ? [{ id: 'critical-multiplier', label: 'Critical Multiplier', value: multiplier, category: 'criticalMultiplier', applied: true, stage: DAMAGE_STAGE.CRITICAL }] : []),
    ...(bonusFormula ? [{ id: 'critical-bonus', label: 'Critical Bonus Formula', value: bonusFormula, category: 'criticalAddition', applied: true, stage: DAMAGE_STAGE.CRITICAL }] : []),
    ...modificationCritical.unresolved.map((u) => ({ id: `modification-critical-${u.instanceId}`, label: `Modification critical die not applied (${u.reason})`, value: null, category: 'criticalAddition', applied: false, stage: DAMAGE_STAGE.CRITICAL })),
    ...typedModifierLedger.map((entry) => ({ stage: PRE, ...entry })),
    ...(shape?.riders ?? []).map((r) => ({ id: `rider-${r.id}`, label: `Rider: ${r.componentId}`, value: r.damage?.formula ?? null, category: 'damageRider', applied: true, stage: DAMAGE_STAGE.SEPARATE_DAMAGE_COMPONENT }))
  ];

  return {
    bonus,
    // AMEND-40: set when the ability term could not be settled; consumers refuse to roll (the total is NaN)
    abilityUnresolved: bonus.flags?.abilityUnresolved ?? null,
    dice: {
      base,
      extraWeaponDice,
      dieStepIncreases,
      criticalDieStepIncreases,
      baseMultiplier: weaponMultiplier,
      talentDice: talentContributions.bonusDice,
      talentBreakdown: talentContributions.breakdown,
      otherDiceTerms,
      conditionalFlat: conditionalDamage.flat,
      conditionalDiceTerms: conditionalDamage.diceTerms,
      rerollWeaponDiceResults: Array.isArray(optionModifiers.flags?.weaponDiceRerollValues) ? optionModifiers.flags.weaponDiceRerollValues : []
    },
    critical: { isCritical: isCriticalRoll, multiplier, bonusFormula },
    damageTypes: Array.isArray(context.damageTypes) && context.damageTypes.length ? context.damageTypes : (vehicleDamage?.damageType ? [vehicleDamage.damageType] : (Array.isArray(context.damageTypes) ? context.damageTypes : [])),
    riders: {
      onHit: optionModifiers.targetEffectsOnHit || [],
      onCritical: optionModifiers.targetEffectsOnCritical || [],
      canonicalDamage: shape?.riders ?? []
    },
    flags: { ...bonus.flags },
    ledger,
    canonicalDamage: summarizeCanonicalDamage(canonicalDamage),
    talentNotifications: talentContributions.notifications
  };
}

// Kept as a private, lazily-imported helper (not a top-level import) to
// avoid combat-roll-math.js importing combat-utils.js — combat-utils.js
// already imports resolveAttackBonus/resolveDamageBonus FROM this module,
// so a static top-level import the other way would be circular. Only the
// critical-bonus-FORMULA string helper is needed here (getCriticalMultiplier
// itself is fully reimplemented above as resolveCriticalMultiplier, not
// borrowed), and it is read-only/pure, so a dynamic import at call time is
// safe and has no behavioral cost beyond the first call.
let _getCriticalDamageBonusFormulaFn = null;
function getCriticalDamageBonusFormula(actor, weapon) {
  if (!actor || !weapon) return '';
  try {
    if (!_getCriticalDamageBonusFormulaFn) {
      // Synchronous fallback: combat-utils.js's own RULES-based lookup is
      // trivially reimplementable here without importing the module — it
      // is exactly the same ResolutionContext/RULES primitives already
      // imported above, so this stays import-cycle-free.
      _getCriticalDamageBonusFormulaFn = (a, w) => {
        try {
          const ctx = new ResolutionContext(a);
          const rules = ctx.getRuleInstances(RULES.CRITICAL_DAMAGE_BONUS);
          const weaponProf = w?.system?.proficiency;
          const bonuses = rules.filter(rule => rule.proficiency === weaponProf && rule.bonus).map(rule => String(rule.bonus));
          return bonuses.length > 0 ? bonuses.join(' + ') : '';
        } catch (_err) {
          return '';
        }
      };
    }
    return _getCriticalDamageBonusFormulaFn(actor, weapon) || '';
  } catch (_err) {
    return '';
  }
}

/**
 * Pure formula-string assembler. The ONLY production function responsible
 * for combining base dice, die-size steps, extra weapon dice, additive
 * numeric damage, talent/special dice, Force Item/Inquisition dice,
 * critical multiplier, critical-only die-step (already folded into
 * composition.dice.dieStepIncreases), and the critical bonus formula, in
 * that order. damage.js#rollDamage() and attacks.js#rollDamage() both call
 * this instead of each hand-rolling their own formulaParts.push(...) —
 * this is the actual fix for the confirmed live dice-shape bug, since
 * there is no longer a second, incomplete builder for a field to be
 * silently unread by.
 *
 * @param {ReturnType<typeof resolveDamageComposition>} composition
 * @param {Object} [options={}]
 * @param {Array<string|number>} [options.extraTerms] — invocation-only,
 *   per-roll additions that are not contribution-producer-sourced (Force
 *   Point bonus, a UI custom modifier) — these have never been modeled as
 *   named contributions anywhere in this codebase (mirrors how
 *   computeFinalAttackComposition() layers Fighting Defensively/custom
 *   modifier onto resolveAttackBonus() as invocation-only additions rather
 *   than folding them into the resolver itself).
 * @param {boolean} [options.isAreaAttack] — RAW: area attacks do not deal
 *   double damage on a critical.
 * @returns {string}
 */
/** Foundry recursive-reroll modifier (rr) on every weapon die term: `3d4` -> `3d4rr1`; contiguous 1..n -> `rr<=n`. Unknown shapes are left untouched. */
export function markRerollWeaponDice(formula, values) {
  const list = (Array.isArray(values) ? values : []).map(Number).filter((v) => Number.isInteger(v) && v >= 1).sort((x, y) => x - y);
  if (!list.length) return formula;
  const contiguous = list.every((v, i) => v === i + 1);
  const cmpExpr = list.length === 1 ? String(list[0]) : contiguous ? `<=${list.length}` : null;
  if (cmpExpr === null) return formula;
  return String(formula).replace(/(\d*d\d+)(?![\w(])/gi, (m, die) => (/^\d*d1$/i.test(die) ? m : `${die}rr${cmpExpr}`));
}

export function buildDamageFormula(composition, options = {}) {
  const { extraTerms = [], isAreaAttack: isArea = false } = options;
  // AMEND-40: a composition with an unsettled ability term has no formula (its bonus total is null, and `|| 0` below would otherwise read it as zero)
  if (composition?.abilityUnresolved) throw sizeUnresolvedError(composition.abilityUnresolved);
  const dice = composition?.dice ?? {};

  const stepped = stepDamageDieFormula(dice.base, dice.dieStepIncreases || 0);
  const extraDiceFormula = buildExtraWeaponDiceFormula(stepped, dice.extraWeaponDice || 0);

  // Phase 5D-E (corrected): a canonical ×N weapon damage multiplier multiplies the WEAPON DAMAGE EXPRESSION -- the weapon dice
  // (die steps and extra weapon dice included) PLUS the contributions SWSE treats as part of weapon damage (half heroic level,
  // ability, enhancement, Weapon Specialization and every other additive bonus in composition.bonus.total). Core Rulebook:
  // weapon damage x multiplier ("6d10x2"); Legacy Era Campaign Guide: extra weapon damage is applied BEFORE the multiplier
  // ("(5d10+5)x2"). Dice riders (talent / Force Item dice) and invocation-only terms (Force Point, custom modifier) are POST
  // multiplier. The critical multiplier below then multiplies the whole result, so a x2 weapon on a critical is x4.
  // Stage per ledger entry: see DAMAGE_STAGE in resolveDamageComposition().
  const baseMult = Number(dice.baseMultiplier || 1);
  // Phase 5D-I-A: an ability that rerolls weapon-die results (Sport Hunter / Sporting Blaster Pistol) marks ONLY the weapon dice term
  // (stepped base + extra weapon dice). Talent / Force Item dice and invocation terms are appended later and are never rerolled.
  const diceTerm = markRerollWeaponDice(`${stepped}${extraDiceFormula}`, dice.rerollWeaponDiceResults);
  const bonusTotal = Number(composition?.bonus?.total || 0) + Number(dice.conditionalFlat || 0);
  const preMultiplier = bonusTotal !== 0 ? `${diceTerm} + ${bonusTotal}` : diceTerm;
  const parts = [baseMult > 1 ? `(${preMultiplier}) * ${baseMult}` : diceTerm];
  if (baseMult <= 1 && bonusTotal !== 0) parts.push(bonusTotal.toString());

  for (const term of dice.talentDice || []) {
    if (term) parts.push(term);
  }
  for (const term of dice.conditionalDiceTerms || []) {
    if (term) parts.push(term);
  }
  for (const term of dice.otherDiceTerms || []) {
    if (term) parts.push(term);
  }
  for (const term of extraTerms) {
    if (term === undefined || term === null || term === '' || term === 0) continue;
    parts.push(String(term));
  }

  let formula = parts.join(' + ');

  const isCritical = composition?.critical?.isCritical === true;
  const multiplier = Number(composition?.critical?.multiplier || 2);
  if (isCritical && !isArea && multiplier > 1) {
    formula = `(${formula}) * ${multiplier}`;
  }
  if (isCritical && composition?.critical?.bonusFormula) {
    formula = `${formula} + (${composition.critical.bonusFormula})`;
  }

  return formula;
}
