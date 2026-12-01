import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { ActionEconomyConsumption } from '/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js';
import { SWSEActiveEffectsManager } from '/systems/foundryvtt-swse/scripts/combat/active-effects-manager.js';
import {
  COMBAT_FEATURE_ACTIONS,
  COMBAT_FEATURE_AUTOMATION_STATUS,
  COMBAT_FEATURE_READINESS
} from '/systems/foundryvtt-swse/scripts/engine/combat/features/combat-feature-contract.js';
import {
  canonicalCombatFeatureKey,
  getCombatFeatureProfile
} from '/systems/foundryvtt-swse/scripts/engine/combat/features/combat-feature-classifier.js';

/**
 * Combat Feature Active State Service
 *
 * Phase 7 state tracker. This stores display/automation state under the system
 * flag namespace and deliberately does not compute combat math. The math engines
 * can consume these flags in later phases.
 */

export const ACTIVE_COMBAT_STATE_IDS = Object.freeze([
  'rage',
  'braced',
  'fight-defensively',
  'total-defense',
  'melee-defense',
  'shield-surge'
]);

export const UNIVERSAL_COMBAT_STATE_ACTION_IDS = Object.freeze([
  'fight-defensively',
  'total-defense'
]);

// Fight Defensively / Total Defense are MECHANICAL stances with one authority: the combat-action ActiveEffect (SWSEActiveEffectsManager). The attack
// composition (-5 attack), the Reflex dodge bonus and the roll dialog all read that effect, so the panel must not keep a second, display-only record.
/**
 * The action a stance costs: Total Defense is a Standard action; Fight Defensively follows the existing `fightDefensivelyActionMode` house setting
 * (swift -> Swift; rai -> no separate action, it is an attack stance; default -> Standard). The one rule, shared with the combat action bar.
 */
export function stanceActionCost(featureId, mode = 'default') {
  const id = canonicalCombatFeatureKey(featureId);
  if (id === 'total-defense') return 'standard';
  if (id === 'fight-defensively') return mode === 'swift' ? 'swift' : (mode === 'rai' ? null : 'standard');
  return null;
}
const stanceMode = () => { try { return game?.settings?.get?.('foundryvtt-swse', 'fightDefensivelyActionMode') || 'default'; } catch { return 'default'; } };

const EFFECT_BACKED_STATES = Object.freeze({ 'fight-defensively': 'fighting-defensively', 'total-defense': 'total-defense' });
const effectKeyFor = (id) => EFFECT_BACKED_STATES[id] ?? null;
const hasStanceEffect = (actor, key) => Array.from(actor?.effects ?? []).some((e) => e?.flags?.['foundryvtt-swse']?.combatAction === key);

function stateFlagRoot(actor) {
  return actor?.flags?.['foundryvtt-swse']?.combatFeatures?.activeStates ?? {};
}

function stateFlagPath(featureId) {
  return `flags.foundryvtt-swse.combatFeatures.activeStates.${canonicalCombatFeatureKey(featureId)}`;
}

