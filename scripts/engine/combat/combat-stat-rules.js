/**
 * CombatStatRules
 *
 * Small pure helpers for SWSE core combat-stat math. These functions centralize
 * the rules that are shared by derived stats, roll previews, and damage rolls.
 */

import { resolveActorRecordedSize } from "/systems/foundryvtt-swse/scripts/domain/droids/droid-size-rules.js";
import { HouseRuleService } from "/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { getHalfHeroicLevel } from "/systems/foundryvtt-swse/scripts/actors/derived/level-split.js";
import { isRangedWeapon as canonicalIsRangedWeapon, isMeleeWeapon as canonicalIsMeleeWeapon } from "/systems/foundryvtt-swse/scripts/items/weapon-branch-resolver.js";
import { getReadiedWeapons, isWeaponReadied } from "/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js";
import { isArmorItemEquipped, isEnergyShieldItem, resolveArmorData } from "/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js";
import { ModifierSource, ModifierType, createModifier } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js";
import { isReflexDefenseIncomplete } from "/systems/foundryvtt-swse/scripts/utils/reflex-defense-incomplete.js";
import { resolveArmorUsageEffects } from "/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js";
import { SWSELogger as swseLogger } from "/systems/foundryvtt-swse/scripts/utils/logger.js";

export const SIZE_ORDER = Object.freeze([
  'fine', 'diminutive', 'tiny', 'small', 'medium', 'large', 'huge', 'gargantuan', 'colossal'
]);

export const REFLEX_SIZE_MODIFIERS = Object.freeze({
  fine: 10,
  diminutive: 5,
  tiny: 2,
  small: 1,
  medium: 0,
  large: -1,
  huge: -2,
  gargantuan: -5,
  colossal: -10
});

export const DAMAGE_THRESHOLD_SIZE_BONUSES = Object.freeze({
  fine: 0,
  diminutive: 0,
  tiny: 0,
  small: 0,
  medium: 0,
  large: 5,
  huge: 10,
  gargantuan: 20,
  colossal: 50
});

// Grapple size modifier table -- Saga Edition Core Rulebook, Grapple check
// rules (grapple check = 1d20 + BAB + higher of STR/DEX modifier + size
// modifier). This is a DIFFERENT, larger-magnitude table than
// REFLEX_SIZE_MODIFIERS above -- grapple size differences swing much more
// than attack/defense size differences do. Values confirmed independently
// two ways:
//   1. Cross-checked against two published creature stat blocks already in
//      this repo's own compendium data (packs/beasts.db):
//        Aiwha (Gargantuan): BAB +3, STR 25 (+7 mod), published Grp +25
//          => size modifier = 25 - 3 - 7 = +15
//        Bantha (Huge): BAB +2, STR 28 (+9 mod), published Grp +21
//          => size modifier = 21 - 2 - 9 = +10
//   2. Independently corroborated by two separate SWSE rules-reference
//      lookups of the Core Rulebook's grapple size modifier table.
// Both give the same table: a flat step of 5 per size category, Medium = 0.
// This replaced an incorrect step-of-4 table (max +/-16) that was never
// checked against a published stat block -- see the Grapple domain section
// of docs/audits/v2-math-integrity-authority-ledger.md for the
// certification-review finding and tests/grapple-size-modifier-book-values.test.mjs
// for the golden Aiwha/Bantha regression proof.
export const GRAPPLE_SIZE_MODIFIERS = Object.freeze({
  fine: -20,
  diminutive: -15,
  tiny: -10,
  small: -5,
  medium: 0,
  large: 5,
  huge: 10,
  gargantuan: 15,
  colossal: 20
});

export function normalizeCombatSize(size) {
  const raw = String(size ?? 'medium').toLowerCase().trim();
  if (raw.includes('colossal')) return 'colossal';
  if (raw.includes('gargantuan')) return 'gargantuan';
  if (raw.includes('diminutive')) return 'diminutive';
  if (raw.includes('tiny')) return 'tiny';
  if (raw.includes('small')) return 'small';
  if (raw.includes('large')) return 'large';
  if (raw.includes('huge')) return 'huge';
  if (raw.includes('fine')) return 'fine';
  return SIZE_ORDER.includes(raw) ? raw : 'medium';
}

/**
 * P5C-RATCHET-AMEND-31 (FC-028/FC-144): the ONE strict size reader for operations that depend on a creature's size.
 * Returns one of the nine published sizes, or null when the actor has no recorded size. It never defaults to Medium and never
 * substitutes a zero modifier: an operation that needs the size must refuse (or hand the decision to the GM) when this is null.
 * The numeric helpers below (Reflex, damage threshold, grapple) call this reader. AMEND-36: when it returns null they contribute 0 to the
 * published total AND the caller must treat the result as INCOMPLETE (isActorSizeUnresolved) -- never as a finished total.
 */
export function resolveActorSizeOrNull(actor) {
  return resolveActorRecordedSize(actor);
}

/** AMEND-36: the actor's recorded size, or null. Never Medium. (Reads every recorded size field, including droidSystems.size.) */
export function getActorCombatSize(actor) {
  return resolveActorSizeOrNull(actor);
}

/** AMEND-36: true when the actor has no recorded size, so its size-derived numbers are incomplete. */
export function isActorSizeUnresolved(actor) {
  return resolveActorSizeOrNull(actor) === null;
}

/**
 * P5C-RATCHET-AMEND-39: the ONE predicate for "this creature's Reflex Defense is incomplete and must not decide a hit".
 * Reasons: 'size-unresolved' (AMEND-36: no recorded size) and 'shield-class-unresolved' (an ACTIVE personal shield whose class is
 * unresolved, from resolveArmorUsageEffects().unresolvedShieldClass: the nonproficiency -5 / Dex loss cannot be known). Never a number.
 */
export function reflexIncompleteReasons(actor) {
  if (!actor || !['character', 'npc', 'droid'].includes(actor.type)) return [];
  const reasons = [];
  if (isActorSizeUnresolved(actor)) reasons.push('size-unresolved');
  if (resolveArmorUsageEffects(actor).unresolvedShieldClass.length > 0) reasons.push('shield-class-unresolved');
  return reasons;
}

/** An actor's Reflex Defense is incomplete (size or shield class unresolved): attacks against it are GM-adjudicated. */
export function isReflexIncomplete(actor) {
  return reflexIncompleteReasons(actor).length > 0;
}

// The same test on an already derived Reflex defense record (`sizeUnresolved || incomplete`) lives in the domain layer so UI/roll readers can use it.
export { isReflexDefenseIncomplete };

function sizeTerm(table, actorOrSize) {
  const size = typeof actorOrSize === 'string' ? resolveActorSizeOrNull({ system: { size: actorOrSize } }) : resolveActorSizeOrNull(actorOrSize);
  // No recorded size: the size term is absent (0), NOT a published +0. Callers must check isActorSizeUnresolved and present the total as incomplete.
  return size === null ? 0 : (table[size] ?? 0);
}

export function getReflexSizeModifier(actorOrSize) {
  return sizeTerm(REFLEX_SIZE_MODIFIERS, actorOrSize);
}

