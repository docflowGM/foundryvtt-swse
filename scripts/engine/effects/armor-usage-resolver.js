/**
 * Armor / Energy Shield active-use effects — shared authority.
 *
 * Math Integrity Freeze, Batch 2A. Before this module existed, ordinary body
 * armor's Armor Check Penalty (ACP) was computed independently (and wrongly)
 * in ModifierEngine._getItemModifiers() and the dead armor-rule.js, while
 * Energy Shields were excluded from that computation entirely, from
 * resolveAttackBonus() (which never applied ANY armor/shield ACP), and from
 * DefenseCalculator's Reflex math (which only ever modeled body armor).
 *
 * SWSE RAW contract this module implements:
 *
 *   Ordinary body armor, when worn:
 *     proficient:     ACP on attacks/skills = 0
 *     not proficient: ACP = the armor's own listed value (category default
 *                     -2/-5/-10 for light/medium/heavy only when the item
 *                     itself carries no listed value)
 *
 *   Personal Energy Shield:
 *     inactive: no ACP, no Max Dex restriction, no Reflex penalty, no speed
 *               penalty, Dex retained normally, regardless of proficiency
 *     active, proficient:     listed ACP always applies; Max Dex restriction
 *                             applies; no Reflex penalty; positive Dex
 *                             retained subject to Max Dex; no speed penalty
 *     active, not proficient: listed ACP STILL applies (exactly once, same
 *                             value as the proficient case -- proficiency
 *                             never suppresses an active shield's ACP);
 *                             Max Dex restriction applies; Reflex -5;
 *                             positive Dex bonus to Reflex denied; no speed
 *                             penalty
 *
 * Body armor and an Energy Shield are separate layers, not alternatives: a
 * character may wear both. This resolver returns each contribution
 * separately so attack/skill/defense consumers combine them without
 * recreating either rule.
 *
 * Energy Shields never reduce speed (see the "Energy Shields never reduce
 * speed" regression coverage) -- this resolver never emits a shield speed
 * contribution regardless of what a shield item's own (possibly stale)
 * speedPenalty field says.
 */

import {
  isEnergyShieldItem,
  isArmorItemEquipped,
  resolveArmorData,
  actorHasArmorProficiencyForArmor,
  getArmorProficiencyPenalty
} from "/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js";

// The SWSE RAW-affected-skill list for armor/shield Armor Check Penalty.
// Do not invent another affected-skill list -- every ACP consumer in this
// codebase must use exactly this set.
// Source: Core Rulebook Table 4-2 (printed p.62), ACP column = Yes for
// Acrobatics, Climb, Endurance, Initiative, Jump, Ride, Stealth and Swim
// (verified in docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md 1A).
// Ride was missing until Skill Engine cutover Stage 6.
export const ACP_AFFECTED_SKILLS = Object.freeze([
  'acrobatics', 'climb', 'endurance', 'initiative', 'jump', 'ride', 'stealth', 'swim'
]);

function normalizePenalty(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return 0;
  return n > 0 ? -n : n;
}

function actorItems(actor) {
  return Array.from(actor?.items ?? []);
}

function resolveBodyArmorContribution(actor) {
  const item = actorItems(actor).find(i => i?.type === 'armor' && isArmorItemEquipped(i) && !isEnergyShieldItem(i));
  if (!item) return null;

  const data = resolveArmorData(item);
  const proficient = actorHasArmorProficiencyForArmor(actor, item);
  const listedPenalty = normalizePenalty(data.armorCheckPenalty);
  const categoryDefault = normalizePenalty(getArmorProficiencyPenalty(data.armorType));
  const acp = proficient ? 0 : (listedPenalty || categoryDefault);

  return {
    item,
    data,
    proficient,
    active: true,
    armorType: data.armorType,
    acp,
    // resolveArmorData() already normalizes maxDexBonus to either a finite
    // number or exactly `null` ("uncapped"). Number(null) is 0, not NaN --
    // wrapping it in Number() before Number.isFinite() silently turns
    // "uncapped" into "capped to +0". Read the already-normalized value
    // directly (Math Integrity Freeze Batch 2A correction).
    maxDexCap: Number.isFinite(data.maxDexBonus) ? data.maxDexBonus : null
  };
}

