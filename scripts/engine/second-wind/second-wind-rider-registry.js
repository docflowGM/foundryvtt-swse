/**
 * Second Wind post-success rider interface (EXT-7, P5C-RATCHET-AMEND-08).
 *
 * Healing amount, action cost, eligibility, uses and the half-HP requirement stay in the PRE-commit declarative authority
 * (MetaResourceFeatResolver.getSecondWindRules -> SecondWindRules). This registry serves ONLY effects that need the result of a Second Wind that
 * has already been authoritatively committed (e.g. Champion's Pride, Forceful Recovery's governed selection).
 *
 * Contract
 *  - The engine knows only this registry, never a feat or talent. Feat/talent modules register executors; they do not become Second Wind
 *    authorities and may not change eligibility, uses, healing or the encounter cap.
 *  - Every successful Second Wind carries a stable `executionId`. Riders receive a deep-frozen outcome of what actually committed.
 *  - A rider is idempotent per (executionId, riderId, sourceIdentity): a terminal receipt ('applied' | 'declined' | 'refused') is returned
 *    again instead of re-executing. 'pending-choice' and 'failed' are retryable.
 *  - Concurrent calls for one actor are serialized (in-process; see withActorQueue), so the check -> claim -> execute -> receipt sequence is atomic
 *    within this client. Cross-client exactly-once is NOT guaranteed.
 *  - At-most-once execution: a 'claimed' receipt is persisted BEFORE a rider's execute() runs. If that write fails the rider does not run
 *    (fail closed, status 'failed'). If the process stops, or the final receipt cannot be written, after execute() began, the claim stays and
 *    the rider is NOT run again for that execution (status 'failed', needs GM review). A rider that throws is recorded 'failed' (retryable),
 *    so execute() must not leave partial side effects when it throws.
 *  - An OPTIONAL rider never executes without an explicit player selection; it reports 'pending-choice' with its options and is resumed through
 *    resolveSecondWindRider. Nothing is partially applied before the choice completes.
 *  - A rider failure never changes the committed Second Wind result. Rider writes go through the engine (ActorEngine) passed in the context.
 */

const FLAG_SCOPE = 'foundryvtt-swse';
const LEDGER_FLAG = 'secondWindRiderLedger';
const LEDGER_MAX_EXECUTIONS = 5;
const TERMINAL = new Set(['applied', 'declined', 'refused']);
const STATUSES = new Set(['applied', 'declined', 'pending-choice', 'refused', 'failed']);

const riders = new Map(); // key -> definition

// Per-actor serialization (same promise-queue style as ActorEngine's point ledgers). The whole receipt check -> claim -> execute -> final
// receipt sequence for an actor runs one at a time, so two concurrent submissions of the same rider cannot both observe 'pending-choice' and
// both execute, and receipts for different riders are written read-modify-write without clobbering each other.
// Limitation: this is IN-PROCESS only. It does not make two different clients exactly-once; a rider's execute() must not call back into
// runSecondWindRiders/resolveSecondWindRider for the same actor (it would wait on its own queue).
const riderQueues = new WeakMap();
async function withActorQueue(actor, operation) {
  if (!actor || typeof actor !== 'object') return operation();
  const prior = riderQueues.get(actor) ?? Promise.resolve();
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const tail = prior.then(() => pending);
  riderQueues.set(actor, tail);
  await prior;
  try { return await operation(); }
  finally {
    release();
    if (riderQueues.get(actor) === tail) riderQueues.delete(actor);
  }
}

const riderKey = (riderId, sourceIdentity) => `${riderId}|${sourceIdentity}`;

