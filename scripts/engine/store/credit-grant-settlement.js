/**
 * Progression credit settlement (PKG-D1 / PKG-D2, owner ruling D-3).
 *
 * Progression never writes the credit balance in its mutation plan. The plan commits every NON-currency change; the credit grant is a SEPARATE, idempotent
 * TransactionEngine operation that runs after it. A durable record on the actor tracks that settlement so it survives a crash between the two stages:
 *
 *   flags.foundryvtt-swse.progressionCreditSettlements[grantId] = { grantId, status, amount, mode, sessionId, ... }
 *   status: PENDING -> COMPLETED | FAILED | INDETERMINATE   (NONE = no record: the session granted no credits)
 *
 * The record is written inside the SAME plan as the non-currency finalization (PENDING), so "finalized but never settled" is always visible and resumable.
 * grantId doubles as the TransactionEngine idempotency key: re-running settlement (retry, second client, resumed after reload) pays at most once.
 * This is not a multi-document atomic commit: between the two stages the actor is finalized with a PENDING grant; resume closes that window.
 */
import { TransactionEngine } from '/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js';
import { ActorEngine } from '/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js';

export const CREDIT_SETTLEMENT_STATUS = Object.freeze({ NONE: 'NONE', PENDING: 'PENDING', COMPLETED: 'COMPLETED', FAILED: 'FAILED', INDETERMINATE: 'INDETERMINATE' });
export const PROGRESSION_CREDIT_CONTEXT = 'progression-credit-grant';
const RECORD_ROOT = 'flags.foundryvtt-swse.progressionCreditSettlements';

/** A durable, unique finalization identity. Never a shared fallback: two distinct finalizations must never share an idempotency key. */
export function newFinalizationId() {
  const rnd = globalThis.foundry?.utils?.randomID?.(16) ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `fin-${rnd}`;
}
const isUsableId = (v) => typeof v === 'string' && v.trim() !== '' && v !== 'unknown';
export function creditGrantId(actorId, mode, sessionId) {
  if (!isUsableId(actorId) || !isUsableId(mode) || !isUsableId(sessionId)) throw new Error('creditGrantId requires a real actor id, mode and finalization id (no shared fallback)');
  return `progression-credit:${actorId}:${mode}:${sessionId}`;
}
export function creditSettlementRecords(actor) { return actor?.flags?.['foundryvtt-swse']?.progressionCreditSettlements ?? {}; }
const recordPath = (grantId) => `${RECORD_ROOT}.${String(grantId).replace(/\./g, '_')}`;
const recordKey = (grantId) => String(grantId).replace(/\./g, '_');

/**
 * Lifts the balance write out of a compiled plan. Mutates `set` (removes `system.credits`) and returns the settlement descriptor, or null when the plan grants nothing.
 * The amount is the delta between the compiled target balance and the balance the plan was compiled against; it is recorded so a replay never recomputes it.
 */
export function extractCreditSettlement(actor, set, { mode, sessionId } = {}) {
  if (!set || !Object.prototype.hasOwnProperty.call(set, 'system.credits')) return null;
  const target = Math.max(0, Math.floor(Number(set['system.credits']) || 0));
  delete set['system.credits'];
  const before = Math.max(0, Math.floor(Number(actor?.system?.credits ?? 0) || 0));
  const amount = target - before;
  if (amount === 0) return null;
  // A session without a usable id gets a generated unique one, stored in the record (committed with the plan) so every retry of THIS grant reuses it.
  const finalizationId = isUsableId(sessionId) ? sessionId : newFinalizationId();
  const grantId = creditGrantId(actor?.id, mode, finalizationId);
  const record = { grantId, status: CREDIT_SETTLEMENT_STATUS.PENDING, amount, targetBalance: target, balanceAtCompile: before, mode, sessionId: finalizationId, generatedId: !isUsableId(sessionId) || undefined, createdAt: Date.now(), attempts: 0 };
  set[recordPath(grantId)] = record;
  return record;
}

