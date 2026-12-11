import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { EncounterUseTracker } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-use-tracker.js";
import { MetaResourceFeatResolver } from "/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js";
import { ActionEngine } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-engine-v2.js";
import { ActionEconomyPersistence } from "/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js";

function activeCombatId() {
  return game?.combat?.started && game.combat?.id ? game.combat.id : null;
}

function actorCurrentCondition(actor) {
  return Math.max(0, Number(actor?.system?.conditionTrack?.current ?? 0) || 0);
}

function isPersistentCondition(actor) {
  return actor?.system?.conditionTrack?.persistent === true;
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function normalizeRuleType(value) {
  return String(value ?? '').trim().toUpperCase();
}

function actorConditionTrackRules(actor) {
  const rules = [];
  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (!['feat', 'talent'].includes(item?.type) || item?.system?.disabled === true) continue;
      for (const rule of asArray(item?.system?.abilityMeta?.resourceRules?.conditionTrack)) {
        rules.push({ ...rule, sourceName: item.name, sourceId: item.id });
      }
    }
  } catch (_err) {
    // Malformed actor/items simply contribute no condition-track rules.
  }
  return rules;
}

function hasConditionTrackRule(actor, type) {
  const wanted = normalizeRuleType(type);
  return actorConditionTrackRules(actor).some(rule => normalizeRuleType(rule?.type) === wanted);
}

function readRecoverProgress(actor) {
  try {
    return foundry?.utils?.deepClone?.(actor?.getFlag?.('foundryvtt-swse', 'conditionRecoverProgress') ?? {}) ?? {};
  } catch (_err) {
    return {};
  }
}

async function clearRecoverProgress(actor) {
  try { await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'conditionRecoverProgress', { recalc: false }); }
  catch (_err) { /* flag cleanup must not block the recovery action */ }
}

function activeRecoverBlock(actor) {
  const combatId = activeCombatId();
  const flag = actor?.getFlag?.('foundryvtt-swse', 'recoverBlockedByPinpointAccuracy');
  if (!flag || typeof flag !== 'object') return null;
  if (flag.combatId && combatId && flag.combatId !== combatId) return null;
  const currentRound = Number(game?.combat?.round ?? 0);
  const expiresAfterRound = Number(flag.expiresAfterRound ?? flag.expiresRound ?? 0);
  if (expiresAfterRound && currentRound > expiresAfterRound) return null;
  return {
    source: flag.source ?? 'Pinpoint Accuracy',
    reason: 'recover-blocked',
    message: flag.message ?? 'Recover Action is blocked until the end of this actor\'s next turn.'
  };
}

async function consumeActionCost(actor, rawCost, metadata = {}) {
  const combatId = activeCombatId();
  if (!combatId) {
    return {
      allowed: true,
      consumed: { swift: 0, move: 0 },
      reason: 'NO_ACTIVE_COMBAT'
    };
  }

  const cost = { swift: Math.max(0, Number(rawCost?.swift ?? 0) || 0), move: Math.max(0, Number(rawCost?.move ?? 0) || 0), standard: Math.max(0, Number(rawCost?.standard ?? 0) || 0) };
  if (cost.swift <= 0 && cost.move <= 0 && cost.standard <= 0) {
    return {
      allowed: true,
      consumed: { swift: 0, move: 0 },
      reason: 'NO_ACTION_COST'
    };
  }

  const turnState = ActionEconomyPersistence.getTurnState(actor, combatId);
  const consumeResult = ActionEngine.consume(turnState, cost);
  if (!consumeResult.allowed) return consumeResult;

  await ActionEconomyPersistence.commitConsumption(actor, combatId, consumeResult, {
    actionType: cost.standard > 0 ? 'standard' : (cost.move > 0 ? 'move' : 'swift'),
    source: metadata.source ?? 'Condition Track Action',
    feat: metadata.feat ?? metadata.source ?? 'Condition Track Action',
    cost
  });
  return consumeResult;
}

function consumeSwiftActions(actor, swiftActionCost, metadata = {}) {
  return consumeActionCost(actor, { swift: swiftActionCost }, metadata);
}

