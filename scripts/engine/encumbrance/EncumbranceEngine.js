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
    const size = actor.system.size || 'medium';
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

export default EncumbranceEngine;
