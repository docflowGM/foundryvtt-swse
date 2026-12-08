/**
 * Ledger continuity inspection (PKG-B1, owner ruling D-3). CONSERVATIVE by design: this module only READS the actor's TransactionEngine ledger and classifies what it
 * can PROVE; it never creates or restores credits by itself.
 *
 * Why it exists: Foundry has no multi-document transaction and no cross-client lock, so overlapping writers can (a) leave several physical ledger records for one logical
 * settlement, (b) overwrite each other's absolute balance (a lost update), or (c) lose a ledger record. These are different failure modes with different evidence:
 *
 *  - DUPLICATE RECORDS: several entries carry the same idempotencyKey (two clients both committed). Credits may have moved once (same stale base, same absolute target) or
 *    the records may describe different balances. Never auto-corrected; reported as evidence (INDETERMINATE).
 *  - LOST UPDATE (proven only by overlap): two or more settlements with DIFFERENT keys start from the SAME creditsBefore, and exactly one of them is the survivor (its creditsAfter is
 *    what the next entry or the current balance continues from). Then the others' deltas are absent from the balance. This is the only case offered as a correction candidate.
 *  - UNEXPLAINED GAP: the chain does not continue and no overlap proves why (a missing record, a non-ledger writer, a stale view). INDETERMINATE: the engine reports, the GM decides.
 *
 * Outcomes: CLEAN | NEEDS_RECONCILIATION (every break is a proven overlap with an identified survivor, no duplicates, no gaps) | INDETERMINATE (anything else, including an
 * unreadable ledger). A correction is never applied from this report alone: TransactionEngine.applyLedgerCorrection requires an authorized GM to confirm the exact group and amount.
 * Evidence lives in actor flags, so the classification is identical after a restart.
 *
 * Limits (post-merge acceptance, not provable offline): client clock skew can mis-order entries (this can only produce INDETERMINATE or a refused confirmation, never a silent
 * correction); an overwritten ledger record is indistinguishable from a gap and is reported INDETERMINATE.
 */
const SCOPE = 'foundryvtt-swse';
export const LEDGER_CORRECTION_KEY_PREFIX = 'ledger-correction:';
export const LEDGER_STATUS = Object.freeze({ CLEAN: 'CLEAN', NEEDS_RECONCILIATION: 'NEEDS_RECONCILIATION', INDETERMINATE: 'INDETERMINATE' });

const num = (v) => (v === null || v === undefined || v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null));
const isCorrection = (r) => typeof r?.idempotencyKey === 'string' && r.idempotencyKey.startsWith(LEDGER_CORRECTION_KEY_PREFIX);

function hash(text) { let h = 5381; for (const ch of String(text)) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return h.toString(16); }

/** Stable identity of an overlap group: the actor, the shared starting balance and the sorted record ids. */
export function overlapGroupId(actorId, base, ids) { return hash(`${actorId}|${base}|${[...ids].sort().join('+')}`); }
export function correctionKey(actorId, groupId) { return `${LEDGER_CORRECTION_KEY_PREFIX}${actorId}:${groupId}`; }

function byTime(a, b) {
  const dt = (num(a.createdAt) ?? 0) - (num(b.createdAt) ?? 0);
  if (dt !== 0) return dt;
  if (num(a.creditsAfter) === num(b.creditsBefore) && num(b.creditsAfter) !== num(a.creditsBefore)) return -1;
  if (num(b.creditsAfter) === num(a.creditsBefore) && num(a.creditsAfter) !== num(b.creditsBefore)) return 1;
  return String(a.id).localeCompare(String(b.id));
}

/** Every physical ledger record with a numeric before/after balance, oldest first; repair entries excluded. Records that cannot be read are counted, never guessed. */
export function readLedger(actor) {
  const raw = actor?.flags?.[SCOPE]?.transactions;
  if (raw === undefined || raw === null) return { records: [], unreadable: 0, readable: true };
  if (typeof raw !== 'object') return { records: [], unreadable: 1, readable: false };
  const records = []; let unreadable = 0;
  for (const r of Object.values(raw)) {
    if (!r || typeof r !== 'object' || num(r.creditsBefore) === null || num(r.creditsAfter) === null) { unreadable += 1; continue; }
    if (isCorrection(r)) continue;
    records.push(r);
  }
  return { records: records.sort(byTime), unreadable, readable: true };
}

/**
 * @returns {{status:string, reasons:string[], entries:number, duplicateKeyRecords:Array, overlapGroups:Array, unexplainedGaps:Array,
 *            currentCredits:number|null, lastCreditsAfter:number|null, resolvedGroups:string[]}}
 */