export function getDamageThresholdSizeBonus(actorOrSize) {
  return sizeTerm(DAMAGE_THRESHOLD_SIZE_BONUSES, actorOrSize);
}

export function getGrappleSizeModifier(actorOrSize) {
  return sizeTerm(GRAPPLE_SIZE_MODIFIERS, actorOrSize);
}

/**
 * The ONLY grapple arithmetic in the codebase: BAB + best of STR/DEX +
 * size + species. A pure function over already-resolved numeric inputs --
 * it does not read an actor itself, so it can be called both by
 * `resolveGrappleBonus()` below (which resolves those inputs from a live
 * actor via SchemaAdapters) and by `derived-calculator.js`'s own
 * system.derived.grappleBonus computation (which has its own freshly
 * computed current-pass BAB/ability/size/species values available
 * in-closure, some of which may not exist on `actor` itself yet mid-pass).
 * Previously each of those two call sites independently reimplemented
 * this exact formula (including a hand-copied size table each) -- see
 * docs/audits/v2-math-integrity-authority-ledger.md's Grapple domain for
 * the certification-review finding that flagged the duplication (they
 * agreed today, but two formulas is the violation the freeze forbids,
 * agreement or not).
 *
 * @param {Object} inputs
 * @param {number} inputs.bab
 * @param {number} inputs.strMod
 * @param {number} inputs.dexMod
 * @param {number} inputs.sizeMod
 * @param {number} [inputs.speciesBonus]
 * @returns {number}
 */
export function computeGrappleBonus({ bab, strMod, dexMod, sizeMod, speciesBonus = 0 }) {
  const safeBab = Number(bab) || 0;
  const safeStr = Number(strMod) || 0;
  const safeDex = Number(dexMod) || 0;
  const safeSize = Number(sizeMod) || 0;
  const safeSpecies = Number(speciesBonus) || 0;
  return safeBab + Math.max(safeStr, safeDex) + safeSize + safeSpecies;
}

/**
 * Canonical, standalone Grapple bonus resolver for a live actor: resolves
 * BAB/ability/size/species inputs via SchemaAdapters and the shared size
 * helper, then delegates to computeGrappleBonus() for the actual math --
 * so a caller that can't read a pre-computed system.derived.grappleBonus
 * (e.g. because derived data hasn't been computed yet) has ONE correct
 * formula to fall back to, instead of an independently-maintained
 * approximation that can silently omit terms. See
 * docs/audits/v2-math-integrity-authority-ledger.md's Grapple domain --
 * scripts/houserules/houserule-grapple.js previously fell back to
 * BAB + STR only (no size, no species, no best-of-DEX), which was
 * confirmed wrong for any DEX-based grappler.
 *
 * Deliberately NOT used by derived-calculator.js: that pass has its own
 * freshly computed current-pass values (BAB, ability mods, etc.) that may
 * not yet be written onto `actor` itself when this runs, so reading them
 * back off `actor` via SchemaAdapters here could see stale data from the
 * previous prepare cycle. derived-calculator.js calls
 * computeGrappleBonus() directly with its own in-closure values instead.
 *
 * @param {Actor} actor
 * @returns {number}
 */
export function resolveGrappleBonus(actor) {
  if (!actor) return 0;
  return computeGrappleBonus({
    bab: SchemaAdapters.getBAB(actor),
    strMod: SchemaAdapters.getAbilityMod(actor, 'str'),
    dexMod: SchemaAdapters.getAbilityMod(actor, 'dex'),
    sizeMod: getGrappleSizeModifier(actor),
    speciesBonus: actor.system?.speciesCombatBonuses?.grapple ?? actor.system?.speciesTraitBonuses?.combat?.grapple ?? 0
  });
}

