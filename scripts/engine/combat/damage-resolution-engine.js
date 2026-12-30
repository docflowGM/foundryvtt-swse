import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { ModifierEngine } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js";
import { ThresholdEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/threshold-engine.js";
import { DamageMitigationManager } from "/systems/foundryvtt-swse/scripts/engine/combat/damage-mitigation-manager.js";
import { ForcePointsService } from "/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js";
import { ConditionTrackRules } from "/systems/foundryvtt-swse/scripts/engine/combat/ConditionTrackRules.js";
import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function normalizeRuleType(value) {
  return String(value ?? '').trim().toUpperCase();
}

function normalizeDamageType(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function actorFeatRules(actor, key) {
  const rules = [];
  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (!['feat', 'talent'].includes(item?.type) || item?.system?.disabled === true) continue;
      for (const rule of asArray(item?.system?.abilityMeta?.resourceRules?.[key])) {
        rules.push({ ...rule, sourceName: item.name, sourceId: item.id });
      }
    }
  } catch (_err) {
    // Malformed actor/item data contributes no rule payloads.
  }
  return rules;
}

function firstRule(actor, key, type) {
  const wanted = normalizeRuleType(type);
  return actorFeatRules(actor, key).find(rule => normalizeRuleType(rule?.type) === wanted) ?? null;
}

function activeCombatId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : null;
}

function activeCombatRound() {
  return Number(game?.combat?.round ?? 0) || 0;
}

function isAttackContext(options = {}) {
  if (options?.isAttack === false || options?.attack === false) return false;
  return true;
}

function isAreaAttack(options = {}) {
  return options?.areaAttack === true
    || options?.isAreaAttack === true
    || options?.attackType === 'area'
    || options?.workflowContext?.areaAttack === true
    || options?.workflowContext?.isAreaAttack === true
    || options?.workflowContext?.attackType === 'area';
}

function isAimingAccuracyContext(options = {}) {
  const actionKey = String(options?.actionKey ?? options?.workflowContext?.actionKey ?? options?.combatOptions?.actionKey ?? '').toLowerCase();
  return options?.aimingAccuracy === true
    || options?.useAimingAccuracy === true
    || options?.combatOptions?.aimingAccuracy === true
    || actionKey === 'aiming-accuracy';
}

function readEncounterUse(actor, flagName) {
  const combatId = activeCombatId();
  const flag = actor?.getFlag?.('foundryvtt-swse', flagName);
  if (!combatId) return Number(flag?.count ?? 0) || 0;
  if (!flag || flag.combatId !== combatId) return 0;
  return Math.max(0, Number(flag.count ?? 0) || 0);
}

// Bookkeeping flags go through the governed flag API without recalculation (they never feed derived values). A document that cannot store flags
// (a bare/test actor) is skipped exactly as the previous optional-call writes were.
async function setActorFlag(actor, key, value) {
  if (typeof actor?.setFlag !== 'function') return;
  await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', key, value, { recalc: false });
}

async function unsetActorFlagIfSupported(actor, key) {
  if (typeof actor?.unsetFlag !== 'function') return;
  await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', key, { recalc: false });
}

async function writeEncounterUse(actor, flagName, count) {
  const combatId = activeCombatId();
  if (!combatId) return;
  await setActorFlag(actor, flagName, { combatId, count: Math.max(0, Number(count ?? 0) || 0) });
}

function stayUpAlreadyUsed(actor) {
  const combatId = activeCombatId();
  const flag = actor?.getFlag?.('foundryvtt-swse', 'stayUpUsedThisEncounter');
  return !!combatId && flag === combatId;
}

async function markStayUpUsed(actor) {
  const combatId = activeCombatId();
  if (combatId) await setActorFlag(actor, 'stayUpUsedThisEncounter', combatId);
}

async function markQuickComebackAvailable(actor, sourceInfo = {}) {
  const combatId = activeCombatId();
  if (!combatId) return;
  await setActorFlag(actor, 'quickComebackAvailable', {
    combatId,
    round: activeCombatRound(),
    source: sourceInfo.source ?? 'Quick Comeback',
    workflowId: sourceInfo.workflowId ?? null,
    message: 'Quick Comeback is available until the end of your next turn.'
  });
}

