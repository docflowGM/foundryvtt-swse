/**
 * Dark Side Score increase for talent / feature actions (F-FRC-004, F-TAL-012).
 * DSPEngine owns the arithmetic (getValue/getNextValue); this is the one governed write that records the
 * change and its log entry, so talent modules no longer carry private copies. All writes go through ActorEngine.
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { DSPEngine } from '/systems/foundryvtt-swse/scripts/engine/darkside/dsp-engine.js';

/**
 * @param {Actor} actor
 * @param {number} amount - non-negative increase; zero or invalid is a no-op
 * @param {string} reason - recorded in system.dspLog
 * @param {{guardKey?: string|null}} [options]
 * @returns {Promise<{before: number, after: number, delta: number}>}
 */
export async function increaseDarkSideScore(actor, amount = 1, reason = 'Dark Side', { guardKey = null } = {}) {
  const delta = Math.max(0, Number(amount) || 0);
  if (!actor || delta <= 0) return { before: 0, after: 0, delta: 0 };
  const before = DSPEngine.getValue(actor);
  const after = DSPEngine.getNextValue(actor, delta);
  const previous = Array.isArray(actor?.system?.dspLog) ? actor.system.dspLog : [];
  const log = [...previous, { reason, delta, before, after, round: globalThis.game?.combat?.round || 0, timestamp: Date.now() }];
  await ActorEngine.updateActor(actor, { 'system.darkSide.value': after, 'system.dspLog': log }, guardKey ? { meta: { guardKey } } : {});
  return { before, after, delta };
}