function resolveActiveShieldContribution(actor, item) {
  const data = resolveArmorData(item);
  if (!data.activated) return null;

  // FC-083 (SH-4, owner 2026-12-30): a shield whose class is UNRESOLVED (nonstandard rating, or a stated class contradicting its SR band) is
  // neither proficient nor nonproficient: the required class is not known, so no Reflex penalty and no Dex loss is fabricated, the item stays
  // active with its SR, and the unresolved classification is reported for GM reconciliation (damage mitigation stops via projectPersonalShield).
  const classUnestablished = data.classSource === 'unestablished' || data.classSource === 'conflict';
  const classConflict = data.classSource === 'conflict';
  const proficient = classUnestablished ? null : actorHasArmorProficiencyForArmor(actor, item);
  const shieldRequiredType = data.proficiencyRequired || (classUnestablished ? '' : 'light');
  const listedPenalty = normalizePenalty(data.armorCheckPenalty);
  const categoryDefault = normalizePenalty(getArmorProficiencyPenalty(shieldRequiredType));
  // The listed ACP applies once an Energy Shield is active, regardless of
  // proficiency -- proficiency changes only the Reflex consequences below.
  const acp = listedPenalty || categoryDefault;

  return {
    item,
    data,
    proficient,
    active: true,
    armorType: shieldRequiredType,
    acp,
    maxDexCap: Number.isFinite(data.maxDexBonus) ? data.maxDexBonus : null,
    reflexPenalty: proficient === false ? -5 : 0,
    denyPositiveDexToReflex: proficient === false,
    classAdjudicationRequired: classUnestablished,
    classConflict
  };
}

/**
 * Resolve every player-visible effect of worn body armor and active Energy
 * Shields for one actor, as a single provenance-carrying authority.
 *
 * @param {Actor} actor
 * @returns {{
 *   bodyArmor: object|null,
 *   activeEnergyShields: object[],
 *   attackCheckPenalty: number,
 *   skillCheckPenalty: number,
 *   maxDexCap: number|null,
 *   reflexPenalty: number,
 *   denyPositiveDexToReflex: boolean,
 *   parts: object[]
 * }}
 */
export function resolveArmorUsageEffects(actor) {
  const parts = [];

  const bodyArmor = resolveBodyArmorContribution(actor);
  if (bodyArmor && bodyArmor.acp !== 0) {
    parts.push({
      semanticKey: 'bodyArmor.acp',
      sourceId: bodyArmor.item.id,
      sourceName: bodyArmor.item.name || 'Armor',
      value: bodyArmor.acp,
      effect: 'attackAndSkillCheckPenalty',
      active: true,
      proficient: bodyArmor.proficient
    });
  }

  const shieldItems = actorItems(actor).filter(i => i?.type === 'armor' && isArmorItemEquipped(i) && isEnergyShieldItem(i));
  const activeEnergyShields = [];
  for (const shieldItem of shieldItems) {
    const contribution = resolveActiveShieldContribution(actor, shieldItem);
    if (!contribution) continue;
    activeEnergyShields.push(contribution);

    if (contribution.acp !== 0) {
      parts.push({
        semanticKey: 'shield.acp',
        sourceId: shieldItem.id,
        sourceName: `${shieldItem.name || 'Energy Shield'} (Armor Check Penalty)`,
        value: contribution.acp,
        effect: 'attackAndSkillCheckPenalty',
        active: true,
        proficient: contribution.proficient
      });
    }
    if (contribution.reflexPenalty !== 0) {
      parts.push({
        semanticKey: 'shield.reflexNonproficiency',
        sourceId: shieldItem.id,
        sourceName: `${shieldItem.name || 'Energy Shield'} (Nonproficiency)`,
        value: contribution.reflexPenalty,
        effect: 'reflexPenalty',
        active: true,
        proficient: contribution.proficient
      });
    }
  }

  const attackCheckPenalty = (bodyArmor?.acp || 0) + activeEnergyShields.reduce((sum, c) => sum + c.acp, 0);
  // Same authority, same value: the rule contract applies one ACP number to
  // both attack rolls and the affected skill list, not two independently
  // derived numbers.
  const skillCheckPenalty = attackCheckPenalty;

  const maxDexCandidates = [bodyArmor?.maxDexCap, ...activeEnergyShields.map(c => c.maxDexCap)]
    .filter(value => Number.isFinite(value));
  const maxDexCap = maxDexCandidates.length ? Math.min(...maxDexCandidates) : null;

  const unresolvedShieldClass = activeEnergyShields.filter(c => c.classAdjudicationRequired).map(c => ({
    itemId: c.item?.id ?? c.item?._id ?? null,
    name: c.item?.name || 'Energy Shield',
    reason: c.classConflict ? 'stated-class-conflicts-with-shield-rating' : 'nonstandard-shield-rating',
    shieldRating: c.data?.shieldRating ?? null,
    statedClass: c.data?.statedClass ?? ''
  }));
  const reflexPenalty = activeEnergyShields.reduce((sum, c) => sum + (c.reflexPenalty || 0), 0);
  const denyPositiveDexToReflex = activeEnergyShields.some(c => c.denyPositiveDexToReflex);

  return {
    bodyArmor,
    activeEnergyShields,
    attackCheckPenalty,
    skillCheckPenalty,
    maxDexCap,
    reflexPenalty,
    denyPositiveDexToReflex,
    unresolvedShieldClass,
    parts
  };
}


