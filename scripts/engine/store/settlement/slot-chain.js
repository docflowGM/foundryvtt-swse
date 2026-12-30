/**
 * WP-23 settlement slot chain (design: docs/audits/proposed-amendment-wp23-transaction-integrity.md, sections 4.1, 4.2, 4.2a, 4.5).
 *
 * Foundry has no compare-and-set on an actor and no cross-client lock. The one atomic primitive this module relies on is ASSUMED, not established:
 * creating a world document with an explicit id succeeds for exactly one creator, and every other creator is refused by the SERVER (probe PX-1).
 * `verifySlotUniqueness` checks that assumption at runtime; the gate fails closed when it does not hold.
 *
 * Per (actor, pool) the chain is a sequence of immutable slots n = 1, 2, 3 ... Slot n+1 can be created by exactly one writer. The actor carries a cache of the
 * chain head, `{ seq, balance }`, written in ONE actor update, so a client's local copy always holds a consistent pair. The chain is the authority; the actor
 * fields are a cache that any client repairs from the chain (`healPool`, and the catch-up walk at the start of every operation).
 *
 * Operation record: one immutable-identity document per operation id (an entitlement, a correction, a supplemental award). Its creation is the exclusion event
 * for "this operation id was already claimed". A different operation with the same amounts is a different operation; identity is the operation id only.
 *
 * What this module does NOT claim: atomicity across documents, or that a stale executor cannot momentarily write an old cache value. A late stale write is made
 * harmless (repaired from the chain) and reported by the caller as FAILURE DETECTED AND RECOVERED, never as exclusion. Nothing here has run in Foundry.
 *
 * Environment: pure. No Foundry globals. Documents, the actor and the executor fence are injected (`ctx`).
 */

export const CHAIN_SCHEMA_VERSION = 1;
export const OP_KINDS = Object.freeze(['DELTA', 'SET', 'CORRECTION']);
export const POOL_NAMES = Object.freeze(['credits', 'xp']);
export const OP_STATE = Object.freeze({ CLAIMED: 'CLAIMED', SETTLED: 'SETTLED', REJECTED: 'REJECTED' });
export const STATUS = Object.freeze({
  APPLIED: 'APPLIED', DUPLICATE: 'DUPLICATE', REJECTED: 'REJECTED', ID_REUSED: 'ID_REUSED', STALE_EXECUTOR: 'STALE_EXECUTOR',
  CONTENTION: 'CONTENTION_EXHAUSTED', INDETERMINATE: 'INDETERMINATE', INVALID: 'INVALID'
});
const MAX_WALK = 200;

const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** Foundry document ids are 16 alphanumeric characters. SHA-256 of the key, first 11 bytes (88 bits) in base 62. */
export async function docId(...parts) {
  const bytes = new TextEncoder().encode(parts.map(String).join('\u0001'));
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  let n = 0n;
  for (let i = 0; i < 11; i++) n = (n << 8n) | BigInt(digest[i]);
  let out = '';
  for (let i = 0; i < 16; i++) { out = B62[Number(n % 62n)] + out; n /= 62n; }
  return out;
}
export const slotDocId = (actorId, pool, n) => docId('slot', actorId, pool, n);
export const opDocId = (operationId) => docId('op', operationId);

const isInt = (v) => Number.isInteger(v);
const canonical = (o) => JSON.stringify(Object.keys(o).sort().reduce((a, k) => { if (o[k] !== undefined) a[k] = o[k]; return a; }, {}));