export function inspectLedgerContinuity(actor) {
  const { records, unreadable, readable } = readLedger(actor);
  const reasons = [];
  const currentCredits = num(actor?.system?.credits);
  const corrections = actor?.flags?.[SCOPE]?.transactions ? Object.values(actor.flags[SCOPE].transactions).filter(isCorrection) : [];
  const correctionKeys = new Set(corrections.map((c) => c.idempotencyKey));

  if (!readable) reasons.push('ledger unreadable');
  if (unreadable) reasons.push(`${unreadable} ledger record(s) lack a readable balance pair`);

  // Duplicate physical records for one logical settlement are evidence, never counted twice and never auto-corrected.
  const byKey = new Map();
  for (const r of records) if (typeof r.idempotencyKey === 'string' && r.idempotencyKey) (byKey.get(r.idempotencyKey) ?? byKey.set(r.idempotencyKey, []).get(r.idempotencyKey)).push(r);
  const duplicateKeyRecords = [...byKey.entries()].filter(([, list]) => list.length > 1).map(([key, list]) => ({ key, ids: list.map((r) => r.id), sameBalances: list.every((r) => num(r.creditsBefore) === num(list[0].creditsBefore) && num(r.creditsAfter) === num(list[0].creditsAfter)) }));
  if (duplicateKeyRecords.length) reasons.push(`${duplicateKeyRecords.length} idempotency key(s) have more than one ledger record`);
  const dropIds = new Set(duplicateKeyRecords.flatMap((d) => d.ids.slice(1)));
  const logical = records.filter((r) => !dropIds.has(r.id));

  // Overlap groups: different settlements starting from the SAME balance.
  const byBase = new Map();
  for (const r of logical) (byBase.get(num(r.creditsBefore)) ?? byBase.set(num(r.creditsBefore), []).get(num(r.creditsBefore))).push(r);
  const overlapGroups = []; const inGroup = new Set();
  for (const [base, list] of byBase) {
    if (list.length < 2) continue;
    const ids = list.map((r) => r.id);
    const groupId = overlapGroupId(actor?.id ?? '', base, ids);
    const continuesFrom = new Set(logical.filter((r) => !ids.includes(r.id)).map((r) => num(r.creditsBefore)));
    let survivors = list.filter((r) => continuesFrom.has(num(r.creditsAfter)));
    if (!survivors.length) survivors = list.filter((r) => num(r.creditsAfter) === currentCredits);
    const resolved = correctionKeys.has(correctionKey(actor?.id ?? '', groupId));
    const survivor = survivors.length === 1 ? survivors[0] : null;
    const lostDelta = survivor ? list.filter((r) => r.id !== survivor.id).reduce((sum, r) => sum + (num(r.creditsAfter) - num(r.creditsBefore)), 0) : null;
    list.forEach((r) => inGroup.add(r.id));
    overlapGroups.push({ groupId, base, ids, survivorId: survivor?.id ?? null, lostDelta, resolved, identified: survivor !== null });
    if (!survivor && !resolved) reasons.push(`overlap group ${groupId}: the surviving write cannot be identified`);
  }

  // Chain gaps not explained by an overlap group.
  const unexplainedGaps = [];
  const chain = logical.filter((r) => !inGroup.has(r.id));
  const tipSources = [...chain, ...overlapGroups.filter((g) => g.survivorId).map((g) => logical.find((r) => r.id === g.survivorId))].filter(Boolean).sort(byTime);
  for (let i = 1; i < tipSources.length; i++) {
    const prev = tipSources[i - 1], cur = tipSources[i];
    if (num(prev.creditsAfter) !== num(cur.creditsBefore)) unexplainedGaps.push({ id: cur.id, previousId: prev.id, expectedBefore: num(prev.creditsAfter), actualBefore: num(cur.creditsBefore) });
  }
  if (unexplainedGaps.length) reasons.push(`${unexplainedGaps.length} chain gap(s) with no proven cause (missing record, non-ledger writer or stale view)`);

  const last = tipSources.at(-1) ?? null;
  const lastCreditsAfter = last ? num(last.creditsAfter) : null;
  // Repair entries recorded by confirmed GM corrections legitimately move the balance away from the last original entry.
  const correctionTotal = corrections.reduce((sum, c) => sum + (num(c.amount) ?? 0), 0);
  const expectedCurrent = lastCreditsAfter === null ? null : lastCreditsAfter + correctionTotal;
  if (last && currentCredits !== expectedCurrent) reasons.push(`balance ${currentCredits} differs from the ledger-implied balance ${expectedCurrent}`);

  const open = overlapGroups.filter((g) => !g.resolved);
  let status;
  if (reasons.length) status = LEDGER_STATUS.INDETERMINATE;
  else if (open.length) status = LEDGER_STATUS.NEEDS_RECONCILIATION;
  else status = LEDGER_STATUS.CLEAN;
  return { status, reasons, entries: records.length, duplicateKeyRecords, overlapGroups, unexplainedGaps, currentCredits, lastCreditsAfter, resolvedGroups: overlapGroups.filter((g) => g.resolved).map((g) => g.groupId) };
}