async function writeRecord(actor, record, patch) {
  const next = { ...record, ...patch, updatedAt: Date.now() };
  await ActorEngine.applyMutationPlan(actor, { set: { [recordPath(record.grantId)]: next } }, { validate: false, rederive: false, source: 'ProgressionCreditSettlement.record' });
  return next;
}

/**
 * Single-flight per grant (shakedown 2026-12-22, "Credit adjustment already in progress" during chargen): the finalizer settles the grant while the sheet's
 * render hook (surfaceCreditSettlements) sees the still-PENDING record and starts a second settlement of the SAME grant. TransactionEngine's same-client lock
 * refused the second call, and that refusal was recorded as FAILED, possibly over the COMPLETED record the first call had just written (a false warning;
 * idempotency already prevented a double payment). Concurrent requests for one grant now share the one in-flight settlement.
 */
const inFlightSettlements = new Map();
const flightKey = (actor, grantId) => `${actor?.id ?? '?'}:${grantId}`;
export function isProgressionCreditSettlementInFlight(actor, grantId) { return inFlightSettlements.has(flightKey(actor, grantId)); }

/**
 * Runs (or resumes) the settlement for one grant. Safe to call repeatedly: TransactionEngine dedupes on grantId, and concurrent calls for the same grant
 * share one in-flight settlement. Never throws; the outcome is in the record and the returned status. INDETERMINATE and reconciliation-held outcomes are
 * NOT retried automatically.
 */
export function settleProgressionCredits(actor, grantIdOrRecord, options = {}) {
  const grantId = typeof grantIdOrRecord === 'string' ? grantIdOrRecord : grantIdOrRecord?.grantId;
  const key = flightKey(actor, grantId);
  const existing = inFlightSettlements.get(key);
  if (existing) return existing;
  const flight = settleOnce(actor, grantIdOrRecord, options).finally(() => inFlightSettlements.delete(key));
  inFlightSettlements.set(key, flight);
  return flight;
}

async function settleOnce(actor, grantIdOrRecord, { user = globalThis.game?.user } = {}) {
  const grantId = typeof grantIdOrRecord === 'string' ? grantIdOrRecord : grantIdOrRecord?.grantId;
  const record = creditSettlementRecords(actor)[recordKey(grantId)] ?? (typeof grantIdOrRecord === 'object' ? grantIdOrRecord : null);
  if (!record) return { status: CREDIT_SETTLEMENT_STATUS.NONE };
  if (record.status === CREDIT_SETTLEMENT_STATUS.COMPLETED) return { status: record.status, record };
  if (record.status === CREDIT_SETTLEMENT_STATUS.INDETERMINATE) return { status: record.status, record, blocked: 'indeterminate outcome requires GM reconciliation' };

  let result;
  try {
    result = await TransactionEngine.executeCreditAdjustment({
      actor,
      amount: record.amount,
      reason: `Progression credits (${record.mode ?? 'progression'})`,
      transactionContext: PROGRESSION_CREDIT_CONTEXT,
      idempotencyKey: record.grantId,
      audit: { sessionId: record.sessionId, mode: record.mode, requestedBy: user?.id ?? null }
    }, { source: 'ProgressionCreditSettlement' });
  } catch (error) {
    result = { success: false, indeterminate: true, error: error?.message ?? String(error) };
  }

  let status;
  if (result?.success) status = CREDIT_SETTLEMENT_STATUS.COMPLETED;
  else if (result?.indeterminate || result?.rollbackFailed || result?.reconcileRequired) status = CREDIT_SETTLEMENT_STATUS.INDETERMINATE;
  else status = CREDIT_SETTLEMENT_STATUS.FAILED;   // definitive: nothing was paid; resumable
  if (result?.success && result.reconcileRequired) status = CREDIT_SETTLEMENT_STATUS.INDETERMINATE;   // paid, but the committed state could not be confirmed

  let saved = record;
  try {
    saved = await writeRecord(actor, record, { status, attempts: (record.attempts ?? 0) + 1, lastError: result?.success ? null : (result?.error ?? null), transactionId: result?.transactionId ?? null, reconciliationRequired: result?.reconciliationRequired === true || undefined });
  } catch (_err) { /* the TransactionEngine ledger (keyed by grantId) remains the authority; the record is rewritten on the next resume */ }
  return { status, record: saved, result };
}

