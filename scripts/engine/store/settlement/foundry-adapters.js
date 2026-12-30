/**
 * Foundry bindings for the WP-23 slot chain: world-document store, actor port and the gate. Part of the TransactionEngine authority (store/settlement).
 * The only actor write goes through ActorEngine.applyMutationPlan, the same call executeCreditAdjustment uses; there is no direct system.credits write.
 *
 * GATE (owner direction 2026-12-30): the chain is OFF by default. It needs (1) the GM-only world setting `wp23-settlement-chain` = true, AND (2) a
 * self-test in this client. The self-test only proves that THIS client sees a duplicate-id create refused. It does NOT prove cross-client server
 * arbitration (PX-1 with two GMs does). That is why the setting is an explicit test gate and every result carries `evidence: 'offline-or-single-client'`.
 */
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';
import { patchDocument } from '/systems/foundryvtt-swse/scripts/core/document-api-v13.js';
import { verifySlotUniqueness, docId } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js';

export const GATE_SETTING = 'wp23-settlement-chain';
const SYSTEM = 'foundryvtt-swse';

export function foundryDocStore({ journal = () => game.journal, JournalEntryClass = () => globalThis.JournalEntry } = {}) {
  const flag = (doc) => doc?.flags?.[SYSTEM]?.settlement ?? null;
  return {
    async create(id, record) {
      // Exception to "no direct document writes": settlement records are WORLD journal entries (not actor data), created only through this adapter with a deterministic id.
      try {
        await JournalEntryClass().create({ _id: id, name: `SWSE settlement ${record.type}`, ownership: { default: 0 }, flags: { [SYSTEM]: { settlement: record } } }, { keepId: true });
        return { created: true };
      } catch (error) {
        // Never trust the wording of an error. Confirm by re-reading the document by id: if it exists and carries a settlement record, the create was refused because
        // someone else owns the id (the caller reads the owner's record). Anything else is NOT CONFIRMED: throw, so the operation refuses and nothing is assumed.
        const existing = flag(journal().get(id));
        if (existing) return { created: false };
        throw error;
      }
    },
    async read(id) { return flag(journal().get(id)); },
    async update(id, record) {
      const doc = journal().get(id);
      if (!doc) throw new Error(`settlement document ${id} not found`);
      // Sanctioned facade for unowned (world) documents; it swallows errors and returns null, which this adapter must treat as a failed write.
      const done = await patchDocument(doc, { [`flags.${SYSTEM}.settlement`]: record });
      if (done === null || done === undefined) throw new Error(`settlement document ${id} update failed`);
    }
  };
}

const POOL_PATH = Object.freeze({ credits: 'system.credits', xp: 'system.xp.total' });
const readPool = (actor, pool) => (pool === 'credits' ? Number(actor?.system?.credits) : Number(actor?.system?.xp?.total)) || 0;

export const PARTY_FUND_ID = 'party-fund';
export const PARTY_FUND_CACHE_SETTING = 'wp23-party-fund-cache';
const PARTY_FUND_BALANCE_SETTING = 'holonetPartyFundBalance';

/**
 * Party Fund as a chain pseudo-recipient. Its entries are ordinary slot records (the existing six journal writes); the balance is DERIVED from them. The two world settings are
 * only the cache: one hidden `{ seq, balance, operationId }` record (written in ONE setting update, so the pair is consistent) plus the existing displayed balance setting, written
 * first so a crash between the two leaves seq behind and the retry rewrites the same absolute value. No document write beyond the approved six; no actor state.
 */
export function foundryPartyFundPort({ settings = () => game.settings } = {}) {
  const cache = () => settings().get(SYSTEM, PARTY_FUND_CACHE_SETTING) ?? {};
  return {
    async read() { return { seq: Number(cache().seq) || 0, balance: Number(settings().get(SYSTEM, PARTY_FUND_BALANCE_SETTING)) || 0 }; },
    async apply(slot, fence) {
      if ((Number(cache().seq) || 0) >= slot.n) return false;
      if (fence && !(await fence())) return false;
      await settings().set(SYSTEM, PARTY_FUND_BALANCE_SETTING, slot.after);
      await settings().set(SYSTEM, PARTY_FUND_CACHE_SETTING, { seq: slot.n, balance: slot.after, operationId: slot.operationId });
      return true;
    }
  };
}

