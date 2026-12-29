/**
 * Encumbrance Engine — Weight & Load Calculation
 *
 * SWSE Core Rulebook p. 140 / p. 159 (owner ruling SPD-RD-001, 2026-12-22). Effective Strength, kilograms:
 * - Normal: below the heavy-load threshold (Str / 2)^2.
 * - Heavy load: at or above the threshold (Str 12: 36 kg is heavy), up to the normal lift Str^2 x 0.5.
 *     -10 to Acrobatics, Climb, Endurance, Initiative, Jump, Stealth, Swim; movement three-quarters (rounded down, squares);
 *     running limited to 3x reduced speed; no flying. Dexterity bonus to Reflex is kept.
 * - Overloaded: above the normal lift, up to the strained lift Str^2. Moves at most 1 square per round as a full-round action and loses
 *     the Dexterity bonus to Reflex; the -10 skill penalty still applies (owner ruling SPD-RD-003).
 * - Beyond the strained lift: exceeds carrying capacity -- not a valid overloaded load; reported as such (exceedsCapacity).
 *
 * Movement itself is resolved once by resolveMovement() (armor + load restrictions do not stack); this engine reports the load state.
 * Skill penalties and Dexterity loss reach the sheet through ModifierEngine._getEncumbranceModifiers (typed modifiers).
 */

import { calculateCarryingCapacity } from "/systems/foundryvtt-swse/scripts/utils/math-utils.js";
import { SchemaAdapters } from "/systems/foundryvtt-swse/scripts/utils/schema-adapters.js";
import { isArmorItemEquipped, isEnergyShieldItem, resolveArmorData, actorHasArmorProficiencyForArmor } from "/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js";
import { normalizeDroidSizeOrNull } from "/systems/foundryvtt-swse/scripts/domain/droids/droid-size-rules.js";
import { alternateMovementModes } from "/systems/foundryvtt-swse/scripts/species/species-movement.js";

/** Skills a heavy load penalizes (-10), Core p. 140. */
export const HEAVY_LOAD_SKILLS = Object.freeze(['acrobatics', 'climb', 'endurance', 'initiative', 'jump', 'stealth', 'swim']);
export const HEAVY_LOAD_SKILL_PENALTY = -10;

export class EncumbranceEngine {
  /**
   * Calculate encumbrance state for an actor
   * @param {Actor} actor - Actor to calculate encumbrance for
   * @returns {Object} Encumbrance state with all calculated values
   */
  static calculateEncumbrance(actor) {
    if (!actor || !actor.system) {
      return this._defaultEncumbranceState();
    }

    const totalWeight = this._calculateTotalWeight(actor);
    const strength = Number(SchemaAdapters.getAbilityScore(actor, 'str')) || 10;
    // FC-028/FC-144: no size, no capacity. An unresolved size is never treated as Medium. Capacity, load category and the
    // heavy-load penalties are not computed; the state says so. (Per-operation semantics: DROID-SIZE-FAILCLOSED-SEMANTICS.)
    const size = normalizeDroidSizeOrNull(actor.system.size);
    if (!size) return this._sizeUnresolvedEncumbranceState(totalWeight, strength);
    const capacity = calculateCarryingCapacity(strength, size);
    const loadCategory = this._determineLoadCategory(totalWeight, capacity);
    const heavyOrWorse = loadCategory === 'heavy' || loadCategory === 'overloaded' || loadCategory === 'beyond';
    const overloaded = loadCategory === 'overloaded';
    const exceedsCapacity = loadCategory === 'beyond';

    return {
      state: loadCategory,
      label: this._getLoadLabel(loadCategory),
      totalWeight,
      strength,
      heavyThreshold: capacity.heavyThreshold,
      normalLift: capacity.normalLift,
      strainedLift: capacity.strainedLift,
      // legacy field names (no SWSE "medium load" band): light = heavy-load threshold, heavy = normal lift, overload = strained lift
      lightLoad: capacity.heavyThreshold,
      mediumLoad: capacity.heavyThreshold,
      heavyLoad: capacity.normalLift,
      overloadThreshold: capacity.normalLift,
      skillPenalty: heavyOrWorse ? HEAVY_LOAD_SKILL_PENALTY : 0,
      affectedSkills: heavyOrWorse ? [...HEAVY_LOAD_SKILLS] : [],
      // movement consequences (applied once, with armor, by resolveMovement)
      movementRestricted: heavyOrWorse,
      runMultiplier: heavyOrWorse ? 3 : 4,
      canFly: !heavyOrWorse,
      overloaded,
      exceedsCapacity,
      removeDexToReflex: overloaded, // an over-capacity load is reported (exceedsCapacity), not treated as a valid overloaded carry
      // retained for readers of the old shape; movement no longer uses a multiplier or feet
      speedMultiplier: 1.0,
      speedPenalty: 0,
      capacity
    };
  }