async function markRecoverBlockedByPinpoint(actor, sourceInfo = {}) {
  const combatId = activeCombatId();
  if (!combatId) return;
  await setActorFlag(actor, 'recoverBlockedByPinpointAccuracy', {
    combatId,
    round: activeCombatRound(),
    expiresAfterRound: activeCombatRound() + 1,
    source: sourceInfo.source ?? 'Pinpoint Accuracy',
    sourceActorId: sourceInfo.sourceActorId ?? null,
    workflowId: sourceInfo.workflowId ?? null,
    message: 'Pinpoint Accuracy prevents the Recover Action until the end of this actor\'s next turn.'
  });
}

function damageTypeExcluded(rule, damageType) {
  const current = normalizeDamageType(damageType);
  return asArray(rule?.excludesDamageTypes).map(normalizeDamageType).includes(current);
}

/**
 * DamageResolutionEngine - Unified damage orchestration
 */
export class DamageResolutionEngine {
  static async resolveDamage({ actor, damage, damageType = "normal", source = null, options = {} }) {
    if (!actor) {
      throw new Error('DamageResolutionEngine.resolveDamage: actor required');
    }

    await unsetActorFlagIfSupported(actor, 'alreadyRescuedThisResolution');

    if (typeof damage !== 'number' || damage < 0) {
      throw new Error(`DamageResolutionEngine.resolveDamage: invalid damage amount: ${damage}`);
    }

    const system = actor.system;
    const result = {
      hpBefore: system.hp?.value ?? 0,
      conditionBefore: system.conditionTrack?.current ?? 0,
      thresholdTotal: 0,
      hpAfter: 0,
      damageToHP: 0,
      thresholdExceeded: false,
      thresholdBreakdown: [],
      thresholdRuleResult: null,
      conditionDelta: 0,
      conditionAfter: 0,
      unconscious: false,
      dead: false,
      destroyed: false,
      forceRescueEligible: false
    };

    let remainingDamage = damage;

    let mitigationResult = {};
    try {
      mitigationResult = DamageMitigationManager.resolve({
        damage: remainingDamage,
        actor,
        damageType,
        weapon: options.weapon || null,
        sourceActor: source,
        options
      });

      const issues = DamageMitigationManager.validate(mitigationResult);
      if (issues.length > 0) {
        console.warn('DamageResolutionEngine: Mitigation validation issues:', issues);
      }
    } catch (err) {
      console.warn('DamageResolutionEngine: DamageMitigationManager failed:', err);
      mitigationResult = {
        originalDamage: remainingDamage,
        afterShield: remainingDamage,
        afterDR: remainingDamage,
        afterTempHP: remainingDamage,
        hpDamage: remainingDamage,
        shield: { applied: 0, degraded: 0, remaining: 0, source: 'Error' },
        damageReduction: { applied: 0, source: '', bypassed: false },
        tempHP: { absorbed: 0, before: 0, after: 0 },
        breakdown: []
      };
    }

    let hpDamageBeforeSpecial = Math.max(0, Number(mitigationResult.hpDamage) || 0);
    let voluntaryConditionShift = 0;

    const stayUpRule = firstRule(actor, 'conditionTrack', 'STAY_UP_HALF_DAMAGE_AND_CT');
    const useStayUp = options.stayUp === true || options.useStayUp === true;
    if (useStayUp && stayUpRule && isAttackContext(options) && hpDamageBeforeSpecial > 0) {
      const conditionCap = ConditionTrackRules.getConditionStepCap();
      if (result.conditionBefore < conditionCap && !stayUpAlreadyUsed(actor)) {
        const multiplier = Math.max(0, Number(stayUpRule.damageMultiplier ?? 0.5) || 0.5);
        hpDamageBeforeSpecial = Math.max(0, Math.floor(hpDamageBeforeSpecial * multiplier));
        voluntaryConditionShift += Math.max(1, Number(stayUpRule.conditionTrackCost ?? 1) || 1);
        await markStayUpUsed(actor);
        result.stayUp = {
          applied: true,
          damageMultiplier: multiplier,
          conditionShift: Math.max(1, Number(stayUpRule.conditionTrackCost ?? 1) || 1),
          source: stayUpRule.sourceName ?? stayUpRule.source ?? 'Stay Up'
        };
      } else {
        result.stayUp = {
          applied: false,
          reason: result.conditionBefore >= conditionCap ? 'Condition track is already at the maximum step' : 'Stay Up has already been used this encounter',
          source: stayUpRule.sourceName ?? stayUpRule.source ?? 'Stay Up'
        };
      }
    }

    const hpDamageMultiplierRaw = Number(options?.hpDamageMultiplier);
    const hpDamageMultiplier = Number.isFinite(hpDamageMultiplierRaw) && hpDamageMultiplierRaw >= 0
      ? hpDamageMultiplierRaw
      : 1;
    result.damageToHP = Math.max(0, Math.floor(hpDamageBeforeSpecial * hpDamageMultiplier));
    result.hpAfter = Math.max(0, result.hpBefore - result.damageToHP);

    // ION (Core pp. 159-160, 161). The damage TYPE stays 'ion' for every target, so type-specific protections, reporting and
    // effects keep seeing ion damage; the ion SPECIAL EFFECTS (the 2-step threshold move, the 5-step disable at 0 HP) apply only
    // where the packet rules say the target is reached by them (`ionEffectsApply !== false`). Project interpretation V-P6C-04
    // (PROJECT_INTERPRETATION, not a printed sequence): vulnerability -> shield rating -> damage reduction -> [full amount kept for
    // the threshold] -> hit-point halving -> threshold comparison on the kept amount.
    const ionEffects = damageType === 'ion' && options?.ionEffectsApply !== false;
    if (ionEffects && (Number(mitigationResult.shield?.applied) > 0 || Number(mitigationResult.damageReduction?.applied) > 0)) {
      (result.projectInterpretations ??= []).push('V-P6C-04:threshold-after-shield-and-damage-reduction');
    }

    result.mitigation = {
      originalDamage: mitigationResult.originalDamage,
      shield: mitigationResult.shield,
      damageReduction: mitigationResult.damageReduction,
      tempHP: mitigationResult.tempHP,
      hpDamageBeforeSpecial,
      hpDamageMultiplier,
      breakdown: mitigationResult.breakdown,
      components: Array.isArray(mitigationResult.components) ? mitigationResult.components : [],
      componentMitigation: mitigationResult.componentMitigation === true
    };

    if (result.damageToHP > 0 && source && isAimingAccuracyContext(options)) {
      const pinpointRule = firstRule(source, 'conditionTrack', 'PREVENT_TARGET_RECOVER_AFTER_AIMING_ACCURACY_DAMAGE');
      if (pinpointRule) {
        await markRecoverBlockedByPinpoint(actor, {
          source: pinpointRule.sourceName ?? pinpointRule.source ?? 'Pinpoint Accuracy',
          sourceActorId: source.id ?? source._id ?? null,
          workflowId: options.workflowId ?? options.workflowContext?.workflowId ?? null
        });
        result.pinpointAccuracy = {
          applied: true,
          targetRecoverBlocked: true,
          source: pinpointRule.sourceName ?? pinpointRule.source ?? 'Pinpoint Accuracy'
        };
      }
    }

    try {
      const thresholdAdjustment = Number(options?.thresholdAdjustment);
      const thresholdData = await ThresholdEngine.getDamageThreshold(actor, {
        damageType,
        source,
        thresholdAdjustment: Number.isFinite(thresholdAdjustment) ? thresholdAdjustment : 0
      });

      result.thresholdTotal = thresholdData.total;
      result.thresholdBreakdown = thresholdData.breakdown;

      const thresholdOverride = Number(options?.thresholdDamageOverride ?? options?.thresholdMeasuredDamage);
      // Ion on an ordinary organic (Core p. 159): the creature is "singed... but suffers no other ill effects", so no threshold
      // or condition-track effect is evaluated for that hit (only the halved hit-point loss applies).
      const thresholdSuppressed = options?.thresholdEffectsSuppressed === true;
      result.thresholdSuppressed = thresholdSuppressed;
      const thresholdDamage = thresholdSuppressed ? 0 : (Number.isFinite(thresholdOverride)
        ? Math.max(0, thresholdOverride)
        : (mitigationResult?.afterDR ?? mitigationResult?.hpDamage ?? damage));
      result.thresholdMeasuredDamage = thresholdDamage;
      result.thresholdRuleResult = ThresholdEngine.evaluateThreshold({
        target: actor,
        damage: thresholdDamage,
        isStun: damageType === 'stun',
        isIon: ionEffects,
        attacker: source,
        thresholdAdjustment: Number.isFinite(thresholdAdjustment) ? thresholdAdjustment : 0,
        eventThresholdBonus: thresholdData.eventThresholdBonus ?? 0
      });

      result.thresholdExceeded = result.thresholdRuleResult?.thresholdExceeded === true;

      if (damageType === 'stun' && result.thresholdExceeded && result.thresholdRuleResult?.addCTShift) {
        const currentShift = Math.max(0, Number(result.thresholdRuleResult.totalCTShift ?? 0));
        if (currentShift < 2) {
          result.thresholdRuleResult.addCTShift(2 - currentShift, false, 'stun-threshold');
        }
        result.thresholdRuleResult.stunThreshold = true;
        if (result.thresholdTotal > 0 && thresholdDamage >= result.thresholdTotal * 2) {
          result.thresholdRuleResult.stunKnockout = true;
        }
      }
    } catch (err) {
      console.warn('DamageResolutionEngine: threshold calculation failed', err);
    }

    result.conditionAfter = Math.min(ConditionTrackRules.getConditionStepCap(), result.conditionBefore + voluntaryConditionShift);
    result.conditionDelta = voluntaryConditionShift;
    result.conditionPersistent = false;

    if (result.thresholdExceeded && result.hpAfter > 0) {
      let thresholdShift = Math.max(0, Number(result.thresholdRuleResult?.totalCTShift ?? 1));

      const damageRules = MetaResourceFeatResolver.getDamageRules(actor);

      if (damageRules.preventFirstThresholdExceedance) {
        const combatId = activeCombatId();
        const firstExceededFlag = actor.getFlag?.('foundryvtt-swse', 'damageThresholdExceededThisEncounter');
        if (combatId && firstExceededFlag !== combatId) {
          thresholdShift = 0;
          await setActorFlag(actor, 'damageThresholdExceededThisEncounter', combatId);
          result.galacticAllianceMilitaryTraining = { applied: true, preventedConditionShift: true };
        }
      }

      if (damageRules.capIonDamageCtToOneStep && ionEffects) {
        thresholdShift = Math.min(1, thresholdShift);
        result.ionShielding = { applied: true, cappedConditionShift: thresholdShift };
      }

      const damageConversionRule = firstRule(actor, 'conditionTrack', 'DROID_DAMAGE_CONVERSION_THRESHOLD_REPLACEMENT');
      const useDamageConversion = options.damageConversion === true || options.useDamageConversion === true;
      const canUseDamageConversion = useDamageConversion
        && damageConversionRule
        && thresholdShift > 0
        && isAttackContext(options)
        && !(damageConversionRule.excludesAreaAttack === true && isAreaAttack(options))
        && !damageTypeExcluded(damageConversionRule, damageType);

      if (canUseDamageConversion) {
        const useCount = readEncounterUse(actor, 'damageConversionUsesThisEncounter');
        const base = Math.max(0, Number(damageConversionRule.additionalDamageBase ?? 10) || 10);
        const increment = Math.max(0, Number(damageConversionRule.additionalDamageIncrementPerEncounterUse ?? 5) || 5);
        const additionalDamage = base + (increment * useCount);
        result.damageToHP += additionalDamage;
        result.hpAfter = Math.max(0, result.hpAfter - additionalDamage);
        result.damageConversion = {
          applied: true,
          additionalDamage,
          preventedConditionShift: thresholdShift,
          encounterUse: useCount + 1,
          source: damageConversionRule.sourceName ?? damageConversionRule.source ?? 'Damage Conversion'
        };
        thresholdShift = 0;
        await writeEncounterUse(actor, 'damageConversionUsesThisEncounter', useCount + 1);
      } else if (useDamageConversion && damageConversionRule) {
        result.damageConversion = {
          applied: false,
          reason: thresholdShift <= 0 ? 'No condition-track shift to replace' : (isAreaAttack(options) ? 'Area attacks are excluded' : (damageTypeExcluded(damageConversionRule, damageType) ? `${damageType} damage is excluded` : 'Damage Conversion was not available')),
          source: damageConversionRule.sourceName ?? damageConversionRule.source ?? 'Damage Conversion'
        };
      }

      if (thresholdShift > 0) {
        const quickComebackRule = firstRule(actor, 'conditionTrack', 'QUICK_COMEBACK_SINGLE_SWIFT_RECOVERY');
        if (quickComebackRule && isAttackContext(options)) {
          await markQuickComebackAvailable(actor, {
            source: quickComebackRule.sourceName ?? quickComebackRule.source ?? 'Quick Comeback',
            workflowId: options.workflowId ?? options.workflowContext?.workflowId ?? null
          });
          result.quickComeback = { available: true, swiftActionCost: Number(quickComebackRule.swiftActionCost ?? 1) || 1 };
        }
      }

      result.conditionDelta += thresholdShift;
      result.conditionAfter = Math.min(ConditionTrackRules.getConditionStepCap(), result.conditionAfter + thresholdShift);
      result.conditionPersistent = (result.thresholdRuleResult?.ctShifts || []).some(shift => shift?.persistent === true);

      if (damageType === 'stun' && result.thresholdRuleResult?.stunKnockout === true) {
        result.stunKnockout = true;
        result.unconscious = true;
        result.dead = false;
        result.destroyed = false;
        result.forceRescueEligible = false;
        result.conditionAfter = ConditionTrackRules.getConditionStepCap();
        result.conditionDelta = Math.max(0, result.conditionAfter - result.conditionBefore);
      }
    }

    if (result.hpAfter <= 0) {
      result.unconscious = actor.type === 'character' || actor.type === 'npc' || actor.type === 'beast';
      result.disabled = actor.type === 'droid' || actor.type === 'object' || actor.type === 'device' || actor.type === 'vehicle';
      result.conditionDelta = Math.max(0, ConditionTrackRules.getConditionStepCap() - result.conditionBefore);
      result.conditionAfter = ConditionTrackRules.getConditionStepCap();

      if (damageType === 'stun') {
        result.stunKnockout = true;
        result.unconscious = true;
        result.disabled = false;
        result.dead = false;
        result.destroyed = false;
        result.forceRescueEligible = false;
        return result;
      }

      // Ion (Core pp. 159-160): ion damage that reduces a susceptible target to 0 hit points moves it 5 steps down the condition
      // track and DISABLES it (unconscious for a creature). It is one outcome: the 2-step threshold shift is not added on top.
      // PROJECT_INTERPRETATION (V-P6C-04, specific over general): the generic 0-HP rule destroys a droid/object/vehicle (kills a
      // creature) whose reducing damage also meets its threshold; the more specific ion rule says only "disabled", and for an
      // ion-only hit that outcome governs, so no destruction is added.
      if (ionEffects) {
        const cap = ConditionTrackRules.getConditionStepCap();
        const steps = Math.min(5, Math.max(0, cap - result.conditionBefore));
        result.conditionDelta = steps;
        result.conditionAfter = result.conditionBefore + steps;
        result.ionDisabled = true;
        if (result.thresholdExceeded) (result.projectInterpretations ??= []).push('V-P6C-04:zero-hit-points-specific-over-general');
        result.dead = false;
        result.destroyed = false;
        result.forceRescueEligible = false;
        return result;
      }

      if (result.thresholdExceeded) {
        const preventInstantDeath = result.thresholdRuleResult?.preventInstantDeath === true;
        result.conditionPersistent = result.conditionPersistent || (result.thresholdRuleResult?.ctShifts || []).some(shift => shift?.persistent === true);

        if (!preventInstantDeath) {
          if (actor.type === 'character' || actor.type === 'npc' || actor.type === 'droid') {
            result.forceRescueEligible = ForcePointsService.canRescue(actor, {
              damage: result.thresholdMeasuredDamage,
              hp: result.hpAfter,
              threshold: result.thresholdTotal
            });
          }

          if (actor.type === 'character' || actor.type === 'npc' || actor.type === 'beast') {
            result.dead = true;
          }

          if (actor.type === 'droid' || actor.type === 'object' || actor.type === 'device' || actor.type === 'vehicle') {
            result.destroyed = true;
          }
        }
      }
    }

    // P5C-RATCHET-AMEND-32 (Core Rulebook, Full-Round Actions, Coup de Grace; owner rulings 2026-12-29/30, register CDG-RD-001..007).
    // A DECLARED Coup de Grace that lands kills (a creature) or destroys (a droid) a defender that was already unconscious/disabled, or that the hit
    // reduces to 0 hit points, whether or not the damage threshold is met. Stun and ion damage never kill: their own stun/ion outcomes (above) resolve
    // instead. A vehicle, object or device is ineligible (the caller refuses it; the type guard here is defence in depth).
    //  - "unconscious" is read from state: the bottom condition-track step or 0 HP for a creature. A disabled DROID is NOT presumed helpless:
    //    it only counts when the caller carries an authenticated GM confirmation (`coupDeGrace.disabledConfirmedBy === 'gm'`).
    //  - The Force Point avoidance stays available ONLY under its printed condition (the attack reduces the target to 0 HP and its damage meets or
    //    exceeds the damage threshold). It is evaluated by the existing rescue path BEFORE death is final; an independent instant death of an
    //    already unconscious/disabled defender is not prevented by it. This never grants a Force Point and never bypasses normal expenditure.
    //  - An existing threshold-rule instant-death prevention (preventInstantDeath) is not overridden here (see register, CDG-RD-008 interplay).
    if (options?.coupDeGrace && damageType !== 'stun' && damageType !== 'ion') {
      const cdg = typeof options.coupDeGrace === 'object' ? options.coupDeGrace : {};
      const isCreature = actor.type === 'character' || actor.type === 'npc' || actor.type === 'beast';
      const isDroid = actor.type === 'droid';
      if (isCreature || isDroid) {
        const cap = ConditionTrackRules.getConditionStepCap();
        const atBottom = result.conditionBefore >= cap;
        const droidDisabledNow = actor.system?.droidState?.status === 'disabled' || actor.system?.droidState?.disabled === true;
        const gmConfirmed = cdg.disabledConfirmedBy === 'gm';
        const priorUnconscious = isCreature
          ? (atBottom || result.hpBefore <= 0)
          : ((atBottom || droidDisabledNow || result.hpBefore <= 0) && gmConfirmed);
        const reducedToZero = result.hpBefore > 0 && result.hpAfter <= 0;
        const prevented = result.thresholdExceeded && result.thresholdRuleResult?.preventInstantDeath === true;
        if ((priorUnconscious || reducedToZero) && !prevented) {
          result.coupDeGraceKill = true;
          result.coupDeGraceBasis = reducedToZero ? 'reduced-to-0-hp' : 'unconscious-or-disabled';
          result.dead = isCreature;
          result.destroyed = isDroid;
          result.conditionAfter = cap;
          result.conditionDelta = Math.max(0, cap - result.conditionBefore);
          // the printed Force Point avoidance condition only; never extended to an independent instant death
          result.forceRescueEligible = result.forceRescueEligible === true && reducedToZero && result.thresholdExceeded === true;
        }
      }
    }

    return result;
  }
}
