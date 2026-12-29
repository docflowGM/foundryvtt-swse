/**
 * GM reconciliation of an interrupted personal shield operation (FC-083, SH-7).
 * HP and the shield item's SR are separate writes (not atomic). When the item write is unconfirmed, applyDamage leaves
 * `flags.foundryvtt-swse.shieldOperation` on the actor and automated damage to that actor is blocked until a GM resolves it here.
 * Both outcomes mutate through ActorEngine only.
 *  - 'apply-recorded-sr': write the recorded post-hit SR to the item, then clear the record.
 *  - 'keep-item-sr': the GM confirms the item's current SR is correct as is (e.g. the write had in fact landed); clear the record.
 */
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";
import { getUnresolvedShieldOperation } from "/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js";

export async function reconcilePersonalShieldOperation(actor, { action } = {}) {
  if (globalThis.game?.user && globalThis.game.user.isGM !== true) return { ok: false, reason: 'gm-only' };
  const op = getUnresolvedShieldOperation(actor);
  if (!op) return { ok: false, reason: 'no-unresolved-operation' };
  if (action === 'apply-recorded-sr') {
    await ActorEngine.updateOwnedItems(actor, [{ _id: op.itemId, 'system.currentSR': op.srAfter }], { source: 'reconcilePersonalShieldOperation' });
  } else if (action !== 'keep-item-sr') {
    return { ok: false, reason: 'unknown-action' };
  }
  await ActorEngine.updateActor(actor, { 'flags.foundryvtt-swse.-=shieldOperation': null }, { render: false });
  return { ok: true, action, operationId: op.id ?? null };
}

export default { reconcilePersonalShieldOperation };
