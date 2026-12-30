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
  const rec = { id: `${actor.id}:${key}:${Date.now()}:${globalThis.foundry?.utils?.randomID?.(6) ?? Math.random().toString(36).slice(2, 8)}`, encounterId: currentEncounterId(), createdAt: Date.now(), ...record };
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
export async function markRefusedOperationRefund(actor, key, rec, { refunded, abilitySourceRef = null, restoredAction = null } = {}) {
  if (!rec) return null;
  const ActorEngine = await engine();
  const next = { ...rec, forcePointRefunded: refunded === true, abilitySourceRef: abilitySourceRef ?? rec.abilitySourceRef ?? null, ...(restoredAction ? { restoredAction } : {}) };
  await ActorEngine.updateActorFlags(actor, NS, opPath(key), next, { recalc: false });
  return next;
}

/** Per-actor+key serialization of clears inside one client (double click, two handlers). Cross-client races are covered only by the re-read below. */
const clearQueues = new Map();
async function serialized(lockKey, task) {
  const prev = clearQueues.get(lockKey) ?? Promise.resolve();
  const run = prev.catch(() => {}).then(task);
  const tail = run.catch(() => {});
  clearQueues.set(lockKey, tail);
  try { return await run; } finally { if (clearQueues.get(lockKey) === tail) clearQueues.delete(lockKey); }
}

/**
 * GM-only terminal clear. ALL-OR-NOTHING (owner ruling 2026-12-30: a terminally refused operation must not allow repeat attempts via provisional
 * refunds). `reclaim(rec)` takes back EVERY cost the refusal restored (power spent again, Force Point charged again, action debited again) and
 * returns { ok, reason?, undo?, finalize? }; when any of them cannot be confirmed it undoes what it did and the clear is refused: nothing
 * changes and the operation stays pending. On success appends {id, reason, ...} to flags.clearedOperations (never overwritten) and removes the held
 * record. Idempotent: the held record is re-read inside the serialized section, so a second clear finds nothing and is a no-op.
 * Returns { ok, reason?, operationId, chargedForcePoint, reclaimed }.
 */
export async function terminateRefusedOperation(actor, key, { reason, reclaim = null } = {}) {
  if (!globalThis.game?.user?.isGM) return { ok: false, reason: 'gm-only' };
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (!why) return { ok: false, reason: 'reason-required' };
  return serialized(`${actor?.id}:${key}`, async () => {
    const rec = readRefusedOperation(actor, key); // re-read inside the lock
    if (!rec) return { ok: false, reason: 'no-held-operation' };
    const ActorEngine = await engine();
    let taken = { ok: true, details: {} };
    if (typeof reclaim === 'function') {
      try { taken = (await reclaim(rec)) ?? { ok: false, reason: 'reclaim-unconfirmed' }; } catch (_e) { taken = { ok: false, reason: 'reclaim-unconfirmed' }; }
      if (!taken.ok) return { ok: false, reason: taken.reason ?? 'reclaim-unconfirmed', operationId: rec.id };
    }
    try {
      // Last guard before committing: the held record must still be this operation (another client may have resolved or cleared it meanwhile).
      if (readRefusedOperation(actor, key)?.id !== rec.id) throw new Error('held-operation-changed');
      const ledger = Array.isArray(actor.getFlag?.(NS, 'clearedOperations')) ? actor.getFlag(NS, 'clearedOperations') : [];
      const entry = { id: rec.id, key, reason: why, clearedAt: Date.now(), clearedBy: globalThis.game.user.id ?? null, chargedForcePoint: taken.details?.forcePoint === true, reclaimed: taken.details ?? {}, roll: 'void: never reusable' };
      await ActorEngine.updateActorFlags(actor, NS, 'clearedOperations', [...ledger, entry], { recalc: false });
      await ActorEngine.unsetActorFlag(actor, NS, opPath(key), { recalc: false });
    } catch (_e) {
      await taken.undo?.();
      return { ok: false, reason: 'clear-not-recorded', operationId: rec.id };
    }
    return { ok: true, operationId: rec.id, chargedForcePoint: taken.details?.forcePoint === true, reclaimed: taken.details ?? {} };
  });
}

/* ------------------------------------------------------------------------------------------------------------------
 * ONE shared GM terminal clear for every held operation (Dark Healing, Dark Healing Field, Channel Aggression, Force Lightning, Force Slam).
 * Affliction has no clear path by design: it is a recurring trigger, not a once-per-use operation, and its stored roll is resolved only by the
 * damage landing (or the GM resolving the damage), so there is nothing to abandon.
 * Semantics (owner pending/terminal ruling 2026-12-30): GM only (authenticated game.user.isGM), written reason required, recorded
 * {id, key, reason, clearedAt, clearedBy, chargedForcePoint}, held roll deleted, provisional Force Point refund re-charged, and refused (operation
 * stays pending) when the charge cannot be confirmed.
 * ---------------------------------------------------------------------------------------------------------------- */
export const HELD_CLEAR_CARD_ACTION = 'swse-gm-clear-held-operation';
export const HELD_CLEAR_CARD_REASON = 'GM cleared the held operation from its refusal card.';
export const CLEARABLE_SITH_KEYS = Object.freeze(['darkHealing', 'darkHealingField', 'channelAggression']);
export const isClearableOperationKey = (key) => CLEARABLE_SITH_KEYS.includes(key) || /^force_.+/.test(String(key ?? ''));