export function validateOperation(op) {
  const bad = (error) => ({ ok: false, error });
  if (!op || typeof op !== 'object') return bad('operation required');
  if (typeof op.operationId !== 'string' || !op.operationId.trim() || op.operationId.length > 200) return bad('operationId must be a non-empty string of at most 200 characters');
  if (!op.actorId || typeof op.actorId !== 'string') return bad('actorId required');
  if (!POOL_NAMES.includes(op.pool)) return bad(`pool must be one of ${POOL_NAMES.join(', ')}`);
  if (!OP_KINDS.includes(op.kind)) return bad(`kind must be one of ${OP_KINDS.join(', ')}`);
  if (op.kind === 'SET') {
    if (!isInt(op.target) || op.target < 0) return bad('SET needs an integer target >= 0');
    if (!op.expected || !isInt(op.expected.seq) || !isInt(op.expected.balance)) return bad('SET needs expected { seq, balance } (what the GM saw)');
  } else if (!isInt(op.amount) || op.amount === 0) return bad(`${op.kind} needs a non-zero integer amount`);
  if (op.kind === 'CORRECTION' && op.amount > 0) return bad('a CORRECTION removes an amount; use a negative amount (an addition is a DELTA)');
  if (!op.requester?.userId) return bad('requester { userId } is required (the authenticated user, captured before the claim)');
  if (!op.executor?.userId || !op.executor?.sessionId) return bad('executor { userId, sessionId } is required');
  return { ok: true };
}
export const operationFingerprint = (op) => canonical({
  actorId: op.actorId, pool: op.pool, kind: op.kind, amount: op.amount, target: op.target, expected: op.expected ? canonical(op.expected) : undefined, links: op.linksTo
});

/** Pure outcome calculation against the balance the writer is about to base a slot on. */
export function computeOutcome(op, state, drift = null) {
  const balance = state.balance;
  if (op.kind === 'DELTA') {
    if (balance + op.amount < 0) return { reject: 'INSUFFICIENT', message: `would take the ${op.pool} balance below zero (have ${balance}, change ${op.amount})` };
    return { requested: op.amount, applied: op.amount, shortfall: 0, after: balance + op.amount };
  }
  if (op.kind === 'CORRECTION') {
    const requested = -op.amount;
    const removed = Math.min(balance, requested);
    return { requested: op.amount, applied: -removed, shortfall: requested - removed, after: balance - removed };
  }
  // SET: an absolute assignment rejects a stale assumption; it never overwrites an intervening change.
  if (drift || op.expected.seq !== state.seq || op.expected.balance !== balance) {
    return { reject: 'CONFLICT', message: 'the value changed since it was read', current: { seq: state.seq, balance }, ...(drift ? { drift } : {}) };
  }
  return { requested: op.target - balance, applied: op.target - balance, shortfall: 0, after: op.target };
}

/**
 * ctx = {
 *   docs: { create(id, record) -> { created: boolean }, read(id) -> record|null, update(id, record) },   // `create` MUST return created:false only for a server-side duplicate refusal
 *   port: (actorId, pool) => { read() -> { seq, balance }, apply(slot, fence) -> boolean }                // apply re-checks fence() right before writing { balance: slot.after, seq: slot.n } in one actor update, only if the cache is behind
 *   fence: async () => boolean,                                                                         // executor still current (lease epoch); false stops all further writes
 *   now: () => ms, sleep: async (ms) => void, maxAttempts?: number
 * }
 */