export function registerSecondWindRider(def) {
  if (!def || typeof def !== 'object') throw new Error('registerSecondWindRider: definition required');
  const { riderId, sourceIdentity, execute } = def;
  if (!riderId || typeof riderId !== 'string') throw new Error('registerSecondWindRider: riderId required');
  if (!sourceIdentity || typeof sourceIdentity !== 'string') throw new Error('registerSecondWindRider: canonical sourceIdentity required');
  if (typeof execute !== 'function') throw new Error('registerSecondWindRider: execute(ctx) required');
  const key = riderKey(riderId, sourceIdentity);
  if (riders.has(key)) throw new Error(`registerSecondWindRider: duplicate rider ${key}`);
  riders.set(key, Object.freeze({
    riderId,
    sourceIdentity,
    optional: def.optional === true,
    isEligible: typeof def.isEligible === 'function' ? def.isEligible : null,
    getOptions: typeof def.getOptions === 'function' ? def.getOptions : null,
    execute
  }));
  return key;
}

export function unregisterSecondWindRider(riderId, sourceIdentity) {
  return riders.delete(riderKey(riderId, sourceIdentity));
}

export function listSecondWindRiders() {
  return [...riders.values()].map(({ riderId, sourceIdentity, optional }) => ({ riderId, sourceIdentity, optional }));
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

function newExecutionId(actor) {
  const rand = globalThis.foundry?.utils?.randomID?.(8) ?? Math.random().toString(36).slice(2, 10);
  return `sw-${actor?.id ?? 'actor'}-${Date.now().toString(36)}-${rand}`;
}

// Only primitive option values are copied: option bags may carry documents or callbacks, which must never be frozen or handed to riders.
function sanitizeOptions(options) {
  const out = {};
  for (const [k, v] of Object.entries(options ?? {})) {
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) out[k] = v;
  }
  return Object.freeze(out);
}

/** Sanitized, immutable description of what the Second Wind actually committed. */
export function buildSecondWindOutcome(actor, committed = {}) {
  const hpBefore = Number(committed.hpBefore ?? 0) || 0;
  const hpAfter = Number(committed.hpAfter ?? 0) || 0;
  const ctBefore = Number(committed.conditionBefore ?? 0) || 0;
  const ctAfter = Number(committed.conditionAfter ?? ctBefore) || 0;
  return deepFreeze({
    executionId: committed.executionId ?? newExecutionId(actor),
    actorId: actor?.id ?? null,
    combatId: committed.combatId ?? null,
    healed: Math.max(0, hpAfter - hpBefore),
    hpBefore,
    hpAfter,
    maxHP: Number(committed.maxHP ?? 0) || 0,
    usesRemaining: Number(committed.usesRemaining ?? 0) || 0,
    conditionBefore: ctBefore,
    conditionAfter: ctAfter,
    conditionStepsApplied: Math.max(0, ctBefore - ctAfter),
    conditionImproved: ctAfter < ctBefore,
    options: sanitizeOptions(committed.options)
  });
}

function readLedger(actor) {
  const raw = actor?.getFlag?.(FLAG_SCOPE, LEDGER_FLAG) ?? actor?.flags?.[FLAG_SCOPE]?.[LEDGER_FLAG];
  return Array.isArray(raw) ? raw.filter((e) => e && typeof e.executionId === 'string') : [];
}

/** Persists one receipt. Returns true only when the write succeeded; never throws. */
async function writeReceipt(engine, actor, executionId, key, receipt) {
  try {
    const ledger = readLedger(actor).map((e) => ({ executionId: e.executionId, receipts: { ...(e.receipts ?? {}) } }));
    let entry = ledger.find((e) => e.executionId === executionId);
    if (!entry) { entry = { executionId, receipts: {} }; ledger.push(entry); }
    entry.receipts[key] = receipt;
    const trimmed = ledger.slice(-LEDGER_MAX_EXECUTIONS);
    await engine.updateActorFlags(actor, FLAG_SCOPE, LEDGER_FLAG, trimmed, { recalc: false });
    return true;
  } catch (err) {
    console.warn('SecondWindRiders: receipt write failed', err);
    return false;
  }
}

function priorReceipt(actor, executionId, key) {
  return readLedger(actor).find((e) => e.executionId === executionId)?.receipts?.[key] ?? null;
}