/** Resumes every PENDING or FAILED settlement on the actor (e.g. on sheet open or by a GM). INDETERMINATE and COMPLETED records are left alone. */
export async function resumePendingProgressionCredits(actor, options = {}) {
  const out = [];
  for (const record of Object.values(creditSettlementRecords(actor))) {
    if (record?.status === CREDIT_SETTLEMENT_STATUS.PENDING || record?.status === CREDIT_SETTLEMENT_STATUS.FAILED) out.push(await settleProgressionCredits(actor, record, options));
  }
  return out;
}

/**
 * Direct grant for flows that are not progression-plan finalizations (e.g. follower materialization): commits the PENDING record first, then settles.
 * `target` is the exact wallet the flow wants; the delta against the current balance is what settles.
 */
export async function grantExactWallet(actor, target, { mode, finalizationId = null } = {}) {
  const set = { 'system.credits': target };
  const record = extractCreditSettlement(actor, set, { mode, sessionId: finalizationId });
  if (!record) return { status: CREDIT_SETTLEMENT_STATUS.NONE };
  await ActorEngine.applyMutationPlan(actor, { set }, { validate: false, rederive: false, source: 'ProgressionCreditSettlement.record' });
  return settleProgressionCredits(actor, record);
}

const announced = new Set();
/**
 * Visible recovery entry point (V2 sheet render): a finalized character with an unsettled grant is never silent. PENDING/FAILED grants are resumed once per session
 * (idempotent; no re-finalization); INDETERMINATE grants are only REPORTED (never retried) until a GM reconciles the wallet.
 */
export async function surfaceCreditSettlements(actor, { user = globalThis.game?.user, notify = globalThis.ui?.notifications } = {}) {
  if (!actor || !(user?.isGM || actor.isOwner)) return [];
  const out = [];
  for (const record of Object.values(creditSettlementRecords(actor))) {
    if (!record || record.status === CREDIT_SETTLEMENT_STATUS.COMPLETED) continue;
    // The finalizer (or another caller) is settling this grant right now and reports its own outcome: do not start, await or announce a second one.
    if (isProgressionCreditSettlementInFlight(actor, record.grantId)) continue;
    const tag = `${actor.id}:${record.grantId}:${record.status}`;
    if (record.status === CREDIT_SETTLEMENT_STATUS.INDETERMINATE) {
      if (!announced.has(tag)) { announced.add(tag); notify?.warn?.(`${actor.name}: a progression credit grant (${record.amount} cr) has an indeterminate outcome and was NOT retried. A GM must review the wallet ledger.`); }
      out.push({ status: record.status, record });
      continue;
    }
    if (announced.has(tag)) continue;
    announced.add(tag);
    const result = await settleProgressionCredits(actor, record, { user });
    if (result.status === CREDIT_SETTLEMENT_STATUS.COMPLETED) notify?.info?.(`${actor.name}: the pending progression credit grant (${record.amount} cr) has been settled.`);
    else notify?.warn?.(`${actor.name}: a progression credit grant (${record.amount} cr) is ${result.status}. ${result.record?.lastError ?? ''}`.trim());
    out.push(result);
  }
  return out;
}

let recoveryRegistered = false;
export function registerProgressionCreditRecovery() {
  if (recoveryRegistered) return;
  recoveryRegistered = true;
  globalThis.Hooks?.on?.('renderSWSEV2CharacterSheet', (app) => { void surfaceCreditSettlements(app?.actor ?? app?.document); });
}
