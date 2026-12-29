/**
 * DamageMitigationManager — Damage Mitigation Orchestrator
 *
 * CENTRAL AUTHORITY for all damage mitigation logic.
 *
 * Responsibility:
 * - Orchestrate mitigation in locked order (SR → DR → Temp HP → HP)
 * - Coordinate all resolvers (pure, stateless)
 * - Return structured result for ActorEngine
 * - Enforce V2 architecture compliance
 *
 * Contract:
 * - Pure calculation: No mutations
 * - Locked order: Non-negotiable
 * - Resolver integration: All damage rules go through resolvers
 * - ActorEngine delegation: Caller applies mutations
 *
 * Locked Damage Order (NON-NEGOTIABLE):
 * 1. Roll damage (caller responsibility)
 * 2. Apply SR (ShieldMitigationResolver)
 * 3. Apply DR (DamageReductionResolver)
 * 4. Apply Temp HP (TempHPResolver)
 * 5. Apply real HP damage (caller responsibility)
 * 6. Apply threshold/condition logic (caller responsibility)
 * 7. Commit mutation via ActorEngine (caller responsibility)
 *
 * Integration:
 * - Called AFTER RollCore, BEFORE ActorEngine
 * - Returns result; caller handles mutations
 * - Used by: DamageEngine, CombatEngine, Talent effects
 */