export async function applyOperation(ctx, op) {
  const v = validateOperation(op);
  if (!v.ok) return { status: STATUS.INVALID, error: v.error };
  const fingerprint = operationFingerprint(op);
  const opId = await opDocId(op.operationId);
  const maxAttempts = ctx.maxAttempts ?? 25;

  // 1. Claim the operation id. A refusal means this id was already claimed: a retry (same fingerprint) or an id reuse (different).
  if (!(await ctx.fence())) return { status: STATUS.STALE_EXECUTOR, operationId: op.operationId };
  const port = ctx.port(op.actorId, op.pool);
  // startSeq: the lowest chain position at which a slot for this operation can exist. Every later scan starts here, NOT at the (possibly newer) cache seq, so
  // a slot created by another client for this same operation id is always found before a second one is created.
  const startSeq = (await port.read()).seq;
  const claim = { schema: CHAIN_SCHEMA_VERSION, type: 'op', operationId: op.operationId, fingerprint, state: OP_STATE.CLAIMED, actorId: op.actorId, pool: op.pool,
    kind: op.kind, startSeq, requester: op.requester, executor: op.executor, reason: op.reason ?? '', linksTo: op.linksTo ?? null, createdAt: ctx.now() };
  const made = await ctx.docs.create(opId, claim);
  if (!made.created) {
    const existing = await readVisible(ctx, opId);
    if (!existing) return { status: STATUS.INDETERMINATE, operationId: op.operationId, error: 'operation id is claimed but its record cannot be read yet; retry' };
    if (existing.fingerprint !== fingerprint) return { status: STATUS.ID_REUSED, operationId: op.operationId, error: 'operation id was already used for a different operation' };
    if (existing.state !== OP_STATE.CLAIMED) return { status: STATUS.DUPLICATE, operationId: op.operationId, state: existing.state, result: existing.result ?? null };
    // CLAIMED but unfinished: resume below (the slot, if created, is found by operation id).
    claim.startSeq = Number.isInteger(existing.startSeq) ? existing.startSeq : 0;
  }

  let mine = null;
  let drift = null;
  for (let attempt = 0; attempt < maxAttempts && !mine; attempt++) {
    if (!(await ctx.fence())) return { status: STATUS.STALE_EXECUTOR, operationId: op.operationId };
    const cache = await port.read();
    // Walk the chain forward from the cache: finish unapplied slots (idempotent), and find a slot that already carries this operation id.
    let state = { seq: cache.seq, balance: cache.balance };
    if (cache.seq > 0) {
      const head = await ctx.docs.read(await slotDocId(op.actorId, op.pool, cache.seq));
      if (head && head.after !== cache.balance) drift = { expected: head.after, actual: cache.balance, atSeq: cache.seq };
    }
    // Scan from the operation's own startSeq so an existing slot for this operation id is found even when the cache already moved past it.
    let at = Math.min(cache.seq, claim.startSeq);
    for (let walked = 0; walked < MAX_WALK; walked++) {
      const slot = await ctx.docs.read(await slotDocId(op.actorId, op.pool, at + 1));
      if (!slot) break;
      if (slot.operationId === op.operationId) mine = slot;
      if (slot.n > state.seq) { await port.apply(slot, ctx.fence); state = { seq: slot.n, balance: slot.after }; drift = null; }
      at = slot.n;
    }
    if (!mine && at < state.seq) { await ctx.sleep(attempt + 1); continue; } // slots up to the cache head are not all visible yet: never create beyond an unverified stretch
    if (mine) break;

    const outcome = computeOutcome(op, state, drift);
    if (outcome.reject) {
      const result = { status: 'REJECTED', reason: outcome.reject, message: outcome.message, ...(outcome.current ? { current: outcome.current } : {}), ...(outcome.drift ? { drift: outcome.drift } : {}) };
      await ctx.docs.update(opId, { ...claim, state: OP_STATE.REJECTED, result, settledAt: ctx.now() });
      return { status: STATUS.REJECTED, operationId: op.operationId, ...result };
    }
    const n = state.seq + 1;
    const slotRecord = { schema: CHAIN_SCHEMA_VERSION, type: 'slot', actorId: op.actorId, pool: op.pool, n, operationId: op.operationId, kind: op.kind,
      requested: outcome.requested, applied: outcome.applied, shortfall: outcome.shortfall, before: state.balance, after: outcome.after,
      ...(drift ? { drift } : {}), requester: op.requester, executor: op.executor, linksTo: op.linksTo ?? null, audit: op.audit ?? null, createdAt: ctx.now() };
    if (!(await ctx.fence())) return { status: STATUS.STALE_EXECUTOR, operationId: op.operationId };
    const slotMade = await ctx.docs.create(await slotDocId(op.actorId, op.pool, n), slotRecord);
    if (slotMade.created) { mine = slotRecord; break; }
    await ctx.sleep(attempt + 1); // another writer owns slot n: re-read the chain and take the next
  }
  if (!mine) return { status: STATUS.CONTENTION, operationId: op.operationId, error: 'could not claim a slot; nothing was applied; the operation stays claimed and can be retried' };

  // 2. Apply the slot to the actor cache (idempotent), then verify against a fresh read and heal if a stale writer got in between.
  if (!(await ctx.fence())) return { status: STATUS.STALE_EXECUTOR, operationId: op.operationId, slot: mine.n };
  await port.apply(mine, ctx.fence);
  // The fence is re-checked right before the write inside port.apply, which narrows but cannot close the window (check and write are not atomic): a late
  // stale write that still lands is detected and repaired by healPool below, and is classified as recovery, not prevention.
  if (!(await ctx.fence())) return { status: STATUS.STALE_EXECUTOR, operationId: op.operationId, slot: mine.n };
  const healed = await healPool(ctx, op.actorId, op.pool);
  // Never record SETTLED unless a fresh read shows the actor cache actually reached this slot: a record must not claim a committed actor change after a failed or suppressed write.
  const verified = await port.read();
  if (!verified || Number(verified.seq) < mine.n) return { status: STATUS.INDETERMINATE, operationId: op.operationId, slot: mine.n, error: 'the actor change is not confirmed; the operation stays claimed and a retry or recovery completes it without repeating the slot', retrySafe: true };

  // 3. Settle the operation record from the slot (persisted evidence), not from local variables.
  const result = { slot: mine.n, requested: mine.requested, applied: mine.applied, shortfall: mine.shortfall, before: mine.before, after: mine.after, ...(mine.drift ? { drift: mine.drift } : {}) };
  await ctx.docs.update(opId, { ...claim, state: OP_STATE.SETTLED, result, settledAt: ctx.now() });
  return { status: STATUS.APPLIED, operationId: op.operationId, ...result, healed: healed.healed };
}

