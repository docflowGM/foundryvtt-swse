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

/** Re-charge the Force Point that the refusal provisionally returned. True only when the spend is finalized. */
export async function chargeHeldForcePoint(actor, rec, reason = '') {
  const ActorEngine = await engine();
  const gmAdjudication = { reason: `Terminal clear of refused operation ${rec.id}: ${String(reason ?? '').trim()}` };
  let params = null;
  if (rec.abilitySourceRef) params = { useKind: 'ability-option', abilitySourceRef: rec.abilitySourceRef, gmAdjudication };
  else if (rec.powerId) {
    // The Force power's own spend context lives with the Force executor's damage integration (its domain owner).
    const { forcePowerChargeParams } = await import('/systems/foundryvtt-swse/scripts/engine/force/phase6-force-direct-damage.js');
    params = { ...forcePowerChargeParams(rec.powerId), gmAdjudication };
  }
  if (!params) return false;
  const receipt = await ActorEngine.spendForcePoints(actor, 1, params);
  if (!receipt?.spent) return false;
  const fin = await ActorEngine.finalizeForcePointSpend(actor, receipt);
  return fin?.finalized === true;
}

/** The single entry point. Returns { ok, reason?, operationId?, chargedForcePoint? }. */
export async function clearHeldOperation(actor, key, { reason } = {}) {
  if (!isClearableOperationKey(key)) return { ok: false, reason: 'not-clearable' };
  return terminateRefusedOperation(actor, key, { reason, charge: (rec) => chargeHeldForcePoint(actor, rec, reason) });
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