function numeric(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeSelector(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Math Integrity Freeze, Batch 2B: branch classification is delegated to the
// single canonical authority (scripts/items/weapon-branch-resolver.js).
// A full pack scan found system.weaponCategory holds a literal "melee"/
// "ranged" branch value on 100% of shipped weapon records, while
// meleeOrRanged is absent on all of them (schema-defaulted, not authored,
// at materialization time) -- so the old explicitBranch()-first precedence
// here was proven to misclassify real ranged weapons (the "Bluebolt" bug).
export function isRangedWeapon(weapon) {
  return canonicalIsRangedWeapon(weapon);
}

export function isMeleeWeapon(weapon) {
  return canonicalIsMeleeWeapon(weapon);
}


// Phase 5D-H: a canonical weapon's kind (group / light / thrown / vehicle) is its selected form's structured descriptor; the text
// heuristics below remain for weapons without a canonical identity. null = not canonical (caller keeps its legacy text rule).
function canonicalKind(weapon, tokens, opts = {}) {
  const shape = shapeOfWeapon(weapon);
  if (shape.source === 'legacy') return null;
  if (shape.source !== 'canonical') return false;
  // AMEND-36: only the 'light' test depends on the wielder's size; the caller supplies it (opts.wielderSize). No size is ever assumed here: a missing
  // wielder size leaves the light question unanswered (not light), exactly as AMEND-31 does for the hands path.
  return descriptorMatchesAny(shape.descriptor, tokens, { ...opts });
}

export function isLightMeleeWeapon(weapon, wielderSize = null) {
  if (!isMeleeWeapon(weapon)) return false;
  { const c = canonicalKind(weapon, ['light'], { wielderSize }); if (c !== null) return c; }
  const system = weapon?.system ?? {};
  if (system.light === true || system.isLight === true || system.properties?.includes?.('light')) return true;
  const text = [
    weapon?.name,
    system.weaponGroup,
    system.group,
    system.weaponCategory,
    system.category,
    system.subcategory,
    system.subtype,
    system.weaponType,
    system.type,
    Array.isArray(system.properties) ? system.properties.join(' ') : ''
  ].map(value => String(value ?? '').toLowerCase()).join(' ');
  return /light\s+melee|knife|dagger|short\s+sword|vibroblade/.test(text);
}

export function isAdvancedMeleeWeapon(weapon) {
  if (!isMeleeWeapon(weapon)) return false;
  { const c = canonicalKind(weapon, ['advanced-melee']); if (c !== null) return c; }
  const system = weapon?.system ?? {};
  const text = [
    weapon?.name,
    system.weaponGroup,
    system.group,
    system.weaponCategory,
    system.category,
    system.subcategory,
    system.subtype,
    system.weaponType,
    system.type,
    Array.isArray(system.properties) ? system.properties.join(' ') : ''
  ].map(value => String(value ?? '').toLowerCase()).join(' ');
  return /advanced\s+melee/.test(text) || text.includes('advanced melee weapons');
}

export function isPistolWeapon(weapon) {
  { const c = canonicalKind(weapon, ['pistols']); if (c !== null) return c; }
  const system = weapon?.system ?? {};
  const text = [
    weapon?.name,
    system.weaponGroup,
    system.group,
    system.weaponCategory,
    system.category,
    system.subcategory,
    system.subtype,
    system.weaponType,
    system.type,
    Array.isArray(system.properties) ? system.properties.join(' ') : ''
  ].map(value => String(value ?? '').toLowerCase()).join(' ');
  return /\bpistol\b|\bpistols\b/.test(text);
}

export function isVehicleWeapon(weapon) {
  const system = weapon?.system ?? {};
  if (system.vehicleWeapon === true || system.starshipWeapon === true || system.weaponSystem === true) return true;
  // Phase 5D-H: beyond the explicit structured Item flags, a canonical weapon is a personal weapon (never inferred from name/text)
  { const shape = shapeOfWeapon(weapon); if (shape.source === 'canonical') return false; }
  const properties = Array.isArray(system.properties) ? system.properties : [];
  const traits = Array.isArray(system.traits) ? system.traits : [];
  const candidates = [
    weapon?.name,
    system.weaponGroup,
    system.group,
    system.weaponCategory,
    system.category,
    system.subcategory,
    system.subtype,
    system.weaponType,
    system.type,
    system.itemType,
    system.sourceType,
    ...properties,
    ...traits
  ].map(value => String(value ?? '').toLowerCase()).join(' ');
  return /vehicle\s+weapon|vehicle-weapon|starship\s+weapon|starship-weapon|weapon\s+system|weapon-system|turbolaser|laser\s+cannon|ion\s+cannon|proton\s+torpedo|concussion\s+missile/.test(candidates);
}

function actorHasEquippedPistol(actor) {
  try {
    // READY weapons only (effective READIED); the legacy equipped flag / status text decide nothing
    return getReadiedWeapons(actor).some(item => isPistolWeapon(item));
  } catch (_err) {
    return false;
  }
}

function actorHasTalentNamed(actor, names = []) {
  const wanted = new Set((Array.isArray(names) ? names : [names]).map(normalizeSelector).filter(Boolean));
  if (!wanted.size) return false;
  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (!item || item.type !== 'talent') continue;
      // Phase 5D-H: canonical ability identity first; display name only for an ability that carries none
      if (wanted.has(normalizeSelector(canonicalFeatSlug(item) ?? item.name))) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function isLightsaberWeapon(weapon) {
  { const c = canonicalKind(weapon, ['lightsabers']); if (c !== null) return c; }
  const system = weapon?.system ?? {};
  const properties = Array.isArray(system.properties) ? system.properties : [];
  const candidates = [
    weapon?.name,
    system.weaponGroup,
    system.group,
    system.weaponCategory,
    system.category,
    system.subcategory,
    system.subtype,
    system.weaponType,
    system.type,
    ...properties
  ].map(normalizeSelector);
  return candidates.some(value => value.includes('lightsaber'));
}

export function isThrownMeleeWeapon(weapon) {
  { const c = canonicalKind(weapon, ['thrown', 'grenade']); if (c !== null) return c; }
  const system = weapon?.system ?? {};
  const text = [system.range, system.rangeType, system.category, system.subcategory, system.properties?.join?.(' '), weapon?.name]
    .map(v => String(v ?? '').toLowerCase())
    .join(' ');
  return system.thrown === true || /thrown|grenade/.test(text);
}

import { PROJECTED_ATTACK_ABILITIES, ATTACK_ABILITY_OVERRIDE_FLAG, readAttackAbilityOverride } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/attack-ability-override.js";
import { canonicalRangePenalty } from "/systems/foundryvtt-swse/scripts/items/weapon-runtime/canonical-range.js";
import { canonicalFeatSlug } from '/systems/foundryvtt-swse/scripts/items/weapon-runtime/ability-selector.js';
import { isItemActivated } from '/systems/foundryvtt-swse/scripts/engine/inventory/item-activation-state.js';
import { shapeOfWeapon, attackSelectionOf } from '/systems/foundryvtt-swse/scripts/items/weapon-runtime/attack-consumer.js';
import { descriptorMatchesAny } from '/systems/foundryvtt-swse/scripts/items/weapon-runtime/weapon-descriptor.js';
import { ownedSizeStateOf } from '/systems/foundryvtt-swse/scripts/items/weapon-runtime/wielding-size.js';

// Attack-ability provenance (Phase 5D-B). Production/canonical weapons carry a PROJECTED system.attackAttribute (generated
// from the item's branch; the projection vocabulary is only str/dex) that is not player intent. For a canonical weapon with a
// selected profile the ability is therefore resolved as:
//   1. flags.foundryvtt-swse.attackAbilityOverride  (written only by genuine player edits: item sheet / weapon config dialog)
//   2. a stored system.attackAttribute outside the projection vocabulary (con/int/wis/cha can only be a player choice --
//      keeps e.g. Noble Fencing Style 'cha' setups working)
//   3. the selected profile's branch default (ranged -> DEX, melee -> STR)
// Legacy/custom weapons keep the pre-5D-B rule: any stored attackAttribute is explicit.
export { ATTACK_ABILITY_OVERRIDE_FLAG, readAttackAbilityOverride };

export function getWeaponAttackAbility(actor, weapon, context = {}) {
  const system = weapon?.system ?? {};
  const explicit = String(system.attackAttribute ?? system.combat?.attack?.ability ?? '').toLowerCase();
  const profileBranch = context?.weaponRuntime?.source === 'canonical' ? context.weaponRuntime.branch : null;
  if (profileBranch === 'ranged' || profileBranch === 'melee') {
    const override = readAttackAbilityOverride(weapon);
    if (override) return override;
    const stored = explicit.includes('dex') ? 'dex' : explicit.includes('str') ? 'str' : explicit;
    if (stored && !PROJECTED_ATTACK_ABILITIES.has(stored)) return stored;
    return profileBranch === 'ranged' ? 'dex' : 'str';
  }
  const defaultAbility = isRangedWeapon(weapon) && !isMeleeWeapon(weapon) ? 'dex' : 'str';
  let resolved = defaultAbility;

  if (explicit) {
    if (explicit.includes('dex')) resolved = 'dex';
    else if (explicit.includes('str')) resolved = 'str';
    else resolved = explicit;
  }

  // Noble Fencing Style's rule text ("you can use your Charisma modifier
  // instead of your Strength modifier") is permissive, not mandatory. This
  // function's own explicit-attackAttribute handling immediately above is
  // already the project's one player-owned-attack-ability activation
  // contract: a player who wants Noble Fencing Style's benefit sets
  // weapon.system.attackAttribute to 'cha' directly, and that explicit
  // choice is honored verbatim, for all six abilities, unconditionally.
  // A prior version of this function instead auto-substituted CHA whenever
  // the talent, proficiency, and weapon-type conditions matched (first
  // unconditionally, then gated to only when CHA was mathematically
  // better) -- both variants rewrote the resolved ability based purely on
  // owning the talent, with no player activation step, which is exactly
  // what the already-certified Batch 2B policy forbids: "the player owns
  // the chosen attack attribute unless a specific implemented rule
  // explicitly overrides it at roll time." No selected-combat-option,
  // per-weapon selection, or roll-context flag exists anywhere in the repo
  // (grepped combat-option-resolver.js's static option table and
  // roll-config.js) that could serve as that "specific implemented rule";
  // the only real activation mechanism is the explicit attackAttribute
  // field this function already reads first. So owning the talent alone
  // must never change the resolved ability -- only an explicit
  // attackAttribute: 'cha' does, exactly like every other ability.
  return resolved;
}

export function getRangePenalty(weapon, context = {}) {
  // Phase 5D-D: for a canonical weapon the selected attack form's range facet (context.weaponRuntime.range) supplies the band
  // table / short-range override / melee-no-range; stale Item-level range fields (system.rangePenalty/currentRangePenalty)
  // never override it. An explicit caller-supplied penalty still wins; a facet with no structured table ('pending') falls
  // through to the existing generic band arithmetic below. Legacy weapons are unchanged.
  const canonicalRuntime = context?.weaponRuntime?.source === 'canonical' ? context.weaponRuntime : null;
  // Weapon three-gate W2 (C-RNG-02): for a canonical BANDED form the selected profile's band table is the penalty authority. A bare caller
  // number (context.rangePenalty / modifiers.rangePenalty) cannot replace it; the only override is an explicit GM adjudication record
  // ({ penalty, reason }) honored for a GM user, so the replacement is deliberate and auditable. Legacy / non-banded forms keep the
  // caller-supplied penalty exactly as before.
  const canonicalBanded = canonicalRuntime?.range?.status === 'banded';
  if (canonicalBanded) {
    const adj = context.rangeAdjudication;
    const adjPenalty = Number(adj?.penalty);
    if (adj && Number.isFinite(adjPenalty) && String(adj.reason ?? '').trim() && globalThis.game?.user?.isGM === true) return adjPenalty;
  } else {
    const explicit = Number(context.rangePenalty ?? context.modifiers?.rangePenalty ?? (canonicalRuntime ? undefined : (weapon?.system?.rangePenalty ?? weapon?.system?.currentRangePenalty)));
    if (Number.isFinite(explicit)) return explicit;
  }
  if (canonicalRuntime) {
    const canonical = canonicalRangePenalty(canonicalRuntime.range, context.rangeBand ?? context.range);
    if (canonical !== null) return canonical;
  }

  const band = String(context.rangeBand ?? context.range ?? weapon?.system?.rangeBand ?? '').toLowerCase();
  if (band === 'short') return -2;
  if (band === 'medium') return -5;
  if (band === 'long') return -10;
  return 0;
}

export function getWeaponFlatAttackBonus(weapon) {
  const system = weapon?.system ?? {};
  return numeric(system.attackBonus ?? system.combat?.attack?.bonus ?? 0, 0);
}

export function getWeaponFlatDamageBonus(weapon) {
  const system = weapon?.system ?? {};
  return numeric(system.flatDamageBonus ?? system.damageFlatBonus ?? system.combat?.damage?.bonus ?? 0, 0);
}

function pushWeaponModifierSafe(modifiers, data) {
  try {
    modifiers.push(createModifier(data));
  } catch (err) {
    swseLogger.error(`[CombatStatRules] Skipping invalid weapon modifier (${data?.sourceName ?? data?.sourceId ?? 'unknown source'}):`, err);
  }
}

// Math Integrity Freeze, Attack Bonus round 4 (found while writing that
// round's own cross-type stacking tests): the original weapons-engine.js
// version of this mapping was a narrow allowlist (force/enhancement/
// untyped/equipment only) that silently downgraded any OTHER canonical
// bonusType (competence, circumstance, morale, insight, dodge, penalty,
// armor, restriction, flanking) to UNTYPED -- which would have wrongly let
// two same-type crystal modifiers both stack instead of correctly
// colliding. Matches the existing membership-check idiom this project
// already uses for the identical problem in
// grappling-system.js#collectContextualGrappleModifiers(). Still used for
// the (currently zero, but possible) case of a future ATTACK_BONUS crystal
// record that does specify an explicit bonusType.
function mapWeaponUpgradeBonusType(bonusType) {
  const key = String(bonusType ?? '').toLowerCase().trim();
  return Object.values(ModifierType).includes(key) ? key : ModifierType.UNTYPED;
}

// Math Integrity Freeze, Attack Bonus round 7: a lightsaber's attunement/
// crystal attack benefit belongs to its creator ONLY while that creator is
// attuned to the blade -- ownership or mere possession is not enough, and
// this must gate BOTH the generic self-built +1 and every crystal
// ATTACK_BONUS/CONDITIONAL_ATTACK record, not just the generic +1 as prior
// rounds had it. Resolves both the current and legacy flag scopes (the
// construction engine writes both `flags.foundryvtt-swse` and `flags['foundryvtt-swse']`
// symmetrically today, but older actor data may carry only one).
function isSelfBuiltLightsaberAttunedToActor(actor, weapon) {
  if (!actor || !weapon) return false;
  const currentFlags = weapon.flags?.['foundryvtt-swse'] ?? {};
  const legacyFlags = weapon.flags?.['foundryvtt-swse'] ?? {};
  const builtBy = currentFlags.builtBy ?? legacyFlags.builtBy ?? null;
  const attunedBy = currentFlags.attunedBy ?? legacyFlags.attunedBy ?? null;
  return builtBy === actor.id && attunedBy === actor.id;
}

// The generator's virtual, no-mechanical-payload crystal option (selectable
// in the construction/edit UI to represent "no special crystal"; see
// lightsaber-construction-engine.js#getDefaultKyberCrystalOption()) -- its
// id is a stable constant, never a real compendium document id.
const STANDARD_BASELINE_CRYSTAL_ID = 'lightsaber-crystal-standard-kyber';

// True when the weapon's recorded crystal choice is the standard/no-special-
// benefit baseline -- the case that earns the generic self-built +1 -- as
// opposed to a real named crystal whose own records (if any) apply INSTEAD
// of that +1, never alongside it. Deciding this from crystal IDENTITY
// (recorded at construction/edit time in `lightsaberConfig.crystalId`)
// rather than from "the modifiers array happens to be empty" matters
// because an alternate crystal with no ATTACK_BONUS record (Sigil, Kasha,
// ...) must NOT regain the +1 its own chosen benefit replaced merely for
// lacking an attack-relevant record of its own. A weapon with no recorded
// crystal identity AT ALL (`crystalId` absent) and no modifier records is
// treated as the same legacy/compatibility case this project's earlier
// rounds already certified (a self-built lightsaber attuned before
// `lightsaberConfig` provenance existed) -- gated on an EMPTY modifiers
// array too, so a real crystal recorded without provenance can never fall
// into this branch and regrant its own already-interpreted ATTACK_BONUS/
// CONDITIONAL_ATTACK record a second time as a generic +1.
function isStandardBaselineLightsaberCrystal(crystalId, weaponModifierRecords) {
  if (crystalId === STANDARD_BASELINE_CRYSTAL_ID) return true;
  return crystalId === null && (!Array.isArray(weaponModifierRecords) || weaponModifierRecords.length === 0);
}

/**
 * Math Integrity Freeze, Attack Bonus round 5 (blocker fix): the single,
 * weapon-scoped authority for a lightsaber's attunement bonus and its
 * installed crystal/accessory attack modifiers -- Modifier objects, not
 * pre-summed numbers, so a stacking-sensitive consumer
 * (combat-roll-math.js#resolveAttackBonus()'s unified typed pool) can
 * resolve them together with every other typed attack contribution rather
 * than silently never seeing them at all.
 *
 * GENERATOR-NATIVE SOURCE (round 5 correction): a round-4 version of this
 * function read `weapon.system.installedUpgrades` (an array of ids
 * resolved via `actor.items.get()` against separate owned `weaponUpgrade`
 * items) and a `{domain, bonusType, value}` modifier shape. Neither matches
 * how a lightsaber is actually built. Confirmed directly against
 * `lightsaber-construction-engine.js#createBuiltLightsaber()`/
 * `applyEdits()`: the selected crystal's and accessories' own
 * `system.modifiers` records are copied VERBATIM onto the finished weapon's
 * OWN `system.modifiers` array -- no separate owned `weaponUpgrade` item,
 * no `installedUpgrades` field, ever gets populated by that (the only live)
 * construction path. `weapon.system.installedUpgrades` does have one live
 * writer elsewhere (`install-remove-engine.js`, the general, non-lightsaber
 * slot-upgrade system), but its array holds `{id: randomInstanceId, name,
 * cost, ...}` display-summary objects, not actor-item references -- a
 * completely different shape, unrelated to lightsaber crystals, and never
 * matching the id-lookup this function used to perform either way. The
 * round-4 shape had no live producer at all; this version reads the real
 * one.
 *
 * FAIL-CLOSED INTERPRETATION (round 5 correction): the real compiled
 * `packs/lightsaber-crystals.db` is a heterogeneous rules-record schema
 * (`type` values include ATTACK_BONUS, CONDITIONAL_ATTACK, DAMAGE_BONUS,
 * CONDITIONAL_DAMAGE, DEFENSE_BONUS, ENEMY_PENALTY, SKILL_BONUS,
 * SKILL_MODIFIER, HEALING_BONUS, DAMAGE_TYPE_CHANGE, DAMAGE_REDUCTION,
 * CRITICAL_BONUS, FORCE_POINT_DIE_UPGRADE, REROLL_ABILITY, LIGHT_EMISSION,
 * SENSE_OVERRIDE, ALIGNMENT_REFLECTION, CRITICAL_FAILURE -- confirmed by
 * direct inspection, not inferred from the older `data/
 * lightsaber-components.json`/`lightsaber-items-import.ndjson` reference
 * files, which use a different, non-authoritative shape). A round-4 helper
 * defaulted any record with no recognized `domain` to `'attack.bonus'` --
 * on the REAL schema (which has no `domain` field at all) that would have
 * silently turned Kasha's +2 Will Defense, Sigil's +2 damage, Mantle's +2
 * Use the Force, Compressed's -2 enemy Block penalty, and more, into
 * permanent attack bonuses. Only `type === 'ATTACK_BONUS'` (with its own
 * `target === 'attack'`) is interpreted as a flat attack Modifier here.
 * `type === 'CONDITIONAL_ATTACK'` (Heart of the Guardian: +2 vs lightsaber
 * wielders; Hurikane: +2 vs armored targets) is now automated (round 6):
 * `resolveAttackBonus()` resolves the roll's authoritative target actor via
 * its own `getTargetActorFromOptions(context)` call (the SAME target
 * resolver the rest of the attack pipeline already uses -- no second
 * resolver invented) and passes it in as `targetActor`. The condition is
 * evaluated against ONLY that resolved target -- no target resolvable at
 * all (no `targetActor` argument) always yields no contribution, matching
 * the dialog's own "fail closed, never guess a target" contract. Every
 * other `type` is a non-attack effect and emits nothing for Attack Bonus
 * purposes -- there is no unknown-type fallback, and an unrecognized
 * `condition` string on a CONDITIONAL_ATTACK record also fails closed
 * (see CONDITIONAL_ATTACK_CRYSTAL_CONDITIONS below).
 *
 * ATTUNEMENT GATE + STANDARD-CRYSTAL DOUBLE-COUNT (round 7 correction):
 * round 6 (and every prior round) added the generic "Attuned lightsaber"
 * +1 UNCONDITIONALLY for any self-built/attuned weapon, THEN separately
 * interpreted `ATTACK_BONUS`/`CONDITIONAL_ATTACK` records with no
 * attunement gate at all -- so an attuned Ilum-crystal saber (Ilum's own
 * record is `{type:'ATTACK_BONUS', value:1, target:'attack'}`) scored +2,
 * and a NON-attuned wielder of any crystal-bearing saber still received
 * the crystal's own ATTACK_BONUS/CONDITIONAL_ATTACK records. Both are
 * wrong. Per SWSE lightsaber construction: the standard crystal's normal
 * benefit IS the self-built/attuned +1 -- not a separate bonus alongside
 * it -- and an alternate crystal's benefit REPLACES that +1 rather than
 * adding to it; every crystal/accessory attack-relevant benefit applies
 * only to the creator while attuned. Both the generic +1 and every
 * `ATTACK_BONUS`/`CONDITIONAL_ATTACK` record below are now gated on
 * `isSelfBuiltLightsaberAttunedToActor(actor, weapon)`; which of the two
 * (the generic +1, or the crystal's own recorded benefit) applies is
 * decided by whether the weapon's recorded crystal is the generator's
 * virtual standard-baseline crystal (`isStandardBaselineLightsaberCrystal`
 * below) -- not by "the modifiers array happens to be empty," which would
 * wrongly regrant +1 to an alternate crystal (Sigil, Kasha, ...) whose own
 * records simply don't happen to include an ATTACK_BONUS. Accessories are
 * a separate, independent component slot -- their own records (if any)
 * still run through the normal per-record loop below regardless of which
 * crystal was chosen, so a baseline-crystal saber with an attack-relevant
 * accessory correctly receives both.
 *
 * This was previously implemented ONLY inside weapons-engine.js (an
 * actor-wide, all-equipped-weapons collector), which combat-roll-math.js
 * cannot import without creating a circular dependency (weapons-engine.js
 * already imports resolveAttackBonus()/resolveDamageBonus() FROM this
 * file's sibling combat-roll-math.js -- see that file's own header
 * comment). Centralizing the weapon-scoped logic here, with
 * WeaponsEngine.getWeaponModifiers() calling it once per equipped weapon
 * instead of duplicating it, gives both consumers one shared authority
 * instead of two independently-maintained copies.
 *
 * Deliberately does NOT include the weapon's flat enhancement bonus
 * (system.combat.attack.bonus, already read structurally by
 * getWeaponFlatAttackBonus() above) or a nonproficiency penalty (already
 * computed structurally in resolveAttackBonus()) -- those are structural
 * mirrors of core attack arithmetic, not additional typed contributions,
 * and including them here would double-count them.
 *
 * @param {Actor} actor
 * @param {Item} weapon - the SPECIFIC weapon being rolled; reads only this
 *   weapon's own `system.modifiers` (never another equipped weapon's).
 * @param {{targetActor?: Actor|null}} [options] - the roll's resolved
 *   target actor, for CONDITIONAL_ATTACK crystal records. Omit/null when no
 *   target is resolvable; conditional contributions then simply don't apply.
 * @returns {Modifier[]}
 */
export function getWeaponAttunementAndUpgradeModifiers(actor, weapon, { targetActor = null } = {}) {
  const modifiers = [];
  if (!actor || !weapon || weapon.type !== 'weapon') return modifiers;
  if (weapon.system?.subtype !== 'lightsaber') return modifiers;
  if (!isSelfBuiltLightsaberAttunedToActor(actor, weapon)) return modifiers;

  // The crystal/accessory Item's own name is not embedded in the copied
  // modifier record (construction merges every selected component's
  // `system.modifiers` into one flat array with no per-record origin tag),
  // so the best available provenance is the crystal id construction
  // recorded on the weapon itself -- resolved to a real name when the
  // crystal is still a resolvable Item, generic otherwise.
  const crystalId = weapon.flags?.['foundryvtt-swse']?.lightsaberConfig?.crystalId
    ?? weapon.flags?.['foundryvtt-swse']?.lightsaberConfig?.crystalId
    ?? null;
  const crystalLabel = (crystalId && actor.items?.get?.(crystalId)?.name) || 'Crystal';

  const weaponModifierRecords = Array.isArray(weapon.system?.modifiers) ? weapon.system.modifiers : [];

  if (isStandardBaselineLightsaberCrystal(crystalId, weaponModifierRecords)) {
    pushWeaponModifierSafe(modifiers, {
      source: ModifierSource.ITEM,
      sourceId: weapon.id,
      sourceName: `${weapon.name} (Attuned)`,
      target: 'attack.bonus',
      type: ModifierType.UNTYPED,
      value: 1,
      enabled: true,
      priority: 45,
      description: 'Attuned lightsaber bonus (standard crystal)'
    });
  }

  if (!weaponModifierRecords.length) return modifiers;

  let attackRecordIndex = 0;
  let conditionalRecordIndex = 0;
  for (const record of weaponModifierRecords) {
    if (!record || typeof record !== 'object') continue;
    const recordType = String(record.type ?? '').toUpperCase();

    if (recordType === 'CONDITIONAL_ATTACK') {
      conditionalRecordIndex += 1;
      const value = Number(record.value);
      if (!Number.isFinite(value) || value === 0) continue;
      if (!targetQualifiesForConditionalAttackCrystal(record.condition, targetActor)) continue;
      const label = conditionalRecordIndex > 1 ? `${crystalLabel} ${conditionalRecordIndex}` : crystalLabel;
      pushWeaponModifierSafe(modifiers, {
        source: ModifierSource.ITEM,
        sourceId: `${weapon.id}_conditional-attack-${conditionalRecordIndex}`,
        sourceName: `${weapon.name} (${label})`,
        target: 'attack.bonus',
        type: record.bonusType ? mapWeaponUpgradeBonusType(record.bonusType) : ModifierType.UNTYPED,
        value,
        enabled: true,
        priority: 55,
        description: `${label} attack modifier (${record.condition})`
      });
      continue;
    }

    if (recordType !== 'ATTACK_BONUS') {
      // Every other non-attack rule kind: see the fail-closed doc comment
      // above. Intentionally no fallback.
      continue;
    }
    if (String(record.target ?? '').toLowerCase() !== 'attack') continue;
    const value = Number(record.value);
    if (!Number.isFinite(value) || value === 0) continue;
    attackRecordIndex += 1;
    const label = attackRecordIndex > 1 ? `${crystalLabel} ${attackRecordIndex}` : crystalLabel;
    pushWeaponModifierSafe(modifiers, {
      source: ModifierSource.ITEM,
      sourceId: `${weapon.id}_attack-bonus-${attackRecordIndex}`,
      sourceName: `${weapon.name} (${label})`,
      target: 'attack.bonus',
      type: record.bonusType ? mapWeaponUpgradeBonusType(record.bonusType) : ModifierType.UNTYPED,
      value,
      enabled: true,
      priority: 55,
      description: `${label} attack modifier`
    });
  }

  return modifiers;
}

// ─── CONDITIONAL_ATTACK crystal target qualification ───────────────────────
// Math Integrity Freeze, Attack Bonus round 6: Heart of the Guardian
// ("vs-lightsaber-wielders") and Hurikane ("vs-armored") are the only two
// real CONDITIONAL_ATTACK records in packs/lightsaber-crystals.db. Each
// condition string maps to exactly one qualification check against the
// resolved target actor; an unrecognized condition string fails closed
// (no contribution) rather than guessing what it might mean.

const CONDITIONAL_ATTACK_CRYSTAL_CONDITIONS = Object.freeze({
  'vs-armored': targetActorHasPositiveReflexArmorBonus,
  'vs-lightsaber-wielders': targetActorWieldsActiveLightsaber
});

function targetQualifiesForConditionalAttackCrystal(condition, targetActor) {
  if (!targetActor) return false;
  const check = CONDITIONAL_ATTACK_CRYSTAL_CONDITIONS[String(condition ?? '').toLowerCase().trim()];
  if (!check) return false;
  return check(targetActor);
}

// "vs-armored" (Hurikane): the real rule is a target with an ARMOR BONUS TO
// REFLEX DEFENSE, not merely "wearing any armor-typed item." Uses the
// certified armor equipped-state authority
// (armor-data-resolver.js#isArmorItemEquipped()) AND the canonical resolved
// armor data (armor-data-resolver.js#resolveArmorData()) for the actual
// Reflex bonus value -- never reconstructed inline here. An Energy Shield
// is stored as an armor-type item too but is not body armor
// (isEnergyShieldItem() excludes it; resolveArmorData() also zeroes its
// reflexBonus, so this is a defense-in-depth double exclusion, not a
// behavior difference). Equipped armor with a zero Reflex bonus (e.g. the
// Cortosis Gauntlet, worn specifically for its lightsaber-blocking property
// with no Reflex contribution) correctly does not qualify.
function targetActorHasPositiveReflexArmorBonus(targetActor) {
  const items = Array.from(targetActor?.items ?? []);
  return items.some((item) => {
    if (item?.type !== 'armor') return false;
    if (isEnergyShieldItem(item)) return false;
    if (!isArmorItemEquipped(item)) return false;
    return Number(resolveArmorData(item).reflexBonus) > 0;
  });
}

// "vs-lightsaber-wielders" (Heart of the Guardian): the real rule requires
// the target to be currently WIELDING an ACTIVE lightsaber -- two
// independent facts, ownership being neither. Wielding reuses the shared
// ready-weapon authority (combat-readiness.js: effective READIED, E4-C1 WP5)
// combined with the
// canonical lightsaber classification (isLightsaberWeapon() above).
// Activation is deliberately NOT read from
// WeaponVisualProfileResolver.resolveActiveLightsaber() -- that authority
// additionally requires emitLight (a token-light VISUAL setting), which a
// combat rule must never depend on. isItemActivated() below instead mirrors
// exactly the "current" activation-state read
// InventoryEngine.toggleActivated() itself uses before flipping it
// (system.activated, with its own system.active fallback).
function targetActorWieldsActiveLightsaber(targetActor) {
  const items = Array.from(targetActor?.items ?? []);
  return items.some((item) => isLightsaberWeapon(item)
    && isWeaponReadied(targetActor, item)
    && isItemActivated(item));
}

function normalizeCriticalMultiplier(value, fallback = 2) {
  if (value === null || value === undefined || value === '') return fallback;
  const match = String(value).trim().match(/\d+/);
  const parsed = match ? Number(match[0]) : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getCriticalMultiplier(weapon, fallback = 2) {
  const system = weapon?.system ?? {};
  return normalizeCriticalMultiplier(
    system.criticalMultiplier
      ?? system.critMultiplier
      ?? system.combat?.critical?.multiplier
      ?? system.critical?.multiplier
      ?? system.multiplier,
    fallback
  );
}

export function isAreaAttack(weaponOrContext = {}, context = {}) {
  const weapon = weaponOrContext?.system ? weaponOrContext : null;
  const options = weapon ? context : weaponOrContext;
  const system = weapon?.system ?? {};
  const text = [
    system.attackShape,
    system.attackType,
    system.area,
    system.blastRadius,
    system.burstRadius,
    system.properties?.join?.(' '),
    options?.attackShape,
    options?.attackType,
    options?.area,
    options?.workflowContext?.attackShape,
    options?.workflowContext?.attackType
  ].map(value => String(value ?? '').toLowerCase()).join(' ');

  return options?.areaAttack === true
    || options?.isAreaAttack === true
    || options?.workflowContext?.areaAttack === true
    || options?.workflowContext?.isAreaAttack === true
    || system.areaAttack === true
    || system.isAreaAttack === true
    || /\b(area|blast|burst|cone|line|splash)\b/.test(text);
}

const HALF_LEVEL_DAMAGE_HOUSE_RULE_KEY = 'forcePowerDamageAddsHalfLevel';
const ELEMENTAL_HALF_LEVEL_EXCLUSION_KEYS = new Set([
  'acid',
  'cold',
  'cryo',
  'electric',
  'electrical',
  'energy',
  'fire',
  'ion',
  'radiation',
  'sonic'
]);

function damageTypesFromContext(context = {}) {
  return [
    context.damageType,
    context.damage?.type,
    context.weapon?.system?.damageType,
    context.item?.system?.damageType,
    ...(Array.isArray(context.damageTypes) ? context.damageTypes : []),
    ...(Array.isArray(context.tags) ? context.tags : [])
  ].map(value => String(value ?? '').trim().toLowerCase()).filter(Boolean);
}

function isExcludedElementalDamage(context = {}) {
  return damageTypesFromContext(context).some(type => ELEMENTAL_HALF_LEVEL_EXCLUSION_KEYS.has(type));
}

function forcePowerDamageAddsHalfLevel() {
  // DC-A01: the setting lives in the system namespace; HouseRuleService is the only settings reader (default off).
  return HouseRuleService.getBoolean(HALF_LEVEL_DAMAGE_HOUSE_RULE_KEY, false) === true;
}

function isForcePowerDamageContext(context = {}) {
  const type = String(context.type ?? context.rollType ?? context.sourceType ?? '').toLowerCase();
  if (type.includes('force')) return true;
  if (context.forcePower === true || context.isForcePower === true) return true;
  const itemType = String(context.item?.type ?? context.power?.type ?? '').toLowerCase();
  return itemType === 'force-power' || itemType === 'forcepower';
}

function isWeaponDamageContext(context = {}) {
  if (context.isWeaponDamage === true) return true;
  const itemType = String(context.item?.type ?? context.weapon?.type ?? '').toLowerCase();
  return itemType === 'weapon';
}

/**
 * Half level damage rule.
 *
 * Saga weapon damage normally adds one-half heroic level. Force power damage does
 * not add half level by default in this system because many powers already encode
 * full dice progressions; a world setting can enable it for tables that use that
 * house rule. Elemental/energy style packets stay excluded unless explicitly
 * weapon-backed to avoid double-scaling state/effect damage.
 */
export function getHalfLevelDamageBonus(actor, item = null, context = {}) {
  // Damage SSOT migration, vehicle-domain fix: a named gunner firing a
  // vehicle-mounted weapon reaches this function with `actor` set to the
  // gunner (see crew-skill-router.js -> attacks.js#rollAttack() ->
  // damage.js#rollDamage()), never the vehicle. Without this gate the
  // gunner's own personal half-heroic-level was silently added to vehicle
  // weapon damage -- a contribution SWSE vehicle/starship weapon damage
  // does not call for (fixed dice + vehicle-scale multiplier, not a
  // personal-weapon-style character-scaled formula). Confirmed live via
  // docs/audits/v2-damage-modifier-authority-audit-correction-1.md §4.
  const weaponForGate = context.item ?? context.weapon ?? item;
  if (isVehicleWeapon(weaponForGate)) return 0;
  const level = getHalfHeroicLevel(actor); // personal weapon damage: one-half HEROIC level (3N-DC)
  if (!level) return 0;
  const enriched = { ...context, item: context.item ?? item, weapon: context.weapon ?? item };
  if (isForcePowerDamageContext(enriched) && !forcePowerDamageAddsHalfLevel()) return 0;
  if (isExcludedElementalDamage(enriched) && !isWeaponDamageContext(enriched)) return 0;
  return level;
}

// P5C-RATCHET-AMEND-40: whether a weapon counts as "light" depends on the WIELDER'S size. When the wielder has no recorded size, a positive Strength modifier
// on a two-handed melee attack cannot be settled automatically if the weapon's light status actually changes with size: the damage total is not computed
// (the number is NaN and `unresolved` names the open question); the damage rollers refuse and hand the GM the question. Weapons whose status does not
// depend on size (flagged light, light at every size, not light at any size), forgone doubling and Strength penalties resolve normally.
const DAMAGE_SIZE_LADDER = ['fine', 'diminutive', 'tiny', 'small', 'medium', 'large', 'huge', 'gargantuan', 'colossal'];
function lightStatusDependsOnSize(test) {
  let sawLight = false, sawHeavy = false;
  for (const size of DAMAGE_SIZE_LADDER) { if (test(size)) sawLight = true; else sawHeavy = true; if (sawLight && sawHeavy) return true; }
  return false;
}
function unresolvedTwoHandedStrength(weapon, str) {
  return {
    value: null,
    unresolved: {
      reason: 'twoHandedStrengthNeedsWielderSize',
      weaponName: weapon?.name ?? 'this weapon',
      gmDecides: [`Whether ${weapon?.name ?? 'this weapon'} counts as a light weapon for a wielder with no recorded size: Strength +${str} stays single if it is light, doubles to +${str * 2} if it is not`],
      singleStrength: str,
      doubledStrength: str * 2
    }
  };
}

/** The damage ability term and, when it cannot be settled, why. getDamageAbilityContribution() is this value (NaN when unresolved). */
export function getDamageAbilityResolution(actor, weapon, context = {}) {
  return resolveDamageAbility(actor, weapon, context);
}

/** The number form. An unsettled term never becomes a number: it throws SIZE_UNRESOLVED (`error.unresolved` carries the GM's question). */
export function getDamageAbilityContribution(actor, weapon, context = {}) {
  const r = resolveDamageAbility(actor, weapon, context);
  if (r.unresolved) throw sizeUnresolvedError(r.unresolved);
  return r.value;
}

export function sizeUnresolvedError(unresolved) {
  const err = new Error(`Size Unresolved: ${unresolved?.gmDecides?.join(' ') ?? 'a size-dependent value cannot be settled'}`);
  err.code = 'SIZE_UNRESOLVED';
  err.unresolved = unresolved ?? null;
  return err;
}
export function isSizeUnresolvedError(err) { return err?.code === 'SIZE_UNRESOLVED'; }

function resolveDamageAbility(actor, weapon, context = {}) {
  const r = damageAbilityBody(actor, weapon, context);
  return typeof r === 'number' ? { value: r, unresolved: null } : r;
}

// returns a number, or the unresolved result of unresolvedTwoHandedStrength()
function damageAbilityBody(actor, weapon, context = {}) {
  // Same vehicle-domain fix as getHalfLevelDamageBonus() above: a gunner's
  // own STR/DEX ability modifier does not apply to vehicle weapon damage.
  if (isVehicleWeapon(weapon)) return 0;
  const system = weapon?.system ?? {};
  const explicit = String(system.damageBonus ?? system.damageAbility ?? system.combat?.damage?.ability ?? '').toLowerCase();

  if (explicit === 'none' || explicit === '0' || explicit === 'false') return 0;

  if (actorHasTalentNamed(actor, 'Ataru') && isLightsaberWeapon(weapon)) return SchemaAdapters.getAbilityMod(actor, 'dex');

  // Phase 5D-I-B: Core Rulebook, Damage: "When you hit with a melee weapon that you are wielding two-handed, you add double your Strength bonus to
  // the damage. This higher Strength modifier does not apply to two-handed melee attacks with light weapons." The hands are the WIELDER'S ACTUAL
  // choice carried by the attack (never inferred from weapon size); a profile that embodies "forgo doubling the Strength bonus" (Long-Handle
  // Lightsaber's 2d10 base) adds the ordinary single Strength bonus instead. Canonical melee forms only -- legacy weapons keep the rules below.
  // Phase 5D-I-D-B2: this runs BEFORE the explicit-ability shortcuts for the plain Strength case. Production melee weapons carry
  // combat.damage.ability = 'str', which returned the single Strength modifier first, so the two-handed doubling above never executed for them.
  if (explicit === '' || explicit === 'str') {
    const hands = Number(context?.wieldedHands ?? context?.attackShape?.wieldedHands);
    const form = context?.weaponForm ?? null;
    if (hands === 2 && form) {
      let sh;
      try { sh = shapeOfWeapon(weapon, attackSelectionOf(form)); } catch { sh = null; }
      if (sh?.source === 'canonical' && sh.branch === 'melee') {
        const str = SchemaAdapters.getAbilityMod(actor, 'str');
        const forgo = context?.forgoDoubleStrength === true || context?.attackShape?.forgoDoubleStrength === true;
        // the size class the attack was resolved with (carried in the workflow) wins over re-reading the live Item
        const carriedClass = context?.weaponSizeClass ?? context?.attackShape?.weaponSizeClass ?? null;
        const light = carriedClass && typeof carriedClass.classification === 'string'
          ? carriedClass.classification === 'light'
          : descriptorMatchesAny(sh.descriptor, ['light'], { wielderSize: actor?.system?.size ?? null /* AMEND-31 */, sizeState: ownedSizeStateOf(weapon, context) });
        // AMEND-40: no recorded wielder size and a light status that changes with size: the doubling question is the GM's, not an assumed answer
        if (!forgo && str > 0 && !(carriedClass && typeof carriedClass.classification === 'string') && resolveActorSizeOrNull(actor) === null) {
          const sizeState = ownedSizeStateOf(weapon, context);
          if (lightStatusDependsOnSize((size) => descriptorMatchesAny(sh.descriptor, ['light'], { wielderSize: size, sizeState }))) return unresolvedTwoHandedStrength(weapon, str);
        }
        return !forgo && !light && str > 0 ? str * 2 : str;
      }
    }
  }
  if (explicit.includes('str2')) return SchemaAdapters.getAbilityMod(actor, 'str') * 2;
  if (explicit.includes('dex2')) return SchemaAdapters.getAbilityMod(actor, 'dex') * 2;
  if (explicit.includes('str')) return SchemaAdapters.getAbilityMod(actor, 'str');
  if (explicit.includes('dex')) return SchemaAdapters.getAbilityMod(actor, 'dex');

  // Phase 5D-I-A: a ranged weapon whose canonical operation says the Strength modifier applies to its damage (bow, sling) adds it ONCE.
  // CONSUMER_DEFECT fixed: every other ranged weapon contributes no ability modifier, and these two silently lost the published Strength damage.
  // Weapon three-gate follow-up: for a canonical weapon, melee vs ranged vs thrown is the SELECTED attack profile's own branch / descriptor (the form
  // carried by the attack), never the Item-level weaponCategory / meleeOrRanged projection, which can be missing or schema-defaulted ("melee").
  let selected = null;
  try { selected = shapeOfWeapon(weapon, context?.weaponForm ? attackSelectionOf(context.weaponForm) : {}); } catch { selected = null; }
  const canonicalSelected = selected?.source === 'canonical';
  if (canonicalSelected && selected.strengthAppliesToDamage === true) return SchemaAdapters.getAbilityMod(actor, 'str');
  const rangedForm = canonicalSelected ? selected.branch === 'ranged' : isRangedWeapon(weapon);
  const thrownForm = canonicalSelected ? descriptorMatchesAny(selected.descriptor, ['thrown', 'grenade'], { wielderSize: 'medium' }) : isThrownMeleeWeapon(weapon);
  if (rangedForm && !thrownForm) return 0;
  const strMod = SchemaAdapters.getAbilityMod(actor, 'str');
  // Legacy / custom fallback only (a canonical weapon with a known grip is handled above from the wielder's actual hands). Core Rulebook, Damage:
  // a melee weapon wielded two-handed adds DOUBLE the Strength BONUS (positive only), except with a light weapon. This used to be floor(STR x 1.5).
  if (system.twoHanded === true) {
    const wielder = resolveActorSizeOrNull(actor);
    if (strMod > 0 && wielder === null && isMeleeWeapon(weapon) && lightStatusDependsOnSize((size) => canonicalKind(weapon, ['light'], { wielderSize: size }) === true)) return unresolvedTwoHandedStrength(weapon, strMod);
    return strMod > 0 && !isLightMeleeWeapon(weapon, wielder) ? strMod * 2 : strMod;
  }
  return strMod;
}