/** Burst of Speed declaration (Scum and Villainy p.21): movementRules MOVE_UP_TO_DOUBLE_SPEED with a Condition Track cost. */
function burstOfSpeedRule(actor) {
  try {
    for (const item of Array.from(actor?.items ?? [])) {
      if (!['feat', 'talent'].includes(item?.type) || item?.system?.disabled === true) continue;
      for (const rule of asArray(item?.system?.abilityMeta?.movementRules)) {
        if (normalizeRuleType(rule?.type) === 'MOVE_UP_TO_DOUBLE_SPEED') return { ...rule, sourceName: item.name, sourceId: item.id };
      }
    }
  } catch (_err) {
    // Malformed actor/items contribute no movement rule.
  }
  return null;
}

/**
 * Once-per-encounter Standard Action talents that move every member of a declared group +1 step up the Condition Track
 * (certified text: Hold Steady "all members of your squad", Regroup "all vehicles in your squadron"). Squad / squadron membership has no
 * authority in the system, so the group is DECLARED by the player/GM (Hybrid Tabletop Adjudication Policy); the engine owns the action
 * cost, the once-per-encounter limit and the Condition Track step.
 */
const GROUP_CONDITION_RECOVERY = Object.freeze({
  'Hold Steady': Object.freeze({ steps: 1, groupLabel: 'squad members' }),
  Regroup: Object.freeze({ steps: 1, groupLabel: 'squadron vehicles' })
});

function actorHasTalentNamed(actor, name) {
  try { return Array.from(actor?.items ?? []).some(i => i?.type === 'talent' && i?.system?.disabled !== true && i?.name === name); }
  catch (_err) { return false; }
}

