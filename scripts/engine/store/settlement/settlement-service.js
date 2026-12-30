/**
 * WP-23 settlement service: the only entry to the slot chain. Called by TransactionEngine.executeSettlementOperation (the existing credit/XP authority).
 * Gate off or self-test failed => REFUSED. There is no fallback to the old write path: a caller that wants the old behavior calls the old API explicitly.
 */
import { applyOperation, healPool, STATUS } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/slot-chain.js';
import { foundryDocStore, foundryActorPort, evaluateGate, settlementChainSettingOn, settingLeaseStore } from '/systems/foundryvtt-swse/scripts/engine/store/settlement/foundry-adapters.js';
import { claimLease, leaseFence } from '/systems/foundryvtt-swse/scripts/engine/equipment/equipment-executor-lease.js';

/** One id per browser page load: two tabs of one GM are two executors. */
export const PAGE_SESSION_ID = `s${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;

export const REFUSED = 'REFUSED';

/** Claim (or renew) the executor lease and return a fence bound to its epoch. Fails closed: no lease, no operation. */
async function acquireFence(deps, user) {
  const me = { userId: user.id, sessionId: deps.sessionId ?? PAGE_SESSION_ID };
  if (deps.fence) return { ok: true, fence: deps.fence, me }; // tests may inject a fence
  const store = deps.leaseStore ?? settingLeaseStore();
  const now = deps.now ?? (() => Date.now());
  const claim = await claimLease(store, me, { now: now(), isGm: user.isGM === true });
  if (!claim.claimed) return { ok: false, reason: claim.reason };
  return { ok: true, fence: leaseFence(store, me, claim.epoch, now), me };
}

export async function executeSettlementOperation(input = {}, deps = {}) {
  const gate = await (deps.evaluateGate ?? evaluateGate)(deps.gateDeps);
  if (!gate.enabled) return { status: REFUSED, reason: gate.reason, error: `Settlement chain unavailable (${gate.reason}); nothing was changed.` };

  const user = deps.user?.() ?? globalThis.game?.user;
  // Authority comes from the authenticated user, never from caller-supplied flags.
  if (user?.isGM !== true) return { status: REFUSED, reason: 'not-a-gm', error: 'Only a GM may issue a settlement operation.' };
  const op = {
    ...input,
    requester: { userId: user.id, role: 'GM', source: input.source ?? 'gm-tool' },
    executor: { userId: user.id, sessionId: deps.sessionId ?? PAGE_SESSION_ID }
  };
  const lease = await acquireFence(deps, user);
  if (!lease.ok) return { status: REFUSED, reason: lease.reason, error: `Settlement executor lease not held (${lease.reason}); another GM client may be executing. Nothing was changed.` };
  const ctx = {
    docs: deps.docs ?? foundryDocStore(),
    port: deps.port ?? foundryActorPort(),
    fence: lease.fence, // re-checked immediately before every actor write by the chain
    now: deps.now ?? (() => Date.now()),
    sleep: deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))
  };
  try {
    return { ...(await applyOperation(ctx, op)), evidence: gate.evidence };
  } catch (error) {
    // An unknown failure is never reported as an ordinary failure a caller could safely retry blindly: the operation id makes the retry safe, say so.
    return { status: STATUS.INDETERMINATE, operationId: op.operationId, error: error?.message ?? String(error), retrySafe: true };
  }
}

export async function healSettlementPool(actorId, pool, deps = {}) {
  const user = deps.user?.() ?? globalThis.game?.user;
  if (user?.isGM !== true) return { status: REFUSED, reason: 'not-a-gm' };
  const lease = await acquireFence(deps, user);
  if (!lease.ok) return { status: REFUSED, reason: lease.reason };
  const ctx = { docs: deps.docs ?? foundryDocStore(), port: deps.port ?? foundryActorPort(), fence: lease.fence, now: () => Date.now(), sleep: async () => {} };
  return healPool(ctx, actorId, pool);
}

/** GM-driven credit contexts that move to the chain when the test gate is on. Player purchase contexts stay on the existing path (players cannot create world documents; WP-41). */
export const CHAIN_CREDIT_CONTEXTS = Object.freeze(['gm-credit-adjustment', 'store-rollback-reconciliation', 'sheet-credit-adjustment', 'holonet-job-payout']);
export const chainRequiredForCreditContext = (transactionContext) => CHAIN_CREDIT_CONTEXTS.includes(transactionContext) && settlementChainSettingOn();

const newOpId = (prefix, id) => `${prefix}:${id}:${globalThis.foundry?.utils?.randomID?.(16) ?? Math.random().toString(36).slice(2, 18)}`;

/** executeCreditAdjustment-shaped result over the chain. Never falls back to the old write path. */
export async function executeChainedCreditAdjustment({ actor, amount, reason = '', transactionContext, audit = {}, idempotencyKey = null, source = 'TransactionEngine.executeCreditAdjustment' }, deps = {}) {
  const r = await executeSettlementOperation({
    operationId: idempotencyKey ?? newOpId('credit', actor.id), actorId: actor.id, pool: 'credits', kind: 'DELTA', amount, reason, source,
    audit: { context: transactionContext, reason, source, ...audit }
  }, deps);
  const base = { transactionId: r.operationId ? `tx_chain_${String(r.operationId).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80)}` : null, chained: true };
  if (r.status === 'APPLIED') return { success: true, ...base, error: null, creditsBefore: r.before, creditsAfter: r.after, amount: r.applied, requested: r.requested, shortfall: r.shortfall };
  if (r.status === 'DUPLICATE') return { success: true, ...base, error: null, duplicate: true, ...(r.result ? { creditsBefore: r.result.before, creditsAfter: r.result.after, amount: r.result.applied } : {}) };
  if (r.status === 'REJECTED') return { success: false, ...base, error: r.message ?? `Credit adjustment rejected (${r.reason})`, rejected: r.reason };
  if (r.status === REFUSED) return { success: false, ...base, refused: true, error: r.error };
  if (r.status === 'INDETERMINATE') return { success: false, ...base, indeterminate: true, retrySafe: true, error: r.error };
  return { success: false, ...base, error: r.error ?? `Credit adjustment not applied (${r.status})` };
}

/** applyXP-shaped result over the chain (DELTA, never negative). Returns null on failure like applyXP. */
export async function executeChainedXpAward({ actor, amount, idempotencyKey = null, reason = '', source = 'xp-engine.applyXP' }, deps = {}) {
  const r = await executeSettlementOperation({ operationId: idempotencyKey ?? newOpId('xp', actor.id), actorId: actor.id, pool: 'xp', kind: 'DELTA', amount, reason, source }, deps);
  if (r.status === 'APPLIED') return { applied: true, after: r.after, before: r.before, slot: r.slot, chained: true };
  if (r.status === 'DUPLICATE') return { applied: false, duplicate: true, after: r.result?.after ?? null, chained: true };
  globalThis.ui?.notifications?.warn?.(`XP award not applied: ${r.error ?? r.message ?? r.status}`);
  return null;
}

/**
 * Read-only: every settlement operation record that links to a job, read back from the persisted journal (never from a handler's return value). GM only: the journal
 * documents are ownership NONE, so a player gets an empty list. No writes.
 */
export function readJobSettlementEvidence(jobId, deps = {}) {
  const user = deps.user?.() ?? globalThis.game?.user;
  if (user?.isGM !== true || !jobId) return [];
  const docs = deps.journal?.() ?? globalThis.game?.journal?.contents ?? [];
  const out = [];
  for (const doc of docs) {
    const rec = doc?.flags?.['foundryvtt-swse']?.settlement;
    if (rec?.type === 'op' && rec.linksTo?.jobId === jobId) out.push({ operationId: rec.operationId, state: rec.state, kind: rec.kind, actorId: rec.actorId, pool: rec.pool, result: rec.result ?? null, linksTo: rec.linksTo, reason: rec.reason ?? '', requester: rec.requester ?? null });
  }
  return out;
}
