/**
 * ShieldMitigationResolver — Pure SR (Shield Rating) Application
 *
 * Responsibility:
 * - Extract shield rating from actor (via derived layer)
 * - Apply SR to damage pool
 * - Handle SR degradation (if damage > SR, reduce SR by 5)
 * - Return structured result
 *
 * Contract:
 * - Pure: No side effects, no mutations
 * - Stateless: All data passed as parameters
 * - Returns: { damageBefore, damageAfter, srApplied, srDegraded, srRemaining }
 *
 * RAW Rules:
 * - SR reduces total damage
 * - If damage > SR, SR degrades by 5 (not below 0)
 * - SR never stacks (highest only)
 * - Lightsabers DO NOT ignore SR
 */

/** A shieldbuster attack travels as a rule flag of the attack's workflow context (set by the vehicle weapon authority, never by a name). */
export const isShieldbuster = (context) => (context?.workflowContext ?? context?.combatContext)?.ruleData?.shieldbuster === true;

export class ShieldMitigationResolver {
  /**
   * Apply shield rating mitigation.
   *
   * @param {number} damage - Incoming damage (before SR)
   * @param {Actor} actor - Target actor (read-only, for SR lookup)
   * @param {Object} context - Mitigation context { weapon, damageType, etc. }
   * @returns {{
   *   damageBefore: number,
   *   damageAfter: number,
   *   srApplied: number,
   *   srDegraded: number,
   *   srRemaining: number,
   *   mitigated: boolean
   * }}
   */
  static resolve({ damage, actor, context = {} }) {
    if (!actor || typeof damage !== 'number' || damage < 0) {
      return this._emptyResult(damage);
    }

    const derived = actor.system.derived || {};
    const shield = derived.shield || {};

    // FC-083 (SH-6/SH-7): several SR sources, or an unresolved interrupted shield operation, are an unresolved mitigation. Return no
    // mitigation AND an adjudication flag: callers must STOP automatic application (never read this as "no shield").
    if (shield.adjudication?.required) {
      return { ...this._emptyResult(damage), adjudication: { ...shield.adjudication }, blocked: true };
    }

    // Current SR from derived layer (highest source, already resolved)
    const srCurrent = shield.current ?? 0;

    if (srCurrent <= 0) {
      return this._emptyResult(damage);
    }

    // Personal shield item: only energy/sonic damage meets SR (SH-3); everything else bypasses it entirely.
    let shieldedDamage = damage;
    let bypassedDamage = 0;
    if (shield.kind === 'personal-item') {
      // The split is computed by the mitigation layer (damage-component-mitigation.js: classifyPersonalShieldDamage) so this resolver stays
      // pure and import-free. A personal shield without a split is unresolved: never silently treated as all-energy.
      const split = context.personalShieldSplit ?? { separable: false, reason: 'damage-classification-unavailable' };
      if (!split.separable) {
        return { ...this._emptyResult(damage), adjudication: { required: true, reason: split.reason, sources: [{ kind: 'personal-item', itemId: shield.itemId ?? null }] }, blocked: true };
      }
      shieldedDamage = split.qualifying;
      bypassedDamage = split.bypassed;
    }

    // ========================================
    // APPLY SR TO DAMAGE
    // ========================================

    const shieldedAfter = Math.max(0, shieldedDamage - srCurrent);
    const damageAfter = shieldedAfter + bypassedDamage;
    const damageAbsorbed = shieldedDamage - shieldedAfter;

    // ========================================
    // SR DEGRADATION
    // ========================================
    // Personal and general shields (SH-1): the comparison uses the qualifying damage BEFORE mitigation and requires it to EXCEED current SR.
    // Droid shield generator (SH-2): a separate exception, equal to or greater than SR. Shieldbuster loses 10.

    let srDegraded = 0;
    let srRemaining = srCurrent;
    const degrades = shield.kind === 'droid-generator' ? shieldedDamage >= srCurrent : shieldedDamage > srCurrent;

    if (shieldedDamage > 0 && degrades) {
      // RAW: degradation is 5 SR per hit; a shieldbuster torpedo costs 10 instead (Starships of the Galaxy, Shieldbuster Torpedoes)
      srDegraded = isShieldbuster(context) ? 10 : 5;
      srRemaining = Math.max(0, srCurrent - srDegraded);
    }

    return {
      damageBefore: damage,
      damageAfter: damageAfter,
      srApplied: damageAbsorbed,
      srDegraded: srDegraded,
      srRemaining: srRemaining,
      mitigated: damageAbsorbed > 0,
      shieldKind: shield.kind ?? null,
      qualifyingDamage: shieldedDamage,
      bypassedDamage
    };
  }

  /**
   * Empty result (no SR available)
   * @private
   */
  static _emptyResult(damage) {
    return {
      damageBefore: damage,
      damageAfter: damage,
      srApplied: 0,
      srDegraded: 0,
      srRemaining: 0,
      mitigated: false
    };
  }

  /**
   * Get actor's current SR (for informational use only)
   * Does not trigger degradation.
   *
   * @param {Actor} actor
   * @returns {number} Current SR (0 if none)
   */
  static getCurrentSR(actor) {
    if (!actor) return 0;
    const derived = actor.system.derived || {};
    const shield = derived.shield || {};
    return shield.current ?? 0;
  }

  /**
   * Get actor's max SR (from item definitions)
   *
   * @param {Actor} actor
   * @returns {number} Max SR (0 if none)
   */
  static getMaxSR(actor) {
    if (!actor) return 0;
    const derived = actor.system.derived || {};
    const shield = derived.shield || {};
    return shield.max ?? 0;
  }

  /**
   * Get SR source (label for UI)
   *
   * @param {Actor} actor
   * @returns {string} e.g., "Energy Shield (Rating 10)"
   */
  static getSRSource(actor) {
    if (!actor) return '';
    const derived = actor.system.derived || {};
    const shield = derived.shield || {};
    return shield.source ?? '';
  }
}