function activeStateName(featureId) {
  const profile = getCombatFeatureProfile(featureId) ?? {};
  return profile.name ?? profile.label ?? String(featureId || '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function featureFromState(featureId, state = {}) {
  const id = canonicalCombatFeatureKey(featureId);
  const profile = getCombatFeatureProfile(id) ?? {};
  return {
    id,
    name: state.name ?? profile.name ?? activeStateName(id),
    sourceName: state.sourceName ?? profile.sourceType ?? 'Combat State',
    sourceType: state.sourceType ?? profile.sourceType ?? 'Combat State',
    sourceItemId: state.sourceItemId ?? null,
    summary: state.summary ?? profile.summary ?? 'Tracked active combat state.',
    actionCost: profile.actionCost ?? null,
    timing: 'Active',
    durationLabel: state.durationLabel ?? profile.durationLabel ?? 'Until ended',
    remainingUses: null,
    maxUses: null,
    deltas: Array.isArray(profile.deltas) ? profile.deltas : [],
    isActive: true,
    readiness: COMBAT_FEATURE_READINESS.ACTIVE,
    canDeactivate: true,
    deactivateAction: COMBAT_FEATURE_ACTIONS.DEACTIVATE,
    automationStatus: profile.automationStatus ?? state.automationStatus ?? COMBAT_FEATURE_AUTOMATION_STATUS.MANUAL,
    tags: Array.from(new Set([...(Array.isArray(profile.tags) ? profile.tags : []), 'active', 'tracked-state']))
  };
}

export function isTrackedCombatState(featureId) {
  return ACTIVE_COMBAT_STATE_IDS.includes(canonicalCombatFeatureKey(featureId));
}

export function getActiveCombatFeatureState(actor, featureId) {
  const id = canonicalCombatFeatureKey(featureId);
  const effectKey = effectKeyFor(id);
  if (effectKey) return hasStanceEffect(actor, effectKey) ? { active: true, id, name: activeStateName(id), sourceName: 'Combat Action Effect' } : null;
  const value = stateFlagRoot(actor)?.[id];
  return value && typeof value === 'object' && value.active !== false ? value : null;
}

export function getActiveCombatFeatureStates(actor) {
  const root = stateFlagRoot(actor);
  const entries = [];
  for (const [rawId, state] of Object.entries(root)) {
    const id = canonicalCombatFeatureKey(rawId);
    if (effectKeyFor(id)) continue; // effect-backed stances are read from the effect below, never from a stale display flag
    if (!state || typeof state !== 'object' || state.active === false) continue;
    entries.push(featureFromState(id, state));
  }
  for (const id of Object.keys(EFFECT_BACKED_STATES)) {
    const active = getActiveCombatFeatureState(actor, id);
    if (active) entries.push(featureFromState(id, active));
  }
  return entries;
}

export function buildUniversalCombatStateActions(actor) {
  if (!actor) return [];
  return UNIVERSAL_COMBAT_STATE_ACTION_IDS
    .filter(id => !getActiveCombatFeatureState(actor, id))
    .map(id => {
      const profile = getCombatFeatureProfile(id) ?? {};
      return {
        id,
        name: profile.name ?? activeStateName(id),
        sourceName: profile.sourceName ?? 'Core Combat Action',
        sourceType: profile.sourceType ?? 'Combat Action',
        sourceItemId: null,
        summary: profile.summary ?? 'Track this combat state until it ends.',
        actionCost: profile.actionCost ?? 'Standard',
        timing: profile.timing ?? 'Until next turn',
        remainingUses: null,
        maxUses: null,
        readiness: COMBAT_FEATURE_READINESS.READY,
        readinessNote: profile.readinessNote ?? null,
        buttonLabel: profile.buttonLabel ?? 'Activate',
        canExecute: true,
        executeAction: profile.executeAction ?? COMBAT_FEATURE_ACTIONS.ACTIVATE,
        canDeactivate: true,
        deactivateAction: COMBAT_FEATURE_ACTIONS.DEACTIVATE,
        automationStatus: profile.automationStatus ?? COMBAT_FEATURE_AUTOMATION_STATUS.MANUAL,
        deltas: Array.isArray(profile.deltas) ? profile.deltas : [],
        tags: Array.isArray(profile.tags) ? profile.tags : ['standard', 'state', 'manual']
      };
    });
}

export async function activateCombatFeatureState(actor, featureId, { sourceItemId = null, sourceName = null, summary = null } = {}) {
  if (!actor?.isOwner) {
    ui?.notifications?.warn?.('You do not control this actor.');
    return { success: false, reason: 'not-owner' };
  }

  const id = canonicalCombatFeatureKey(featureId);
  if (!isTrackedCombatState(id)) {
    return { success: false, reason: 'not-tracked' };
  }

  const effectKey = effectKeyFor(id);
  if (effectKey) {
    // An already-active stance is not activated (or paid for) again.
    if (hasStanceEffect(actor, effectKey)) return { success: false, reason: 'already-active' };
    // The stance costs its action, paid ONCE through the existing action-economy authority before the effect is applied (out of combat the economy
    // is reference-only and spends nothing). A refused spend applies nothing; a failed application gives the spend back.
    const cost = stanceActionCost(id, stanceMode());
    let spend = null;
    if (cost) {
      spend = await ActionEconomyConsumption.spend(actor, cost, { source: 'combat-feature-stance', actionId: id, actionName: activeStateName(id) });
      if (spend?.allowed === false || spend?.permitted === false) return { success: false, reason: 'action-unavailable' };
    }
    try {
      // the ONE mutation path for a stance: the combat-action effect (replaces any other stance effect, exactly as the Combat tab action does)
      await SWSEActiveEffectsManager.applyCombatActionEffect(actor, effectKey);
    } catch (err) {
      try { await spend?.rollback?.(); } catch { /* best effort */ }
      throw err;
    }
    ui?.notifications?.info?.(`${activeStateName(id)} active.`);
    return { success: true, state: getActiveCombatFeatureState(actor, id) ?? { active: true, id } };
  }

  const profile = getCombatFeatureProfile(id) ?? {};
  const state = {
    active: true,
    id,
    name: profile.name ?? activeStateName(id),
    sourceItemId,
    sourceName: sourceName ?? profile.sourceType ?? 'Combat State',
    summary: summary ?? profile.summary ?? 'Tracked active combat state.',
    durationLabel: profile.durationLabel ?? 'Until ended',
    automationStatus: profile.automationStatus ?? COMBAT_FEATURE_AUTOMATION_STATUS.MANUAL,
    startedAtRound: game?.combat?.round ?? null,
    startedAtTurn: game?.combat?.turn ?? null,
    startedAt: Date.now()
  };

  await ActorEngine.updateActor(actor, { [stateFlagPath(id)]: state }, {
    meta: { guardKey: `combat-feature-state-activate-${id}` },
    source: 'combat-feature-active-state-service'
  });

  ui?.notifications?.info?.(`${state.name} active.`);
  return { success: true, state };
}

export async function clearCombatFeatureState(actor, featureId) {
  if (!actor?.isOwner) {
    ui?.notifications?.warn?.('You do not control this actor.');
    return { success: false, reason: 'not-owner' };
  }

  const id = canonicalCombatFeatureKey(featureId);
  const existing = getActiveCombatFeatureState(actor, id);
  if (!existing) return { success: false, reason: 'not-active' };

  const effectKey = effectKeyFor(id);
  if (effectKey) {
    await SWSEActiveEffectsManager.removeCombatActionEffects(actor, [effectKey]);
    ui?.notifications?.info?.(`${existing.name ?? activeStateName(id)} ended.`);
    return { success: true };
  }

  await ActorEngine.updateActor(actor, { [stateFlagPath(id)]: null }, {
    meta: { guardKey: `combat-feature-state-clear-${id}` },
    source: 'combat-feature-active-state-service'
  });

  ui?.notifications?.info?.(`${existing.name ?? activeStateName(id)} ended.`);
  return { success: true };
}

/**
 * Workflow handler for combat-action records whose resolution mode is `combatState` (e.g. the library's "Fight defensively"). The two effect-backed
 * stances are established through activateCombatFeatureState (the combat-action effect authority; the stance action is paid exactly once there), so the
 * generic sheet route -- which spends an action but has no resolver that applies the stance -- is never reached for them. Every other combatState action
 * keeps `fallback` (the existing generic route).
 */
export function createCombatStateWorkflowHandler(actor, fallback) {
  return async (context = {}) => {
    const id = canonicalCombatFeatureKey(context?.action?.id ?? context?.actionId ?? '');
    if (!effectKeyFor(id)) return fallback(context);
    const result = await activateCombatFeatureState(actor, id);
    if (result?.success) return { success: true, stance: id, state: result.state };
    if (result?.reason === 'already-active') ui?.notifications?.info?.(`${activeStateName(id)} is already active.`);
    return { cancelled: true, reason: result?.reason ?? 'stance-not-activated' };
  };
}
