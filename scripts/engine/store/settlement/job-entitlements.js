/**
 * WP-23 job entitlement lines (pure). Owner rulings 2026-12-29 (FC-063, D1 to D3), design section 6c of
 * docs/audits/proposed-amendment-wp23-transaction-integrity.md.
 *
 * An ENTITLEMENT LINE is one recipient and one reward type inside one job's reward package. Its operation id IS its identity: the same line can only be applied once
 * (the slot chain refuses a second application of the same operation id). Three distinct operations:
 *   original payout   completes the authorized lines of the package
 *   missed recipient  completes an UNSETTLED line that is already in the package (same identity, so it can never pay twice)
 *   supplemental      a NEW, explicitly authorized award to anyone (new identity, linked to the job; the package is never modified)
 *   correction        a separate negative CORRECTION linked to a line; never edits or replays the original
 * Job state is DERIVED from persisted operation evidence, never from a handler's return value or a client variable.
 * No Foundry globals; no writes. The caller feeds the operations to TransactionEngine.executeSettlementOperation.
 */

export const REWARD_TYPES = Object.freeze(['credits', 'xp']);
export const LINE_STATE = Object.freeze({ PENDING: 'PENDING', CLAIMED: 'CLAIMED', SETTLED: 'SETTLED', NEEDS_GM: 'NEEDS_GM', LEGACY_SETTLED: 'LEGACY_SETTLED', LEGACY_UNVERIFIED_RECIPIENTS: 'LEGACY_UNVERIFIED_RECIPIENTS' });
export const JOB_STATE = Object.freeze({ UNPAID: 'unpaid', PARTIALLY_PAID: 'partially-paid', PAID: 'paid', NEEDS_GM: 'needs-gm' });
export const CORRECTION_UI = Object.freeze({ APPLIED: 'correction-applied', PARTIAL: 'partially-applied-shortfall', AWAITING: 'awaiting-gm-reconciliation' });

const req = (v, name) => { if (v === undefined || v === null || String(v).trim() === '') throw new Error(`${name} is required`); return String(v); };
const poolOf = (type) => { if (!REWARD_TYPES.includes(type)) throw new Error(`reward type must be one of ${REWARD_TYPES.join(', ')}`); return type; };

export const originalLineId = (jobId, actorId, type) => `job:${req(jobId, 'jobId')}:orig:${req(actorId, 'actorId')}:${poolOf(type)}`;
export const supplementalLineId = (jobId, actorId, type, operationId) => `job:${req(jobId, 'jobId')}:supp:${req(actorId, 'actorId')}:${poolOf(type)}:${req(operationId, 'operationId')}`;
export const correctionOperationId = (jobId, operationId) => `job:${req(jobId, 'jobId')}:corr:${req(operationId, 'operationId')}`;

/** The authorized package: lines[] = { actorId, type, amount } fixed when the package was approved. Returns line descriptors with their ids. */
export function packageLines(jobId, authorized = []) {
  const seen = new Set();
  return authorized.map((l) => {
    const type = poolOf(l.type);
    const amount = Math.floor(Number(l.amount));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error(`line amount for ${l.actorId}/${type} must be a positive integer`);
    const id = originalLineId(jobId, l.actorId, type);
    if (seen.has(id)) throw new Error(`duplicate line ${id}`);
    seen.add(id);
    return { id, kind: 'original', jobId, actorId: l.actorId, type, amount };
  });
}

const opBase = (line, extra) => ({ actorId: line.actorId, pool: line.type, linksTo: { jobId: line.jobId, line: line.id, kind: line.kind }, ...extra });

/** Original payout / missed-recipient completion: the SAME identity as the package line. Applying it twice is impossible by construction. */
export function operationForLine(line, { reason = '' } = {}) {
  return opBase(line, { operationId: line.id, kind: 'DELTA', amount: line.amount, reason, audit: { context: 'gm-credit-adjustment', reason: reason || `Job ${line.jobId} ${line.type} payout`, source: 'job-payout' } });
}

/** Missed recipient: only a line already in the package can be completed this way. Anyone else needs a supplemental award (D3). */
export function planMissedPayment({ jobId, packageLinesList, recipientActorId, type }) {
  const line = packageLinesList.find((l) => l.actorId === recipientActorId && l.type === type);
  if (!line) return { ok: false, code: 'NOT_IN_PACKAGE', error: 'This recipient was not in the original reward package. A missed-recipient payment can only complete an authorized entitlement; issue a separate, explicitly authorized supplemental award instead.' };
  return { ok: true, line, operation: operationForLine(line) };
}

/** Supplemental award: a NEW immutable identity linked to the job; requires explicit authorization (GM, reason). The original package is never touched. */
export function planSupplementalAward({ jobId, recipientActorId, type, amount, operationId, authorization }) {
  const amt = Math.floor(Number(amount));
  if (!Number.isFinite(amt) || amt <= 0) return { ok: false, code: 'INVALID_AMOUNT', error: 'amount must be a positive integer' };
  if (!authorization?.gmUserId || !String(authorization?.reason ?? '').trim()) return { ok: false, code: 'NOT_AUTHORIZED', error: 'A supplemental award needs the authorizing GM and a reason; a previous settlement is not authorization.' };
  const id = supplementalLineId(jobId, recipientActorId, type, operationId);
  const line = { id, kind: 'supplemental', jobId, actorId: recipientActorId, type, amount: amt };
  return { ok: true, line, operation: opBase(line, { operationId: id, kind: 'DELTA', amount: amt, reason: authorization.reason,
    audit: { context: 'gm-credit-adjustment', reason: authorization.reason, source: 'job-supplemental', authorizedBy: authorization.gmUserId } }) };
}