/**
 * Take back EVERY cost the refusal restored, all or nothing. What a refusal can restore: the Force power's suite use (record.suiteUseRestored),
 * the Force Point (record.forcePointRefunded), the debited action (record.restoredAction, Dark Healing only). Steps run in that order; a failed
 * step undoes the earlier ones and nothing is changed. The Force Point charge is finalized last.
 */
export async function reclaimRestoredCosts(actor, rec, reason = '') {
  const ActorEngine = await engine();
  const undos = [];
  const undoAll = async () => { for (const u of undos.reverse()) { try { await u(); } catch (_e) { /* best effort */ } } };
  const fail = async (why) => { await undoAll(); return { ok: false, reason: why }; };
  const details = {};
  try {
    // 1. action debit (only meaningful inside the same combat turn it was returned in; after that the action economy has reset)
    const ra = rec.restoredAction;
    if (ra?.actionType) {
      const c = globalThis.game?.combat;
      const sameTurn = !!c?.started && c.id === ra.combatId && c.round === ra.round && c.turn === ra.turn;
      if (sameTurn) {
        const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
        const handle = await ActionEconomyConsumption.spend(actor, ra.actionType, { actionName: `Terminal clear of ${rec.id}`, abilitySourceRef: rec.abilitySourceRef ?? null });
        if (handle?.permitted === false || handle?.committed !== true) return fail('action-recharge-unconfirmed');
        undos.push(async () => handle.rollback?.());
        details.action = ra.actionType;
      } else details.actionExpired = ra.actionType;
    }
    // 2. Force Point (spent, finalized only after every other step is confirmed)
    let receipt = null;
    if (rec.forcePointRefunded === true) {
      const gmAdjudication = { reason: `Terminal clear of refused operation ${rec.id}: ${String(reason ?? '').trim()}` };
      let params = null;
      if (rec.abilitySourceRef) params = { useKind: 'ability-option', abilitySourceRef: rec.abilitySourceRef, gmAdjudication };
      else if (rec.powerId) {
        const { forcePowerChargeParams } = await import('/systems/foundryvtt-swse/scripts/engine/force/phase6-force-direct-damage.js');
        params = { ...forcePowerChargeParams(rec.powerId), gmAdjudication };
      }
      if (!params) return fail('force-point-charge-unconfirmed');
      try { receipt = await ActorEngine.spendForcePoints(actor, 1, params); } catch (_e) { receipt = null; }
      if (!receipt?.spent) return fail('force-point-charge-unconfirmed');
      undos.push(async () => ActorEngine.rollbackForcePointSpend(actor, receipt));
    }
    // 3. the suite use of the power goes back to spent
    if (rec.suiteUseRestored === true && rec.powerId) {
      const item = actor.items?.get?.(rec.powerId) ?? null;
      if (item) {
        if (item.system?.discarded === true) return fail('power-already-spent');
        await ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{ _id: rec.powerId, 'system.discarded': true, 'system.lastUsed': Date.now() }], { source: 'force-power-terminal-clear', render: false });
        if (actor.items?.get?.(rec.powerId)?.system?.discarded !== true) return fail('power-respend-unconfirmed');
        undos.push(async () => ActorEngine.updateEmbeddedDocuments(actor, 'Item', [{ _id: rec.powerId, 'system.discarded': false }], { source: 'force-power-terminal-clear-undo', render: false }));
        details.power = true;
      }
    }
    if (receipt) {
      const fin = await ActorEngine.finalizeForcePointSpend(actor, receipt);
      if (fin?.finalized !== true) return fail('force-point-charge-unconfirmed');
      details.forcePoint = true;
    }
    return { ok: true, details, undo: undoAll };
  } catch (_e) {
    return fail('reclaim-unconfirmed');
  }
}

/** The single entry point. Returns { ok, reason?, operationId?, chargedForcePoint?, reclaimed? }. */
export async function clearHeldOperation(actor, key, { reason } = {}) {
  if (!isClearableOperationKey(key)) return { ok: false, reason: 'not-clearable' };
  return terminateRefusedOperation(actor, key, { reason, reclaim: (rec) => reclaimRestoredCosts(actor, rec, reason) });
}

/** GM-facing control for a refusal chat card. Players never see it enabled; the click handler re-checks game.user.isGM. */
export function heldOperationClearButtonHtml(actor, key) {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<p class="swse-gm-only"><button type="button" class="swse-gm-clear-held-operation" data-action="${HELD_CLEAR_CARD_ACTION}" data-actor-id="${esc(actor?.id)}" data-operation-key="${esc(key)}">GM: clear held operation</button></p>`;
}

/** renderChatMessageHTML pass: hides the control from non-GMs and binds it for the GM. Idempotent. */
export function bindHeldOperationClearButtons(root) {
  root?.querySelectorAll?.(`[data-action="${HELD_CLEAR_CARD_ACTION}"]`).forEach(button => {
    if (!globalThis.game?.user?.isGM) { (button.closest?.('.swse-gm-only') ?? button).remove?.(); return; }
    if (button.dataset.swseBound === 'true') return;
    button.dataset.swseBound = 'true';
    button.addEventListener('click', async event => {
      event.preventDefault();
      const actor = globalThis.game?.actors?.get?.(button.dataset.actorId);
      if (!actor) { globalThis.ui?.notifications?.warn?.('Actor could not be resolved.'); return; }
      button.disabled = true;
      const out = await clearHeldOperation(actor, button.dataset.operationKey, { reason: HELD_CLEAR_CARD_REASON });
      if (out.ok) globalThis.ui?.notifications?.info?.('Held operation cleared.');
      else { globalThis.ui?.notifications?.warn?.(`Operation not cleared: ${out.reason}.`); button.disabled = false; }
    });
  });
}
