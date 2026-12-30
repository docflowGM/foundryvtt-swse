/**
 * AMEND-28 owner correction (2026-12-30): a refused / blocked / adjudication-required damage result is never reported as landed damage.
 * One shared reader of the engine result so every message path says the same thing and none of them spends or settles anything.
 */
export const DAMAGE_REFUSED_TEXT = 'damage refused, GM adjudication required';

/** True when an engine / actor / damage-system result says the damage did NOT land and the GM must adjudicate. */
export function isDamageRefused(result) {
  if (!result || typeof result !== 'object') return false;
  if (result.adjudicationRequired === true || result.blocked === true || result.refused === true) return true;
  // DamageTimingRiderAdapter.applyDamage nests the engine result under .result
  if (result.result && typeof result.result === 'object' && result.result !== result) return isDamageRefused(result.result);
  return false;
}

/** Player-facing refusal sentence, optionally naming the target. */
export function damageRefusedMessage(name = null) {
  return `${name ? `${name}: ` : ''}${DAMAGE_REFUSED_TEXT}. Nothing was applied or recorded.`;
}

/* ------------------------------------------------------------------------------------------------------------------
 * Stored-roll ledger for operations held for GM adjudication (owner ruling 2026-12-30: pending vs terminal).
 *  - PENDING: a refused operation keeps its identity (id) and its original roll results until it lands or a GM clears it. It does not expire
 *    with the encounter (an expiry would turn the provisional Force Point refund into a free reroll). A retry or a GM-reconciliation follow-up
 *    RESUMES this record; it never creates another operation or rolls again.
 *  - TERMINAL: a GM clear. The cleared roll is recorded (id, reason) and is never reusable; because the Force Point was provisionally
 *    refunded, the clear re-charges it, so a later use (a NEW operation with its own id) cannot be a free reroll.
 * All writes go through ActorEngine. One mechanism shared by the Sith talents and the Force executor.
 * ---------------------------------------------------------------------------------------------------------------- */
const NS = 'foundryvtt-swse';
const opPath = (key) => `refusedOperations.${key}`;
const engine = async () => (await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js')).ActorEngine;
const currentEncounterId = () => (globalThis.game?.combat?.started && globalThis.game.combat?.id ? globalThis.game.combat.id : 'out-of-combat');

/** The held operation for this key, or null. Deliberately NOT scoped to the encounter. */
export function readRefusedOperation(actor, key) {
  const rec = actor?.getFlag?.(NS, opPath(key)) ?? null;
  return rec && typeof rec === 'object' ? rec : null;
}

export async function writeRefusedOperation(actor, key, record) {
  const ActorEngine = await engine();
  const rec = { id: `${actor.id}:${key}:${Date.now()}`, encounterId: currentEncounterId(), createdAt: Date.now(), ...record };
  await ActorEngine.updateActorFlags(actor, NS, opPath(key), rec, { recalc: false });
  return rec;
}

/** Remove the held record because the operation LANDED (not a terminal clear). */
export async function clearRefusedOperationRecord(actor, key) {
  if (!actor?.getFlag?.(NS, opPath(key))) return;
  const ActorEngine = await engine();
  await ActorEngine.unsetActorFlag(actor, NS, opPath(key), { recalc: false });
}

/** Record whether the provisional Force Point refund was confirmed, so a GM clear and a retry know what was returned. */
export async function markRefusedOperationRefund(actor, key, rec, { refunded, abilitySourceRef = null } = {}) {
  if (!rec) return null;
  const ActorEngine = await engine();
  const next = { ...rec, forcePointRefunded: refunded === true, abilitySourceRef: abilitySourceRef ?? rec.abilitySourceRef ?? null };
  await ActorEngine.updateActorFlags(actor, NS, opPath(key), next, { recalc: false });
  return next;
}

/**
 * GM-only terminal clear. Appends {id, reason, ...} to flags.clearedOperations (never overwritten), removes the held record, and, when the
 * Force Point had been returned, charges it again through the Force Point authority (spend + finalize). If that charge cannot be confirmed the
 * clear does NOT happen and the operation stays pending (no free reroll path). Returns { ok, reason?, operationId, chargedForcePoint }.
 */
export async function terminateRefusedOperation(actor, key, { reason, charge = null } = {}) {
  if (!globalThis.game?.user?.isGM) return { ok: false, reason: 'gm-only' };
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (!why) return { ok: false, reason: 'reason-required' };
  const rec = readRefusedOperation(actor, key);
  if (!rec) return { ok: false, reason: 'no-held-operation' };
  const ActorEngine = await engine();
  let charged = false;
  if (rec.forcePointRefunded === true && typeof charge === 'function') {
    try { charged = (await charge(rec)) === true; } catch (_e) { charged = false; }
    if (!charged) return { ok: false, reason: 'force-point-charge-unconfirmed', operationId: rec.id };
  }
  const ledger = Array.isArray(actor.getFlag?.(NS, 'clearedOperations')) ? actor.getFlag(NS, 'clearedOperations') : [];
  const entry = { id: rec.id, key, reason: why, clearedAt: Date.now(), clearedBy: globalThis.game.user.id ?? null, chargedForcePoint: charged, roll: 'void: never reusable' };
  await ActorEngine.updateActorFlags(actor, NS, 'clearedOperations', [...ledger, entry], { recalc: false });
  await ActorEngine.unsetActorFlag(actor, NS, opPath(key), { recalc: false });
  return { ok: true, operationId: rec.id, chargedForcePoint: charged };
}