// ============================================================================================================================
// FC-083 (P5C-RATCHET-AMEND-28): personal energy shield projection. The shield ITEM owns max SR, class, charges, activation state and
// current SR; the actor has no editable personal-SR field. `system.derived.shield` is a READ-ONLY projection built here (pure: no writes,
// no engine imports) and written by DerivedCalculator. Lives in this module because this layer already reads shield items through
// armor-data-resolver (no new upward layer edge). Owner rulings: SH-5 (once per encounter, no timer), SH-6 (several SR sources are flagged
// for GM adjudication; never highest-only, never a sum, never a silent SR 0), SH-7 (an unresolved interrupted operation blocks projection).
// Not implemented (DEFERRED_RULES_REVIEW): stacking rules, recharge and charge restoration, equipment bonus, Shield Expert, Field Detection.
// ============================================================================================================================
export const SHIELD_FLAG_NS = 'foundryvtt-swse';
/** Item flag: { encounterKey, activatedAt }. Written in the same item update as the activation. */
export const SHIELD_ACTIVATION_FLAG = 'shieldActivation';
/** Actor flag: evidence of an in-flight HP + item-SR operation. Cleared only when both writes are confirmed or a GM reconciles it. */
export const SHIELD_OPERATION_FLAG = 'shieldOperation';
export const PERSONAL_SHIELD_KIND = 'personal-item';
export const NARRATIVE_ENCOUNTER_KEY = 'narrative';

/** Published SR classes (KOTOR Campaign Guide, Energy Shields): 5-10 light, 15-20 medium, 25+ heavy. Anything else is NOT established. */
export function publishedShieldClassForRating(rating) {
  const sr = Number(rating);
  if (!Number.isFinite(sr)) return '';
  if (sr === 5 || sr === 10) return 'light';
  if (sr === 15 || sr === 20) return 'medium';
  if (sr >= 25) return 'heavy';
  return '';
}

/** The encounter an activation belongs to: a started Foundry combat, otherwise the single open GM-defined narrative encounter. */
export function currentEncounterKey(gameRef = globalThis.game) {
  const combat = gameRef?.combat;
  return combat?.started && combat?.id ? `combat:${combat.id}` : NARRATIVE_ENCOUNTER_KEY;
}

/**
 * Is an activation marker's encounter still open? A combat encounter is open while that combat document exists. The narrative encounter
 * is open until a GM ends it (InventoryEngine.endEncounter); starting initiative inside it does not close it or grant another activation.
 */
export function isEncounterMarkerOpen(marker, gameRef = globalThis.game) {
  const key = marker?.encounterKey;
  if (!key) return false;
  if (key === NARRATIVE_ENCOUNTER_KEY) return true;
  if (key.startsWith('combat:')) {
    const id = key.slice('combat:'.length);
    const combats = gameRef?.combats;
    if (combats?.get) return !!combats.get(id);
    return gameRef?.combat?.id === id;
  }
  return true;
}

export function getShieldActivationMarker(item) {
  return item?.flags?.[SHIELD_FLAG_NS]?.[SHIELD_ACTIVATION_FLAG] ?? null;
}