function normalizeResult(def, raw) {
  const status = STATUSES.has(raw?.status) ? raw.status : 'failed';
  return {
    riderId: def.riderId,
    sourceIdentity: def.sourceIdentity,
    status,
    detail: raw?.detail ?? null,
    options: status === 'pending-choice' ? (raw?.options ?? null) : null,
    receipt: raw?.receipt ?? null
  };
}

async function runOne(engine, actor, outcome, def, selection) {
  const key = riderKey(def.riderId, def.sourceIdentity);
  const prior = priorReceipt(actor, outcome.executionId, key);
  if (prior && TERMINAL.has(prior.status)) return { ...prior, repeated: true };
  if (prior?.status === 'claimed') {
    return normalizeResult(def, { status: 'failed', detail: 'A previous attempt started this rider and did not record its completion; it is not repeated. A GM should review.' });
  }

  try {
    if (def.isEligible && !(await def.isEligible({ actor, outcome }))) return null;
    if (def.optional && selection === undefined) {
      const options = def.getOptions ? await def.getOptions({ actor, outcome }) : null;
      const result = normalizeResult(def, { status: 'pending-choice', options });
      // A choice that cannot be recorded cannot be resumed safely.
      if (!(await writeReceipt(engine, actor, outcome.executionId, key, { status: result.status, at: Date.now() }))) {
        return normalizeResult(def, { status: 'failed', detail: 'The pending choice could not be recorded.' });
      }
      return result;
    }
    // Claim first: without a persisted claim the side-effecting rider does not run, so a retry can never apply it twice.
    if (!(await writeReceipt(engine, actor, outcome.executionId, key, { status: 'claimed', at: Date.now() }))) {
      return normalizeResult(def, { status: 'failed', detail: 'The rider could not be recorded as started, so it was not run.' });
    }
    let raw;
    try {
      raw = await def.execute({ actor, engine, outcome, executionId: outcome.executionId, selection });
    } catch (err) {
      console.warn(`SecondWindRiders: rider ${key} failed`, err);
      const failed = normalizeResult(def, { status: 'failed', detail: String(err?.message ?? err) });
      await writeReceipt(engine, actor, outcome.executionId, key, { status: 'failed', at: Date.now() }); // if this fails the claim stays: no repeat
      return failed;
    }
    const result = normalizeResult(def, raw);
    const stored = await writeReceipt(engine, actor, outcome.executionId, key, { status: result.status, receipt: result.receipt ?? null, at: Date.now() });
    // When the final receipt is not stored the claim remains, so the rider is not repeated; report that honestly.
    return stored ? result : { ...result, receiptPersisted: false };
  } catch (err) {
    console.warn(`SecondWindRiders: rider ${key} failed`, err);
    return normalizeResult(def, { status: 'failed', detail: String(err?.message ?? err) });
  }
}

/** Called once by the Second Wind orchestration AFTER the commit. Never throws; never alters the committed result. */
export async function runSecondWindRiders(engine, actor, outcome) {
  const results = [];
  try {
    for (const def of riders.values()) {
      const r = await withActorQueue(actor, () => runOne(engine, actor, outcome, def, undefined));
      if (r) results.push(r);
    }
  } catch (err) {
    console.warn('SecondWindRiders: registry run failed', err);
  }
  return results;
}

/** Resumes a pending optional rider with the player's selection. Never runs a second Second Wind. */
export async function resolveSecondWindRider(engine, actor, outcome, riderId, sourceIdentity, selection) {
  const def = riders.get(riderKey(riderId, sourceIdentity));
  if (!def) return { riderId, sourceIdentity, status: 'refused', detail: 'unknown rider' };
  if (selection === undefined) return { riderId, sourceIdentity, status: 'refused', detail: 'selection required' };
  return withActorQueue(actor, async () => {
    const prior = priorReceipt(actor, outcome.executionId, riderKey(riderId, sourceIdentity));
    if (!prior) return { riderId, sourceIdentity, status: 'refused', detail: 'rider was not offered for this Second Wind' };
    return (await runOne(engine, actor, outcome, def, selection)) ?? { riderId, sourceIdentity, status: 'refused', detail: 'not eligible' };
  });
}