import { ShieldMitigationResolver, isShieldbuster } from "/systems/foundryvtt-swse/scripts/engine/combat/resolvers/shield-mitigation-resolver.js";
import { DamageReductionResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/resolvers/damage-reduction-resolver.js";
import { TempHPResolver } from "/systems/foundryvtt-swse/scripts/engine/combat/resolvers/temp-hp-resolver.js";
import { resolveComponentMitigation, buildAdjudicationOutcome, classifyPersonalShieldDamage } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-component-mitigation.js";
import { DamageTypeRules } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-type-rules.js";

export class DamageMitigationManager {
  /**
   * Resolve all damage mitigation in strict order.
   *
   * @param {Object} params
   * @param {number} params.damage - Rolled damage amount
   * @param {Actor} params.actor - Target actor (read-only)
   * @param {string} [params.damageType] - Damage type (energy, kinetic, etc.)
   * @param {Item} [params.weapon] - Attacking weapon (for bypass checks)
   * @returns {{
   *   originalDamage: number,
   *   afterShield: number,
   *   afterDR: number,
   *   afterTempHP: number,
   *   hpDamage: number,
   *
   *   shield: { applied, degraded, remaining, source },
   *   damageReduction: { applied, source, bypassed },
   *   tempHP: { absorbed, remaining },
   *
   *   breakdown: Array<{stage, input, output, mitigation, details}>
   * }}
   */
  static resolve({
    damage,
    actor,
    damageType = 'normal',
    weapon = null,
    sourceActor = null,
    attacker = null,
    options = {}
  }) {
    if (!actor || typeof damage !== 'number' || damage < 0) {
      throw new Error('DamageMitigationManager: invalid damage params');
    }

    const context = {
      ...(options && typeof options === 'object' ? options : {}),
      weapon,
      damageType,
      damageTypes: options?.damageTypes ?? options?.damagePacket?.damageTypes ?? [damageType],
      sourceActor: sourceActor ?? attacker ?? options?.sourceActor ?? options?.attacker ?? null,
      attacker: attacker ?? sourceActor ?? options?.attacker ?? options?.sourceActor ?? null
    };

    const componentResult = resolveComponentMitigation({
      damage,
      actor,
      damageType,
      weapon,
      sourceActor,
      attacker,
      options: context
    });
    if (componentResult) return componentResult;

    const breakdown = [];
    let currentDamage = damage;

    // ========================================================================
    // STAGE 1: SHIELD RATING
    // ========================================================================

    if (actor?.system?.derived?.shield?.kind === 'personal-item') context.personalShieldSplit = classifyPersonalShieldDamage(currentDamage, context);
    const shieldResult = ShieldMitigationResolver.resolve({
      damage: currentDamage,
      actor,
      context
    });

    // FC-083: unresolved mitigation (several SR sources, non-separable mixed damage, unresolved shield operation) stops application.
    if (shieldResult.adjudication?.required) return buildAdjudicationOutcome({ damage, actor, shieldResult });

    breakdown.push({
      stage: 'Shield Rating (SR)',
      input: currentDamage,
      output: shieldResult.damageAfter,
      mitigation: shieldResult.srApplied,
      details: {
        srCurrent: shieldResult.srRemaining + shieldResult.srDegraded,
        srRemaining: shieldResult.srRemaining,
        srDegraded: shieldResult.srDegraded,
        source: 'ShieldMitigationResolver'
      }
    });

    currentDamage = shieldResult.damageAfter;

    // ========================================================================
    // STAGE 1.5: DAMAGE-TYPE IMMUNITY (after SR, before DR) — D4A
    // ========================================================================
    // SR already resolved/depleted. If this (single-component) damage type matches
    // a damage-type immunity, the remaining damage is zeroed. Same
    // DamageTypeRules.matches semantics as DR exceptions; effect/condition
    // immunities are out of scope.
    const immunityTypes = (actor?.system?.derived?.damageImmunities?.types
      ?? DamageTypeRules.collectDamageTypeImmunities(actor).types) || [];
    let immunityApplied = 0;
    let immuneTo = null;
    if (immunityTypes.length && currentDamage > 0) {
      const canonical = options?.damageComponents?.[0] ?? options?.canonicalPacket?.components?.[0] ?? {};
      const declared = [canonical.type ?? damageType, ...(context.damageTypes || []), ...(canonical.damageTypes || [])].filter(Boolean);
      immuneTo = immunityTypes.find(type => DamageTypeRules.matches(declared, type)) || null;
      if (immuneTo) {
        immunityApplied = currentDamage;
        currentDamage = 0;
      }
    }

    breakdown.push({
      stage: 'Immunity',
      input: shieldResult.damageAfter,
      output: currentDamage,
      mitigation: immunityApplied,
      details: { immuneTo, types: immunityTypes, source: 'DamageTypeImmunity' }
    });

    // ========================================================================
    // STAGE 1.75: SHIELDBUSTER HULL HALVING (Starships of the Galaxy, Shieldbuster Torpedoes; owner interpretation V-P6C-13):
    // the torpedo meets Shield Rating at full strength; what is left for the hull is halved; Damage Reduction follows.
    // ========================================================================
    if (isShieldbuster(context) && currentDamage > 0) {
      const before = currentDamage;
      currentDamage = Math.floor(currentDamage / 2);
      breakdown.push({ stage: 'Shieldbuster hull halving', input: before, output: currentDamage, mitigation: before - currentDamage, details: { decision: 'V-P6C-13', source: 'shieldbuster' } });
    }

    // ========================================================================
    // STAGE 2: DAMAGE REDUCTION
    // ========================================================================

    const drResult = DamageReductionResolver.resolve({
      damage: currentDamage,
      actor,
      context
    });

    breakdown.push({
      stage: 'Damage Reduction (DR)',
      input: currentDamage,
      output: drResult.damageAfter,
      mitigation: drResult.drApplied,
      details: {
        drValue: drResult.drApplied > 0 ? drResult.drSource : 'None',
        bypassed: drResult.bypassed,
        source: 'DamageReductionResolver'
      }
    });

    currentDamage = drResult.damageAfter;

    // ========================================================================
    // STAGE 2.5: TYPED RESISTANCE (after DR, before Temp HP/HP) — D4
    // ========================================================================
    // Resistance is APPLIES-TO (opposite of a DR exception): it subtracts a flat
    // amount from damage that MATCHES the resisted type. Highest-only. Uses the same
    // DamageTypeRules.matches semantics as DR exceptions and immunity. Runs after SR
    // and DR so the visible order holds (SR absorbs/depletes first; only what gets
    // past SR/DR is reduced by resistance). An immune component is already 0 here, so
    // resistance never double-counts it.
    const resistances = actor?.system?.derived?.damageResistances
      ?? DamageTypeRules.collectDamageTypeResistances(actor);
    let resistanceApplied = 0;
    let resistanceSource = '';
    let resistedType = null;
    if (currentDamage > 0 && Array.isArray(resistances?.sources) && resistances.sources.length) {
      const canonical = options?.damageComponents?.[0] ?? options?.canonicalPacket?.components?.[0] ?? {};
      const declared = [canonical.type ?? damageType, ...(context.damageTypes || []), ...(canonical.damageTypes || [])].filter(Boolean);
      const match = DamageTypeRules.resistanceForComponentTypes(declared, resistances);
      if (match.amount > 0) {
        const after = Math.max(0, currentDamage - match.amount);
        resistanceApplied = currentDamage - after;
        resistanceSource = match.source;
        resistedType = match.type;
        currentDamage = after;
      }
    }
    const afterResistance = currentDamage;

    breakdown.push({
      stage: 'Typed Resistance',
      input: drResult.damageAfter,
      output: afterResistance,
      mitigation: resistanceApplied,
      details: { type: resistedType, source: resistanceSource || 'None', available: resistances?.byType ?? {} }
    });

    // ========================================================================
    // STAGE 3: TEMPORARY HP
    // ========================================================================

    const tempResult = TempHPResolver.resolve({
      damage: currentDamage,
      actor
    });

    breakdown.push({
      stage: 'Temporary HP',
      input: currentDamage,
      output: tempResult.damageAfter,
      mitigation: tempResult.tempAbsorbed,
      details: {
        tempBefore: tempResult.tempBefore,
        tempAfter: tempResult.tempAfter,
        source: 'TempHPResolver'
      }
    });

    currentDamage = tempResult.damageAfter;

    // ========================================================================
    // FINAL RESULT
    // ========================================================================

    const finalResult = {
      // Damage flow
      originalDamage: damage,
      afterShield: shieldResult.damageAfter,
      afterDR: drResult.damageAfter,
      afterResistance: afterResistance,
      afterTempHP: tempResult.damageAfter,
      hpDamage: currentDamage,

      // Component results
      shield: {
        applied: shieldResult.srApplied,
        degraded: shieldResult.srDegraded,
        remaining: shieldResult.srRemaining,
        source: ShieldMitigationResolver.getSRSource(actor) || 'None'
      },

      immunity: {
        applied: immunityApplied,
        types: immuneTo ? [immuneTo] : []
      },

      damageReduction: {
        applied: drResult.drApplied,
        source: drResult.drSource,
        bypassed: drResult.bypassed
      },

      resistance: {
        applied: resistanceApplied,
        source: resistanceSource,
        type: resistedType,
        types: resistedType ? [resistedType] : []
      },

      tempHP: {
        absorbed: tempResult.tempAbsorbed,
        before: tempResult.tempBefore,
        after: tempResult.tempAfter
      },

      // Audit trail
      breakdown: breakdown,

      // Uniform component breakdown (single-component path). This mirrors the
      // multi-component result shape so downstream/UI can always rely on a
      // components[] array. The single-total math above is unchanged — this only
      // annotates it. type/tags/source come from the canonical damage packet.
      components: [(() => {
        const canonical = options?.damageComponents?.[0] ?? options?.canonicalPacket?.components?.[0] ?? {};
        return {
          key: 'component-1',
          label: `${damageType} damage`,
          type: canonical.type ?? damageType,
          tags: Array.isArray(canonical.tags) ? canonical.tags : [],
          rawAmount: damage,
          input: damage,
          amount: currentDamage,
          afterShield: shieldResult.damageAfter,
          afterDR: drResult.damageAfter,
          afterResistance: afterResistance,
          afterTempHP: tempResult.damageAfter,
          remaining: currentDamage,
          immuneTo,
          resistedBy: resistedType,
          mitigation: {
            shieldApplied: shieldResult.srApplied,
            immunityApplied,
            drApplied: drResult.drApplied,
            drSource: drResult.drSource,
            resistanceApplied,
            resistanceSource,
            tempAbsorbed: tempResult.tempAbsorbed
          },
          source: canonical.source ?? null
        };
      })()],
      componentMitigation: false,

      // Convenience flags
      mitigated: damage > currentDamage,
      totalMitigation: damage - currentDamage,
      mitigationPercent: damage > 0 ? Math.round(((damage - currentDamage) / damage) * 100) : 0
    };

    return finalResult;
  }

  /**
   * Get a human-readable summary of mitigation.
   *
   * Example: "Damage 20 → 14 HP (6 mitigated by SR:3 + Temp:3)"
   *
   * @param {Object} result - Result from resolve()
   * @returns {string}
   */
  static getSummary(result) {
    if (!result) return 'No mitigation result';

    const parts = [];

    if (result.originalDamage !== result.afterShield) {
      parts.push(`SR:${result.shield.applied}`);
    }
    if (result.afterShield !== result.afterDR) {
      parts.push(`DR:${result.damageReduction.applied}`);
    }
    if (result.afterDR !== result.afterTempHP) {
      parts.push(`Temp:${result.tempHP.absorbed}`);
    }

    const mitigationSummary = parts.length > 0 ? ` (${parts.join('+')} mitigated)` : '';

    return `Damage ${result.originalDamage} → ${result.hpDamage} HP${mitigationSummary}`;
  }

  /**
   * Validate resolver execution (debug helper)
   *
   * @param {Object} result
   * @returns {Array<string>} Warnings/errors
   */
  static validate(result) {
    const issues = [];

    if (!result) {
      issues.push('Result is null');
      return issues;
    }

    // Verify damage flow is monotonic (never increases)
    if (result.afterShield > result.originalDamage) {
      issues.push('SR increased damage (invalid)');
    }
    if (result.afterDR > result.afterShield) {
      issues.push('DR increased damage after SR (invalid)');
    }
    if (result.afterTempHP > result.afterDR) {
      issues.push('Temp HP increased damage after DR (invalid)');
    }
    if (result.hpDamage > result.afterTempHP) {
      issues.push('Final HP damage increased after Temp HP (invalid)');
    }

    // Verify all values are non-negative
    const fields = ['originalDamage', 'afterShield', 'afterDR', 'afterTempHP', 'hpDamage'];
    for (const field of fields) {
      if (result[field] < 0) {
        issues.push(`${field} is negative (${result[field]})`);
      }
    }

    return issues;
  }
}