export function foundryActorPort({ getActor = (id) => game.actors.get(id), partyFund = foundryPartyFundPort() } = {}) {
  return (actorId, pool) => actorId === PARTY_FUND_ID ? (pool === 'credits' ? partyFund : (() => { throw new Error('the Party Fund only has a credits pool'); })()) : ({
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
      const set = { [POOL_PATH[pool]]: slot.after, [`flags.${SYSTEM}.chain.${pool}`]: { seq: slot.n, operationId: slot.operationId } };
      // Ledger continuity: a credit slot with audit context also writes the ordinary transaction entry in the SAME update, so the existing ledger/receipt
      // readers keep working. The entry id is derived from the operation id, so a replay can never create a second entry.
      if (pool === 'credits' && slot.audit?.context) {
        const txId = `tx_chain_${String(slot.operationId).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80)}`;
        set[`flags.${SYSTEM}.transactions.${txId}`] = {
          id: txId, context: slot.audit.context, type: slot.audit.type ?? (slot.applied < 0 ? 'debit' : 'credit'), status: 'Success',
          cost: Math.abs(slot.applied), amount: slot.applied, creditsBefore: slot.before, creditsAfter: slot.after, createdAt: slot.createdAt,
          actorId, userId: slot.requester?.userId ?? null, reason: slot.audit.reason ?? '', source: slot.audit.source ?? 'TransactionEngine.settlementChain',
          idempotencyKey: slot.operationId, chain: { slot: slot.n, shortfall: slot.shortfall ?? 0, requested: slot.requested }
        };
      }
      await ActorEngine.applyMutationPlan(actor, { set }, { validate: true, rederive: true, source: 'TransactionEngine.settlementChain' });
      return true;
    }
  });
}

/** Is the GM test gate switched on? (Setting only; evaluateGate adds the GM check and the self-test.) */
export function settlementChainSettingOn(settings = () => globalThis.game?.settings) {
  try { return settings()?.get(SYSTEM, GATE_SETTING) === true; } catch { return false; }
}

/** The gate. Off, or self-test failed: `{ enabled:false }` and the caller must REFUSE the new operation (never fall back to the old path). */
export async function evaluateGate({ settings = () => game.settings, user = () => game.user, docs = foundryDocStore() } = {}) {
  let on = false;
  try { on = settings().get(SYSTEM, GATE_SETTING) === true; } catch { on = false; }
  if (!on) return { enabled: false, reason: 'gate-off' };
  if (user()?.isGM !== true) return { enabled: false, reason: 'not-a-gm' };
  const probe = await verifySlotUniqueness(docs, await docId('selftest-probe'));
  if (!probe.ok) return { enabled: false, reason: 'self-test-failed', probe };
  return { enabled: true, evidence: 'offline-or-single-client' };
}

export const LEASE_SETTING = 'wp23-settlement-lease';
/**
 * Lease record store for the executor fence: a hidden GM-only world setting (same record shape as equipment-executor-lease.js, which this reuses).
 * Exception note: this is a world-setting write, not actor data. Limits: no compare-and-swap; claim is write-then-read-back, so this NARROWS the stale-executor
 * window but does not give exactly-once by itself. The slot chain is the authority for exactly-once; the fence only stops a superseded executor's late actor write.
 */
export function settingLeaseStore({ settings = () => game.settings } = {}) {
  return {
    async read() { return settings().get(SYSTEM, LEASE_SETTING) ?? null; },
    async write(record) { await settings().set(SYSTEM, LEASE_SETTING, record); }
  };
}