/** Single "active" predicate: energy shield, worn, activated, and (when it carries an encounter marker) that encounter still open. */
export function isPersonalShieldActive(item, gameRef = globalThis.game) {
  if (!item || item.type !== 'armor' || !isEnergyShieldItem(item)) return false;
  if (!isArmorItemEquipped(item)) return false;
  if (!resolveArmorData(item).activated) return false;
  const marker = getShieldActivationMarker(item);
  return marker ? isEncounterMarkerOpen(marker, gameRef) : true;
}

export function getUnresolvedShieldOperation(actor) {
  const op = actor?.flags?.[SHIELD_FLAG_NS]?.[SHIELD_OPERATION_FLAG] ?? null;
  return op && op.state !== 'settled' ? op : null;
}

/** Stored (non item) SR on the actor: the droid shield generator resource, or legacy actor SR fields. */
export function hasActorLevelShieldSource(actor) {
  const shields = actor?.system?.shields || {};
  return (Number(shields.value ?? 0) || 0) > 0 || (Number(shields.max ?? shields.rating ?? 0) || 0) > 0
    || (Number(actor?.system?.shieldRating ?? 0) || 0) > 0 || (Number(actor?.system?.currentSR ?? 0) || 0) > 0;
}

const adjudicationShield = (reason, sources, extra = {}) => ({
  current: 0,
  max: 0,
  source: '',
  stored: false,
  adjudication: { required: true, reason, sources, ...extra }
});

/**
 * @returns {{ status: 'none'|'single'|'conflict', shield?: object }}
 *  - none: no active personal shield item and no unresolved operation: the caller's existing actor-level projection runs unchanged.
 *  - single: one worn, active, charged-or-not shield with SR > 0 and no other SR source: `shield` is the derived.shield projection.
 *  - conflict: several SR sources (stacking is unresolved, SHIELD-RQ-003) or an unresolved interrupted shield operation: `shield` carries
 *    `adjudication.required` and zero current SR. The mitigation layer must STOP automatic application for it (it never treats it as "no shield").
 */
export function projectPersonalShield(actor, gameRef = globalThis.game) {
  if (!actor || actor.type === 'vehicle') return { status: 'none' };
  const items = Array.from(actor.items ?? []);
  const active = items.filter((item) => isPersonalShieldActive(item, gameRef) && (resolveArmorData(item).shieldRating > 0));
  const actorLevel = hasActorLevelShieldSource(actor);
  const sources = [
    ...active.map((item) => ({ kind: PERSONAL_SHIELD_KIND, itemId: item.id ?? item._id, name: item.name, max: resolveArmorData(item).shieldRating })),
    ...(actorLevel ? [{ kind: 'actor-level', name: 'Actor shield resource' }] : [])
  ];

  const op = getUnresolvedShieldOperation(actor);
  if (op && (active.length || actorLevel)) return { status: 'conflict', shield: adjudicationShield('unresolved-shield-operation', sources, { operationId: op.id ?? null }) };

  if (!active.length) return { status: 'none' };
  // Owner 2026-12-30: an active shield whose class is unresolved keeps its state and SR, but its mitigation is not settled automatically
  // (the Reflex outcome depends on the required class too). The mitigation layer stops on adjudication.required, like any SR conflict.
  const unresolved = active.filter((item) => ['unestablished', 'conflict'].includes(resolveArmorData(item).classSource));
  if (unresolved.length) {
    return { status: 'conflict', shield: adjudicationShield('shield-class-unresolved', sources, { itemIds: unresolved.map((item) => item.id ?? item._id) }) };
  }
  if (sources.length > 1) return { status: 'conflict', shield: adjudicationShield('multiple-sr-sources', sources) };

  const item = active[0];
  const data = resolveArmorData(item);
  const max = data.shieldRating;
  const current = Math.max(0, Math.min(max, data.currentSR));
  return {
    status: 'single',
    shield: {
      current,
      max,
      source: item.name || 'Energy Shield',
      kind: PERSONAL_SHIELD_KIND,
      itemId: item.id ?? item._id ?? null,
      // The item (not actor system.shields) is the stored authority: this keeps the actor-level SR write-back from firing for it.
      stored: false,
      qualifying: ['energy', 'sonic']
    }
  };
}


export default { resolveArmorUsageEffects, ACP_AFFECTED_SKILLS, projectPersonalShield, isPersonalShieldActive };