/** Correction: separate, linked to the corrected line, removal only (an addition is a supplemental award). Identity is the operation id, never the amount. */
export function planCorrection({ jobId, line, amount, operationId, reason }) {
  const amt = Math.floor(Number(amount));
  if (!Number.isFinite(amt) || amt >= 0) return { ok: false, code: 'INVALID_AMOUNT', error: 'a correction removes an amount; give a negative integer (an addition is a supplemental award)' };
  if (!String(reason ?? '').trim()) return { ok: false, code: 'REASON_REQUIRED', error: 'a correction needs a reason' };
  const id = correctionOperationId(jobId, operationId);
  return { ok: true, operation: { operationId: id, actorId: line.actorId, pool: line.type, kind: 'CORRECTION', amount: amt, reason,
    linksTo: { jobId, line: line.id, kind: 'correction' }, audit: { context: 'gm-credit-adjustment', reason, source: 'job-correction', corrects: line.id } } };
}

/** Evidence: a Map or object operationId -> persisted operation record ({ state, result }) read back from the world documents (never optimistic client state). */
const evidenceOf = (evidence, id) => (evidence instanceof Map ? evidence.get(id) : evidence?.[id]) ?? null;

export function deriveLineState(line, evidence, legacyByLine = {}) {
  if (legacyByLine[line.id]) return legacyByLine[line.id];
  const rec = evidenceOf(evidence, line.id);
  if (!rec) return LINE_STATE.PENDING;
  if (rec.state === 'SETTLED') return LINE_STATE.SETTLED;
  if (rec.state === 'CLAIMED') return LINE_STATE.CLAIMED;
  return LINE_STATE.NEEDS_GM; // REJECTED or anything unrecognized needs a GM, never silently "unpaid"
}

/** Job Paid is DERIVED: every authorized (original) line settled. Some settled, some not = partially-paid. A line needing a GM = needs-gm. */
export function deriveJobState(lines, evidence, legacyByLine = {}) {
  const orig = lines.filter((l) => l.kind === 'original');
  if (!orig.length) return JOB_STATE.UNPAID;
  const states = orig.map((l) => deriveLineState(l, evidence, legacyByLine));
  const done = (s) => s === LINE_STATE.SETTLED || s === LINE_STATE.LEGACY_SETTLED;
  if (states.some((s) => s === LINE_STATE.NEEDS_GM || s === LINE_STATE.LEGACY_UNVERIFIED_RECIPIENTS)) return JOB_STATE.NEEDS_GM;
  if (states.every(done)) return JOB_STATE.PAID;
  if (states.some(done) || states.some((s) => s === LINE_STATE.CLAIMED)) return JOB_STATE.PARTIALLY_PAID;
  return JOB_STATE.UNPAID;
}

/**
 * Non-destructive import of settlements recorded under PR 1302 (rewardSettlement.history/types, status paid). History entries that NAME recipients become
 * LEGACY_SETTLED lines; a type settled without recipient detail becomes ONE LEGACY_UNVERIFIED_RECIPIENTS marker that blocks repeat AND supplemental payouts until a
 * GM verifies from evidence. Never infers recipients from current balances. The old fields are only read.
 */
export function importLegacySettlement(job = {}) {
  const rs = job.rewardSettlement ?? {};
  const out = { settledLines: {}, unverifiedTypes: [] };
  for (const type of REWARD_TYPES) {
    const entries = (rs.history ?? []).filter((e) => e?.type === type);
    const named = new Set();
    for (const e of entries) for (const a of [].concat(e.recipientActorIds ?? e.recipientActorId ?? [])) named.add(String(a)); // 1302 history entries carry recipientActorIds
    for (const a of named) out.settledLines[originalLineId(job.id ?? job.threadId, a, type)] = LINE_STATE.LEGACY_SETTLED;
    const typeSettled = Boolean(rs.types?.[type]) || (job.status === 'paid' && entries.length > 0);
    if (typeSettled && named.size === 0) out.unverifiedTypes.push(type);
  }
  return out;
}

/** Correction display state from the persisted operation record and slot result only. Presentation reads this; it calculates nothing. */
export function correctionUiState(record) {
  if (!record) return CORRECTION_UI.AWAITING;
  if (record.state === 'SETTLED' && record.result) {
    return Number(record.result.shortfall) > 0 ? CORRECTION_UI.PARTIAL : CORRECTION_UI.APPLIED;
  }
  return CORRECTION_UI.AWAITING; // CLAIMED, REJECTED, indeterminate or missing evidence: never shown as finished
}

/** XP warning: pure; thresholds are passed in (the progression tables are not changed or read here). */
export function xpBelowLevelThreshold(totalXp, currentLevel, thresholds) {
  const need = thresholds?.[currentLevel];
  return Number.isFinite(need) && Number(totalXp) < need ? { below: true, needed: need, total: Number(totalXp) } : { below: false };
}

export default { packageLines, operationForLine, planMissedPayment, planSupplementalAward, planCorrection, deriveJobState, deriveLineState, importLegacySettlement, correctionUiState, xpBelowLevelThreshold };