/** Repair the actor cache from the chain head. Returns { healed, head }. Safe to call from any client at any time. */
export async function healPool(ctx, actorId, pool) {
  const port = ctx.port(actorId, pool);
  let cache = await port.read();
  let head = null;
  let n = cache.seq;
  for (let walked = 0; walked < MAX_WALK; walked++) {
    const slot = await ctx.docs.read(await slotDocId(actorId, pool, n + 1));
    if (!slot) break;
    head = slot; n = slot.n;
  }
  if (!head && cache.seq > 0) head = await ctx.docs.read(await slotDocId(actorId, pool, cache.seq));
  let healed = false;
  let drift = null;
  if (head) {
    cache = await port.read();
    if (cache.seq < head.n) healed = await port.apply(head);
    // Same seq but a different balance is an out-of-chain write (for example a player purchase on the old path). It is REPORTED, never overwritten:
    // overwriting could destroy a legitimate change. The caller routes it to GM reconciliation.
    else if (cache.seq === head.n && cache.balance !== head.after) drift = { expected: head.after, actual: cache.balance, atSeq: head.n };
  }
  return { healed, drift, head: head ? { n: head.n, after: head.after } : null };
}

/**
 * The probe behind the gate. ONE permanent probe record with a fixed id is used and never deleted (deleting would be a further write beyond the six approved).
 * The first create may succeed (first ever run) or be refused (record already there); the SECOND create of the same id MUST be refused, and that refusal must be
 * explicit (created === false). Anything else, including an error or a missing answer, fails closed.
 */
export async function verifySlotUniqueness(docs, probeId) {
  try {
    const first = await docs.create(probeId, { schema: CHAIN_SCHEMA_VERSION, type: 'probe', at: 0 });
    const second = await docs.create(probeId, { schema: CHAIN_SCHEMA_VERSION, type: 'probe', at: 1 });
    const seen = await docs.read(probeId); // confirm by re-reading the record by id: the refusal only counts as proof if the record is really there
    const ok = typeof first?.created === 'boolean' && second?.created === false && Boolean(seen);
    return { ok, first: first?.created, second: second?.created };
  } catch (error) {
    return { ok: false, error: error?.message ?? String(error) };
  }
}

async function readVisible(ctx, id) {
  for (let i = 0; i < 20; i++) {
    const rec = await ctx.docs.read(id);
    if (rec) return rec;
    await ctx.sleep(5);
  }
  return null;
}

export default { applyOperation, healPool, verifySlotUniqueness, computeOutcome, validateOperation, operationFingerprint, docId, slotDocId, opDocId, STATUS, OP_STATE };