export class ConditionTrackFeatActions {
  /**
   * Recover Action: spend three Swift Actions to move +1 step up the
   * Condition Track. The three Swift Actions may be spent in one round or
   * across consecutive rounds. Persistent conditions and explicit temporary
   * Recover blocks, such as Pinpoint Accuracy, prevent this action.
   */
  static async recover(actor, options = {}) {
    if (!actor) {
      return { success: false, reason: 'No actor provided' };
    }

    const currentCondition = actorCurrentCondition(actor);
    if (currentCondition <= 0) {
      return { success: false, reason: 'Actor is already at the top of the condition track' };
    }

    if (isPersistentCondition(actor) && options.ignorePersistent !== true) {
      return { success: false, reason: 'persistent' };
    }

    const block = activeRecoverBlock(actor);
    if (block && options.ignoreRecoverBlock !== true) {
      return { success: false, ...block };
    }

    const combatId = activeCombatId();
    if (!combatId) {
      const result = await ActorEngine.applyConditionShift(actor, -1, options.source ?? 'Recover Action');
      await clearRecoverProgress(actor);
      return {
        success: true,
        complete: true,
        conditionBefore: currentCondition,
        conditionAfter: Math.max(0, currentCondition - 1),
        applied: result?.applied ?? -1,
        spent: 3,
        remaining: 0,
        inCombat: false,
        source: 'Recover Action'
      };
    }

    let actionResult = { allowed: true, consumed: { swift: 0 } };
    if (options.consumeActionCost !== false) {
      actionResult = await consumeSwiftActions(actor, 1, {
        source: 'Recover Action',
        feat: 'Recover Action'
      });
      if (!actionResult.allowed) {
        return {
          success: false,
          reason: 'Insufficient swift actions',
          violations: actionResult.violations ?? [],
          actionResult
        };
      }
    }

    const combat = game.combat;
    const round = Number(combat?.round ?? 0);
    const progress = readRecoverProgress(actor);
    const sameCombat = progress.combatId === combatId;
    const previousRound = Number(progress.round ?? -999);
    const sameRound = previousRound === round;
    const nextRound = previousRound === (round - 1);
    const spent = (sameCombat && (sameRound || nextRound)) ? Number(progress.spent ?? 0) + 1 : 1;

    if (spent >= 3) {
      const result = await ActorEngine.applyConditionShift(actor, -1, options.source ?? 'Recover Action');
      await clearRecoverProgress(actor);
      return {
        success: true,
        complete: true,
        conditionBefore: currentCondition,
        conditionAfter: Math.max(0, currentCondition - 1),
        applied: result?.applied ?? -1,
        spent,
        remaining: 0,
        inCombat: true,
        actionResult,
        source: 'Recover Action'
      };
    }

    await ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'conditionRecoverProgress', { combatId, round, spent }, { recalc: false });
    return {
      success: true,
      complete: false,
      conditionBefore: currentCondition,
      conditionAfter: currentCondition,
      spent,
      remaining: Math.max(0, 3 - spent),
      inCombat: true,
      actionResult,
      source: 'Recover Action'
    };
  }

  static canRecover(actor) {
    const currentCondition = actorCurrentCondition(actor);
    const persistent = isPersistentCondition(actor);
    const block = activeRecoverBlock(actor);
    return {
      allowed: !!actor && currentCondition > 0 && !persistent && !block,
      currentCondition,
      persistent,
      blocked: !!block,
      block,
      swiftActionCost: 1,
      totalSwiftActionsRequired: 3,
      reason: !actor ? 'no-actor' : (currentCondition <= 0 ? 'no-condition' : (persistent ? 'persistent' : (block?.reason ?? null)))
    };
  }

  /**
   * Shake It Off: spend two swift actions to move +1 step up the condition track.
   */
  static async shakeItOff(actor, options = {}) {
    if (!actor) {
      return { success: false, reason: 'No actor provided' };
    }

    const rules = MetaResourceFeatResolver.getConditionTrackRules(actor);
    if (!rules.swiftActionConditionRecovery) {
      return { success: false, reason: 'Actor does not have a Shake It Off-style condition recovery rule' };
    }

    const currentCondition = actorCurrentCondition(actor);
    if (currentCondition <= 0) {
      return { success: false, reason: 'Actor is already at the top of the condition track' };
    }

    const swiftActionCost = Math.max(0, Number(rules.swiftActionCost ?? 2) || 2);
    let actionResult = { allowed: true, consumed: { swift: 0 } };
    if (options.consumeActionCost !== false) {
      actionResult = await consumeSwiftActions(actor, swiftActionCost, {
        source: 'Shake It Off',
        feat: 'Shake It Off'
      });
      if (!actionResult.allowed) {
        return {
          success: false,
          reason: 'Insufficient swift actions',
          violations: actionResult.violations ?? [],
          actionResult
        };
      }
    }

    const result = await ActorEngine.applyConditionShift(actor, -1, 'Shake It Off');
    return {
      success: true,
      conditionBefore: currentCondition,
      conditionAfter: Math.max(0, currentCondition - 1),
      applied: result?.applied ?? -1,
      actionCost: options.consumeActionCost === false ? 0 : swiftActionCost,
      actionResult,
      source: 'Shake It Off'
    };
  }

  static canShakeItOff(actor) {
    const rules = MetaResourceFeatResolver.getConditionTrackRules(actor);
    return {
      allowed: !!rules.swiftActionConditionRecovery && actorCurrentCondition(actor) > 0,
      currentCondition: actorCurrentCondition(actor),
      swiftActionCost: Math.max(0, Number(rules.swiftActionCost ?? 2) || 2),
      hasRule: !!rules.swiftActionConditionRecovery
    };
  }

  /**
   * Quick Comeback: after a qualifying threshold attack moved the actor down the
   * Condition Track, spend one Swift Action to move +1 step. This is not the
   * Recover Action, so temporary Recover blocks do not apply.
   */
  static async quickComeback(actor, options = {}) {
    if (!actor) return { success: false, reason: 'No actor provided' };
    if (!hasConditionTrackRule(actor, 'QUICK_COMEBACK_SINGLE_SWIFT_RECOVERY')) {
      return { success: false, reason: 'Actor does not have Quick Comeback' };
    }
    const flag = actor.getFlag?.('foundryvtt-swse', 'quickComebackAvailable');
    const combatId = activeCombatId();
    if (!flag || (flag.combatId && combatId && flag.combatId !== combatId)) {
      return { success: false, reason: 'Quick Comeback is not currently available' };
    }
    const currentCondition = actorCurrentCondition(actor);
    if (currentCondition <= 0) return { success: false, reason: 'Actor is already at the top of the condition track' };

    let actionResult = { allowed: true, consumed: { swift: 0 } };
    if (options.consumeActionCost !== false) {
      actionResult = await consumeSwiftActions(actor, 1, {
        source: 'Quick Comeback',
        feat: 'Quick Comeback'
      });
      if (!actionResult.allowed) {
        return { success: false, reason: 'Insufficient swift actions', violations: actionResult.violations ?? [], actionResult };
      }
    }

    const result = await ActorEngine.applyConditionShift(actor, -1, 'Quick Comeback');
    await ActorEngine.unsetActorFlag(actor, 'foundryvtt-swse', 'quickComebackAvailable', { recalc: false });
    return {
      success: true,
      conditionBefore: currentCondition,
      conditionAfter: Math.max(0, currentCondition - 1),
      applied: result?.applied ?? -1,
      actionCost: options.consumeActionCost === false ? 0 : 1,
      actionResult,
      source: 'Quick Comeback'
    };
  }

  static canQuickComeback(actor) {
    const currentCondition = actorCurrentCondition(actor);
    const flag = actor?.getFlag?.('foundryvtt-swse', 'quickComebackAvailable');
    const combatId = activeCombatId();
    const active = !!flag && (!flag.combatId || !combatId || flag.combatId === combatId);
    return {
      allowed: !!actor && active && currentCondition > 0 && hasConditionTrackRule(actor, 'QUICK_COMEBACK_SINGLE_SWIFT_RECOVERY'),
      currentCondition,
      swiftActionCost: 1,
      hasRule: hasConditionTrackRule(actor, 'QUICK_COMEBACK_SINGLE_SWIFT_RECOVERY'),
      active
    };
  }

  /**
   * Burst of Speed (Scum and Villainy p.21): as a Move Action, move up to twice your speed; at the end of the movement you move -1 step
   * along the Condition Track (a worsening shift, `+1` in applyConditionShift's direction convention). The distance moved is table-resolved
   * (Hybrid Tabletop Adjudication Policy: no token or canvas is required); the engine spends the Move Action and applies the Condition
   * Track step through ActorEngine, once per use. A Standard Action may stand in for the Move Action (ActionEngine RAW direction).
   */
  static async burstOfSpeed(actor, options = {}) {
    if (!actor) return { success: false, reason: 'No actor provided' };
    const rule = burstOfSpeedRule(actor);
    if (!rule) return { success: false, reason: 'Actor does not have Burst of Speed' };

    const currentCondition = actorCurrentCondition(actor);
    const steps = Math.max(0, Number(rule.conditionTrackCost ?? 1) || 0);

    let actionResult = { allowed: true, consumed: { move: 0, swift: 0 } };
    if (options.consumeActionCost !== false) {
      actionResult = await consumeActionCost(actor, { move: 1 }, { source: 'Burst of Speed', feat: 'Burst of Speed' });
      if (!actionResult.allowed) {
        return { success: false, reason: 'Insufficient move actions', violations: actionResult.violations ?? [], actionResult };
      }
    }

    const shift = await ActorEngine.applyConditionShift(actor, steps, 'Burst of Speed');
    return {
      success: true,
      conditionBefore: currentCondition,
      applied: shift?.applied ?? steps,
      movementMultiplier: 2,
      actionCost: options.consumeActionCost === false ? 0 : 1,
      actionResult,
      source: 'Burst of Speed'
    };
  }

  static canBurstOfSpeed(actor) {
    const rule = burstOfSpeedRule(actor);
    return {
      allowed: !!actor && !!rule,
      hasRule: !!rule,
      currentCondition: actorCurrentCondition(actor),
      conditionTrackCost: rule ? Math.max(0, Number(rule.conditionTrackCost ?? 1) || 0) : 0
    };
  }

  /**
   * Shared executor for once-per-encounter actions that move a DECLARED group along the Condition Track (Hold Steady, Regroup, Focus Terror).
   * One authority for: action cost, once-per-encounter limit, per-member permission, per-member failure isolation and rollback.
   *
   * Ordering: validate -> spend action -> record use -> apply per member. A member whose update is refused or throws is reported in `failed`
   * and never aborts the others. When NO member could be updated, the action and the encounter use are rolled back so a total failure
   * cannot silently consume them; a partial failure keeps them (the action happened) and is reported as `partial`.
   *
   * def: { name, useKey, cost, steps, members, afterEach?(member, shiftResult) }   (steps > 0 improves the track)
   * `afterEach` runs for every applied member, including members already at the top of the track when `riderForAtTop` is set.
   */
  static async declaredGroupConditionShift(actor, def) {
    const { name, useKey, cost, steps, afterEach = null, riderForAtTop = false } = def ?? {};
    const members = [...new Map((def?.members ?? []).filter(Boolean).map(t => [t.id ?? t.name, t])).values()];
    if (!members.length) return { success: false, reason: 'no-declared-members' };

    const inCombat = !!activeCombatId();
    if (inCombat && !EncounterUseTracker.canUse(actor, useKey, { oncePer: 'encounter' })) return { success: false, reason: 'used-this-encounter' };

    let actionResult = { allowed: true, consumed: {} };
    if (def.consumeActionCost !== false) {
      actionResult = await consumeActionCost(actor, cost, { source: name, feat: name });
      if (!actionResult.allowed) return { success: false, reason: 'insufficient-action', violations: actionResult.violations ?? [], actionResult };
    }
    const spentAction = Object.values(actionResult.consumed ?? {}).some(v => Number(v) > 0);
    if (inCombat) await EncounterUseTracker.markUsed(actor, useKey, { oncePer: 'encounter' });

    const moved = []; const skipped = []; const failed = [];
    for (const member of members) {
      try {
        if (member.canUserModify?.(game?.user, 'update') === false) { failed.push({ id: member.id ?? null, name: member.name, reason: 'permission' }); continue; }
        const before = actorCurrentCondition(member);
        let result = null;
        if (before <= 0) {
          skipped.push({ id: member.id ?? null, name: member.name, reason: 'already at the top of the track' });
          if (!riderForAtTop) continue;
        } else {
          result = await ActorEngine.applyConditionShift(member, -steps, name);
        }
        if (afterEach) await afterEach(member, result);
        if (before > 0) moved.push({ id: member.id ?? null, name: member.name, conditionBefore: before, conditionAfter: result?.newCondition ?? null, applied: result?.applied ?? -steps });
      } catch (err) {
        failed.push({ id: member.id ?? null, name: member.name, reason: String(err?.message ?? err) });
      }
    }

    const applied = moved.length + (riderForAtTop ? skipped.length : 0);
    if (applied === 0 && failed.length > 0) {
      let rolledBackAction = false;
      if (spentAction && inCombat) {
        const combatId = activeCombatId();
        const last = ActionEconomyPersistence.getTurnState(actor, combatId)?.history?.at?.(-1);
        if (last?.metadata?.source === name) rolledBackAction = (await ActionEconomyPersistence.undoLast(actor, combatId))?.allowed === true;
      }
      if (inCombat) await EncounterUseTracker.clearUse(actor, useKey);
      return { success: false, reason: 'no-member-updated', failed, rolledBack: { action: rolledBackAction, use: inCombat }, actionResult };
    }
    return { success: true, talent: name, moved, skipped, failed, partial: failed.length > 0, actionResult, source: name };
  }

  /**
   * Hold Steady / Regroup: as a Standard Action, once per encounter, move each declared group member +1 step up the Condition Track.
   * `targets` are the declared actors (the user's own group). Members already at the top of the track are skipped without effect.
   */
  static async groupConditionRecovery(actor, talentName, targets = [], options = {}) {
    const def = GROUP_CONDITION_RECOVERY[talentName];
    if (!actor || !def) return { success: false, reason: 'Unknown group recovery talent' };
    if (!actorHasTalentNamed(actor, talentName)) return { success: false, reason: `Actor does not have ${talentName}` };
    if (!(targets ?? []).filter(Boolean).length) return { success: false, reason: `Declare at least one of the ${def.groupLabel}` };
    const useKey = `group-condition-recovery-${talentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const result = await this.declaredGroupConditionShift(actor, {
      name: talentName, useKey, cost: { standard: 1 }, steps: def.steps, members: targets, consumeActionCost: options.consumeActionCost
    });
    if (result.reason === 'insufficient-action') return { ...result, reason: 'Insufficient standard action' };
    return result;
  }

  static canGroupConditionRecovery(actor, talentName) {
    const def = GROUP_CONDITION_RECOVERY[talentName];
    const hasRule = !!def && actorHasTalentNamed(actor, talentName);
    const useKey = def ? `group-condition-recovery-${talentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : null;
    const used = hasRule && activeCombatId() ? !EncounterUseTracker.canUse(actor, useKey, { oncePer: 'encounter' }) : false;
    return { hasRule, allowed: hasRule && !used, usedThisEncounter: used };
  }
}

export default ConditionTrackFeatActions;