  /**
   * SINGLE AUTHORITY for carried weight. Canonical unit: kilograms (system.weight, the equipment schema's unit).
   * Consumers (sheet Gear tab, equipment ledger, derived encumbrance) must read this; none may re-sum item weights.
   * @param {Actor} actor
   * @returns {number} total carried weight in kg (rounded to 2 dp)
   */
  static calculateCarriedWeight(actor) {
    return this._calculateTotalWeight(actor);
  }

  /** Item types that are physical carried gear. Worn and carried-but-unworn armor both count (it is carried either way). */
  static CARRIED_ITEM_TYPES = Object.freeze(['weapon', 'lightsaber', 'armor', 'equipment', 'gear', 'weaponUpgrade', 'poison']);

  /** Unit weight (kg) of one item: canonical system.weight, else system.economics.weight (normalizer fallback); invalid/negative -> 0. */
  static itemUnitWeight(item) {
    return this.parseWeightKg(item?.system?.weight ?? item?.system?.economics?.weight) ?? 0;
  }

  /**
   * Strict full-value weight parser (kg). Accepts a finite non-negative number, or a string that is ENTIRELY a plain decimal
   * (optionally with well-formed thousands commas such as "1,200.5"). Anything else (unit suffixes like "2kg", mixed text, exponent/hex forms,
   * misplaced commas, booleans, objects, NaN/Infinity, negatives, blank) is not a recorded weight and returns null.
   * @returns {number|null}
   */
  static parseWeightKg(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : null;
    if (typeof raw !== 'string') return null;
    const t = raw.trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(t)) return null;
    const n = Number(t.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  /**
   * Is the item's weight an explicit, valid recorded value? An explicit 0 is a verified zero; absent, blank, malformed or negative is NOT
   * (it contributes 0 to the total but is reported by carriedWeightReport so it is never presented as a verified zero).
   */
  static itemWeightVerified(item) {
    return this.parseWeightKg(item?.system?.weight ?? item?.system?.economics?.weight) !== null;
  }

  /** Carried weight plus the carried items whose weight is not a verified recorded value. */
  static carriedWeightReport(actor) {
    const unverified = [];
    for (const item of (actor?.items ?? [])) {
      if (this.CARRIED_ITEM_TYPES.includes(item?.type) && this.itemQuantity(item) > 0 && !this.itemWeightVerified(item)) unverified.push({ id: item.id, name: item.name ?? '' });
    }
    return { total: this._calculateTotalWeight(actor), unverified, complete: unverified.length === 0 };
  }

  /** Quantity: absent/invalid -> 1 (schema default); an explicit 0 stays 0 (zero units carry zero weight). */
  static itemQuantity(item) {
    const raw = item?.system?.quantity;
    if (raw === undefined || raw === null || raw === '') return 1;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : 1;
  }

  /** Total carried weight of one item row (kg) = unit weight x quantity. */
  static itemCarriedWeight(item) {
    return this.itemUnitWeight(item) * this.itemQuantity(item);
  }

  /**
   * Calculate total weight carried by actor (kg).
   * @private
   */
  static _calculateTotalWeight(actor) {
    let total = 0;
    for (const item of (actor?.items ?? [])) {
      if (!this.CARRIED_ITEM_TYPES.includes(item?.type)) continue;
      total += this.itemCarriedWeight(item);
    }
    return Math.round(total * 100) / 100;
  }

  /**
   * Determine load category based on total weight vs capacity
   * @private
   */
  static _determineLoadCategory(totalWeight, capacity) {
    if (totalWeight < capacity.heavyThreshold) return 'light';
    if (totalWeight <= capacity.normalLift) return 'heavy';
    if (totalWeight <= capacity.strainedLift) return 'overloaded';
    return 'beyond';
  }

  /**
   * Get human-readable label for load category
   * @private
   */
  static _getLoadLabel(loadCategory) {
    const labels = {
      'light': 'Normal Load',
      'heavy': 'Heavy Load',
      'overloaded': 'Overloaded',
      'beyond': 'Over Lift Limit'
    };
    return labels[loadCategory] || 'Unknown';
  }

  /**
   * Default encumbrance state (used when actor data unavailable)
   * @private
   */
  static _sizeUnresolvedEncumbranceState(totalWeight = 0, strength = 10) {
    return {
      ...this._defaultEncumbranceState(),
      label: 'Size Unresolved',
      sizeUnresolved: true,
      totalWeight,
      strength,
      heavyThreshold: null, normalLift: null, strainedLift: null,
      lightLoad: null, mediumLoad: null, heavyLoad: null, overloadThreshold: null,
      capacity: null
    };
  }

  static _defaultEncumbranceState() {
    return {
      state: 'light', label: 'Normal Load', totalWeight: 0, strength: 10,
      heavyThreshold: 25, normalLift: 50, strainedLift: 100,
      lightLoad: 25, mediumLoad: 25, heavyLoad: 50, overloadThreshold: 50,
      skillPenalty: 0, affectedSkills: [], movementRestricted: false, runMultiplier: 4, canFly: true, overloaded: false, exceedsCapacity: false,
      removeDexToReflex: false, speedMultiplier: 1.0, speedPenalty: 0,
      capacity: { heavyThreshold: 25, normalLift: 50, strainedLift: 100, light: 25, medium: 25, heavy: 50 }
    };
  }
}

// ============================================================================
// Movement resolution (lives with the load state it depends on; reached from DerivedCalculator through ModifierEngine)
// ============================================================================
/**
 * Movement resolution: the ONE place armor and carried load restrict movement (owner ruling SPD-RD-001, 2026-12-22;
 * Core Rulebook pp. 131-132, 140, 159). Pure: reads actor items and the encumbrance state, returns the resolved movement with provenance.
 *
 * - Medium / heavy body armor: movement three-quarters, rounded down (6->4, 4->3, 8->6). Heavy armor limits running to 3x. Juggernaut
 *   (while proficient with the armor) negates any armor's restriction, light armor with a printed reduction included. A published item-specific rule takes precedence:
 *     * authored speedPenalty above the standard 2 = the standard restriction plus the printed "additional" squares (pressure suits);
 *     * light armor with an authored speedPenalty = that flat reduction (printed on the item, e.g. magnetic boots);
 *     * SPEED_RESTRICTION_EXEMPT_ARMOR: items whose printed text says they do not hamper Speed.
 *   A stored penalty of 2 on medium/heavy armor only encodes the standard 6->4 and is not applied flat.
 * - Heavy load: three-quarters, rounded down; running 3x; no flying. Does not stack with the armor restriction (applied once);
 *   a more restrictive certified item result wins. Juggernaut never removes a load restriction.
 * - Overloaded: a separate mode (at most 1 square per round as a full-round action, no move action, no Run), not "Speed 1".
 *   Over the strained lift limit: identified as exceeding carrying capacity, not offered as an overloaded carry.
 * - The same reductions apply to the species' other printed movement modes; a heavy load prohibits flying, including a hover/glide
 *   entry that is a fly speed's flight type (SPD-RD-004); overloaded / over-capacity block ordinary movement in every mode.
 * - Zero floor; no invented minimum.
 */

/** Canonical armor ids whose own published text says they do not reduce Speed (evidence cited per entry). */
export const SPEED_RESTRICTION_EXEMPT_ARMOR = Object.freeze({
  'armor-cortosis-gauntlet': 'Printed: "The Cortosis Gauntlet does not hamper its wearer\'s Speed."',
});

const threeQuarters = (speed) => Math.max(0, Math.floor((Number(speed) || 0) * 3 / 4));

function canonicalArmorId(item) {
  const key = String(item?.flags?.['foundryvtt-swse']?.legacyId ?? '');
  if (/^armor-/.test(key)) return key;
  for (const v of [item?.flags?.core?.sourceId, item?._stats?.compendiumSource, item?.sourceId]) {
    const m = /\.([^.]+)$/.exec(String(v ?? ''));
    if (m && /^armor-/.test(m[1])) return m[1];
  }
  return /^armor-/.test(String(item?.system?.slug ?? '')) ? item.system.slug : null;
}

function hasJuggernaut(actor) {
  return Array.from(actor?.items ?? []).some((i) => i?.type === 'talent' && String(i?.name ?? '').trim().toLowerCase() === 'juggernaut');
}

/**
 * Armor restriction as a function of one speed value (null = no armor restriction), plus its provenance label.
 * Juggernaut (proficient) negates ANY armor's movement restriction (owner ruling, 2026-12-22), never a carried load.
 */
function armorRestriction(actor) {
  const armor = Array.from(actor?.items ?? []).find((i) => i?.type === 'armor' && isArmorItemEquipped(i) && !isEnergyShieldItem(i)) || null;
  if (!armor) return null;
  const data = resolveArmorData(armor);
  const type = String(data.armorType || 'light').toLowerCase();
  const authored = Number(data.speedPenalty) || 0;
  const id = canonicalArmorId(armor);
  const restricts = (type === 'medium' || type === 'heavy') || authored > 0;
  if (id && SPEED_RESTRICTION_EXEMPT_ARMOR[id]) return { armor, apply: null, runLimit: false, info: { label: `${armor.name} (no Speed restriction)`, note: SPEED_RESTRICTION_EXEMPT_ARMOR[id] } };
  if (!restricts) return null;
  if (actorHasArmorProficiencyForArmor(actor, armor) && hasJuggernaut(actor)) {
    return { armor, apply: null, runLimit: false, info: { label: `${armor.name} (negated by Juggernaut)`, note: 'Juggernaut: no armor movement or running restriction while proficient' } };
  }
  if (type === 'medium' || type === 'heavy') {
    const additional = authored > 2 ? authored - 2 : 0; // printed "additional N squares" beyond the standard restriction
    return { armor, apply: (v) => Math.max(0, threeQuarters(v) - additional), runLimit: type === 'heavy',
      label: `${armor.name} (${type} armor${additional ? `, ${additional} additional` : ''})`, note: 'three-quarters speed, rounded down' };
  }
  return { armor, apply: (v) => Math.max(0, (Number(v) || 0) - authored), runLimit: false, label: `${armor.name} (printed Speed reduction)`, note: `-${authored} squares (item rule)` };
}

/**
 * Is this printed mode a fly speed for the heavy-load flying prohibition? (owner ruling SPD-RD-004, 2026-12-22)
 * - `fly` always is.
 * - A species `hover` / `glide` entry recorded ALONGSIDE a fly speed is that fly speed's flight type ("Fly 6 squares (hover)":
 *   the species records keep both fields for provenance), so it is blocked with the fly speed and cannot bypass the prohibition.
 * - A `hover` / `glide` entry with no fly speed is independent locomotion (e.g. repulsorlift hovering): reduced, not blocked.
 * Jump-based gliding (e.g. the Strill) is a Jump-check ability, not a movement mode, and is not touched here; the heavy-load -10
 * Jump penalty applies to it through the skill modifiers.
 */
function isFlightMode(mode, printedModes) {
  if (mode === 'fly') return true;
  const fly = printedModes?.fly;
  return (mode === 'hover' || mode === 'glide') && typeof fly === 'number' && Number.isFinite(fly);
}

/**
 * @param {Actor} actor
 * @param {{ baseSpeed: number, encumbrance?: object, modes?: object }} options
 *   encumbrance defaults to EncumbranceEngine.calculateEncumbrance(actor); modes defaults to the species' printed alternate modes.
 * @returns movement contract: walk/total, restricted alternate modes, running, flight, the overloaded / over-capacity restriction,
 *   and provenance (contributions) for the walk speed.
 */
export function resolveMovement(actor, { baseSpeed, encumbrance = null, modes = null } = {}) {
  const base = Math.max(0, Number(baseSpeed) || 0);
  const enc = encumbrance || EncumbranceEngine.calculateEncumbrance(actor) || {};
  const armor = armorRestriction(actor);
  const loadRestricted = enc.movementRestricted === true;

  // The single restriction rule, applied to any speed value: the most restrictive of armor / load, applied once.
  const restrict = (v) => {
    const s = Math.max(0, Number(v) || 0);
    const results = [s];
    if (armor?.apply) results.push(armor.apply(s));
    if (loadRestricted) results.push(threeQuarters(s));
    return Math.max(0, Math.min(...results));
  };

  const contributions = [];
  const armorWalk = armor?.apply ? armor.apply(base) : null;
  const loadWalk = loadRestricted ? threeQuarters(base) : null;
  const total = restrict(base);
  if (armor && !armor.apply) contributions.push({ label: armor.info.label, value: 0, applied: false, note: armor.info.note });
  if (armorWalk !== null && loadWalk !== null) {
    const loadWins = loadWalk < armorWalk;
    contributions.push({ label: armor.label, value: armorWalk - base, applied: !loadWins, note: loadWins ? 'already represented by the heavy-load restriction (does not stack)' : armor.note });
    contributions.push({ label: enc.label || 'Heavy load', value: loadWalk - base, applied: loadWins, note: loadWins ? 'three-quarters speed, rounded down' : 'already represented by the armor restriction (does not stack)' });
  } else if (armorWalk !== null) {
    contributions.push({ label: armor.label, value: armorWalk - base, applied: true, note: armor.note });
  } else if (loadWalk !== null) {
    contributions.push({ label: enc.label || 'Heavy load', value: loadWalk - base, applied: true, note: 'three-quarters speed, rounded down' });
  }
  const applied = contributions.filter((c) => c.applied);
  if (applied.length === 1) applied[0].value = total - base;

  // Other movement modes: the same reductions apply unless an exception says otherwise (Core p. 140 / owner direction).
  const printedModes = modes ?? alternateMovementModes(actor?.system?.speciesMovement);
  const restrictedModes = {}; const blockedModes = {};
  // Which restriction reduced the modes (same rule for every mode): for displays without a walk speed.
  const modeContributions = [];
  if (armor && !armor.apply) modeContributions.push({ label: armor.info.label, applied: false, note: armor.info.note });
  if (armor?.apply) modeContributions.push({ label: armor.label, applied: true, note: armor.note });
  if (loadRestricted) modeContributions.push({ label: enc.label || 'Heavy load', applied: true, note: armor?.apply ? 'three-quarters speed, rounded down; applied once with the armor restriction (does not stack)' : 'three-quarters speed, rounded down' });

  const overloaded = enc.overloaded === true;
  const exceedsCapacity = enc.exceedsCapacity === true;
  for (const [mode, value] of Object.entries(printedModes || {})) {
    // Overloaded / over-capacity take precedence: no ordinary move in any mode (SPD-RD-004 rule 5).
    if (exceedsCapacity) { blockedModes[mode] = 'exceeds carrying capacity'; continue; }
    if (overloaded) { blockedModes[mode] = 'overloaded: 1 square per round (full-round action)'; continue; }
    if (loadRestricted && isFlightMode(mode, printedModes)) {
      blockedModes[mode] = mode === 'fly' ? 'heavy load: cannot fly' : `heavy load: cannot fly (this ${mode} is the fly speed's flight type)`;
      continue;
    }
    restrictedModes[mode] = restrict(value);
  }
  let restriction = null;
  if (exceedsCapacity) {
    restriction = { key: 'exceeds-capacity', label: 'Exceeds carrying capacity (more than the strained lift limit): cannot be carried', canMoveAction: false, canRun: false };
  } else if (overloaded) {
    restriction = { key: 'overloaded', maxSquaresPerRound: 1, action: 'full-round', label: 'Overloaded: 1 square per round (full-round action)', canMoveAction: false, canRun: false };
  }
  const canRun = !restriction;
  return {
    base,
    total,
    walk: total,
    modes: restrictedModes,
    modesBase: { ...(printedModes || {}) },
    blockedModes,
    canRun,
    runMultiplier: canRun ? ((armor?.runLimit || loadRestricted) ? 3 : 4) : 0,
    canFly: !loadRestricted && !restriction,
    overloaded,
    exceedsCapacity,
    mode: restriction,
    contributions,
    modeContributions,
  };
}

export default EncumbranceEngine;
