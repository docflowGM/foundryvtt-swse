/**
 * Foundry bindings for the WP-23 slot chain: world-document store, actor port and the gate. Part of the TransactionEngine authority (store/settlement).
 * The only actor write goes through ActorEngine.applyMutationPlan, the same call executeCreditAdjustment uses; there is no direct system.credits write.
 *
 * GATE (owner direction 2026-12-30): the chain is OFF by default. It needs (1) the GM-only world setting `wp23-settlement-chain` = true, AND (2) a
 * self-test in this client. The self-test only proves that THIS client sees a duplicate-id create refused. It does NOT prove cross-client server
 * arbitration (PX-1 with two GMs does). That is why the setting is an explicit test gate and every result carries `evidence: 'offline-or-single-client'`.
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { verifySlotUniqueness, docId } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js';

export const GATE_SETTING = 'wp23-settlement-chain';
const SYSTEM = 'foundryvtt-swse';
const DUPLICATE_RX = /exist|duplicate|unique|already/i;

export function foundryDocStore({ journal = () => game.journal, JournalEntryClass = () => globalThis.JournalEntry } = {}) {
  const flag = (doc) => doc?.flags?.[SYSTEM]?.settlement ?? null;
  return {
    async create(id, record) {
      try {
        await JournalEntryClass().create({ _id: id, name: `SWSE settlement ${record.type}`, ownership: { default: 0 }, flags: { [SYSTEM]: { settlement: record } } }, { keepId: true });
        return { created: true };
      } catch (error) {
        if (DUPLICATE_RX.test(String(error?.message ?? error))) return { created: false };
        throw error; // an unknown failure is NOT a refusal: it is indeterminate
      }
    },
    async read(id) { return flag(journal().get(id)); },
    async remove(id) { await journal().get(id)?.delete(); },
    async update(id, record) {
      const doc = journal().get(id);
      if (!doc) throw new Error(`settlement document ${id} not found`);
      await doc.update({ [`flags.${SYSTEM}.settlement`]: record });
    }
  };
}

const POOL_PATH = Object.freeze({ credits: 'system.credits', xp: 'system.xp.total' });
const readPool = (actor, pool) => (pool === 'credits' ? Number(actor?.system?.credits) : Number(actor?.system?.xp?.total)) || 0;

export function foundryActorPort({ getActor = (id) => game.actors.get(id) } = {}) {
  return (actorId, pool) => ({
    async read() {
      const actor = getActor(actorId);
      if (!actor) throw new Error(`actor ${actorId} not found`);
      return { seq: Number(actor.flags?.[SYSTEM]?.chain?.[pool]?.seq) || 0, balance: readPool(actor, pool) };
    },
    async apply(slot, fence) {
      const actor = getActor(actorId);
      if (!actor) throw new Error(`actor ${actorId} not found`);
      const seq = Number(actor.flags?.[SYSTEM]?.chain?.[pool]?.seq) || 0;
      if (seq >= slot.n) return false; // cache already at or past this slot
      if (fence && !(await fence())) return false; // executor superseded: do not write
      await ActorEngine.applyMutationPlan(actor, {
        set: { [POOL_PATH[pool]]: slot.after, [`flags.${SYSTEM}.chain.${pool}`]: { seq: slot.n, operationId: slot.operationId } }
      }, { validate: true, rederive: true, source: 'TransactionEngine.settlementChain' });
      return true;
    }
  });
}

/** The gate. Off, or self-test failed: `{ enabled:false }` and the caller must REFUSE the new operation (never fall back to the old path). */
export async function evaluateGate({ settings = () => game.settings, user = () => game.user, docs = foundryDocStore() } = {}) {
  let on = false;
  try { on = settings().get(SYSTEM, GATE_SETTING) === true; } catch { on = false; }
  if (!on) return { enabled: false, reason: 'gate-off' };
  if (user()?.isGM !== true) return { enabled: false, reason: 'not-a-gm' };
  const probe = await verifySlotUniqueness(docs, await docId('selftest', user().id, Date.now(), Math.random()));
  if (!probe.ok) return { enabled: false, reason: 'self-test-failed', probe };
  return { enabled: true, evidence: 'offline-or-single-client' };
}
