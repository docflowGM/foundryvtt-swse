/**
 * Bonus Hit Point pool: grant provenance and encounter lifecycle (EXT-9, P5C-RATCHET-AMEND-10).
 *
 * Authorities (owner ruling 2026-12-11):
 *   system.hp.temp   the ONE damage-absorbing bonus-HP pool (consumed by DamageResolutionEngine / temp-hp-resolver, unchanged).
 *   system.hp.bonus  maximum-HP accounting contribution only (HP accounting ledger input). Nothing here ever writes it.
 *
 * This service owns provenance, not a second pool. A small ledger of grants (actor flag `bonusHpLedger`) records which source granted how much and
 * for which encounter, so expiry removes ONLY eligible encounter-scoped grants. Bonus HP do not stack: the pool is the greatest applicable value.
 *
 * Reconciliation is lazy and needs no hook into damage: the ledger remembers the pool value it last wrote (`poolWritten`).
 *   hp.temp < poolWritten  -> damage (or another reduction) consumed bonus HP; every grant's remaining value drops by that amount (a single number,
 *                             exactly like the pool: a smaller shadowed grant cannot revive after the larger one is depleted).
 *   hp.temp > poolWritten  -> bonus HP appeared outside this service (manual entry, a legacy talent writer): kept as an unattributed `manual`
 *                             entry that never expires by encounter end. Legacy writers keep working and their own cleanup is untouched.
 *   no ledger              -> the whole current pool is unattributed `manual`.
 * Every write sets hp.temp and the ledger in ONE ActorEngine update, so they cannot disagree after a partial failure.
 */
const SCOPE = 'foundryvtt-swse';
const FLAG = 'bonusHpLedger';
const LEDGER_PATH = `flags.${SCOPE}.${FLAG}`;
const MANUAL_ID = 'manual';
const VERSION = 1;

const num = (v) => Math.max(0, Math.floor(Number(v) || 0));
const poolOf = (actor) => num(actor?.system?.hp?.temp);

function readRaw(actor) {
  const raw = actor?.getFlag?.(SCOPE, FLAG) ?? actor?.flags?.[SCOPE]?.[FLAG] ?? null;
  if (!raw || raw.version !== VERSION || !Array.isArray(raw.entries)) return null;
  return { version: VERSION, poolWritten: num(raw.poolWritten), entries: raw.entries.filter((e) => e && typeof e.id === 'string').map((e) => ({ ...e, remaining: num(e.remaining) })) };
}

// Per-actor serialization (same promise-queue style as ActorEngine's point ledgers). grantBonusHp and endEncounterBonusHp are read-modify-write
// on one ledger, so two simultaneous calls would both read the same starting entries and the later write would erase the earlier receipt.
// In-process only: this does not serialize damage (hp.temp is reconciled lazily instead) nor give cross-client exactly-once.
// The queued operation must not call back into grantBonusHp/endEncounterBonusHp for the same actor.
const hpQueues = new WeakMap();
async function withBonusHpQueue(actor, operation) {
  if (!actor || typeof actor !== 'object') return operation();
  const prior = hpQueues.get(actor) ?? Promise.resolve();
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const tail = prior.then(() => pending);
  hpQueues.set(actor, tail);
  await prior;
  try { return await operation(); }
  finally {
    release();
    if (hpQueues.get(actor) === tail) hpQueues.delete(actor);
  }
}

const greatest = (entries) => entries.reduce((m, e) => Math.max(m, num(e.remaining)), 0);

/** Pure: the ledger as it truthfully stands given the actor's current pool. */
export function reconcileBonusHpLedger(actor) {
  const pool = poolOf(actor);
  const ledger = readRaw(actor);
  if (!ledger) {
    return { version: VERSION, poolWritten: pool, entries: pool > 0 ? [{ id: MANUAL_ID, source: { identity: 'unattributed', name: 'Unattributed bonus HP' }, amount: pool, remaining: pool, expires: { kind: 'manual' } }] : [] };
  }
  let entries = ledger.entries.map((e) => ({ ...e }));
  if (pool < ledger.poolWritten) {
    const consumed = ledger.poolWritten - pool;
    entries = entries.map((e) => ({ ...e, remaining: Math.max(0, e.remaining - consumed) })).filter((e) => e.remaining > 0);
  } else if (pool > ledger.poolWritten) {
    const manual = entries.find((e) => e.id === MANUAL_ID);
    if (manual) { manual.remaining = Math.max(manual.remaining, pool); manual.amount = Math.max(num(manual.amount), pool); }
    else entries.push({ id: MANUAL_ID, source: { identity: 'unattributed', name: 'Unattributed bonus HP' }, amount: pool, remaining: pool, expires: { kind: 'manual' } });
  }
  return { version: VERSION, poolWritten: pool, entries };
}

export function readBonusHpPool(actor) {
  const ledger = reconcileBonusHpLedger(actor);
  return { pool: poolOf(actor), entries: ledger.entries.map((e) => ({ ...e })) };
}

async function commit(engine, actor, entries, source) {
  const pool = greatest(entries);
  await engine.updateActor(actor, { 'system.hp.temp': pool, [LEDGER_PATH]: { version: VERSION, poolWritten: pool, entries } }, { source });
  return pool;
}

/**
 * Grants bonus HP. Idempotent per (executionId, source identity) when an executionId is given. Non-stacking: the pool becomes the greatest value.
 * @param {{amount:number, source:{identity:string,name?:string}, combatId?:string|null, executionId?:string|null}} grant
 *   combatId set -> expires only when that encounter ends; null -> never expires by encounter end (the source's own rule ends it).
 */
export function grantBonusHp(engine, actor, grant = {}) {
  return withBonusHpQueue(actor, () => grantBonusHpUnqueued(engine, actor, grant));
}

async function grantBonusHpUnqueued(engine, actor, { amount, source, combatId = null, executionId = null } = {}) {
  const value = num(amount);
  if (!actor || !engine || !source?.identity || value <= 0) return { granted: false, reason: 'invalid-grant', pool: poolOf(actor) };
  const ledger = reconcileBonusHpLedger(actor);
  const id = executionId ? `${source.identity}:${executionId}` : `${source.identity}:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  if (executionId && ledger.entries.some((e) => e.id === id)) return { granted: false, reason: 'already-granted', pool: poolOf(actor) };
  const entries = [...ledger.entries, { id, source: { identity: source.identity, name: source.name ?? source.identity }, amount: value, remaining: value, expires: combatId ? { kind: 'encounter', combatId } : { kind: 'manual' }, grantedAt: Date.now() }];
  const before = poolOf(actor);
  const pool = await commit(engine, actor, entries, `bonus-hp:${source.identity}`);
  return { granted: true, id, pool, before, raisedPool: pool > before };
}

/** Explicit, idempotent end-of-encounter contract: removes only entries scoped to this combat; unattributed and other-encounter bonus HP stay. */
export function endEncounterBonusHp(engine, actor, combatId) {
  return withBonusHpQueue(actor, () => endEncounterBonusHpUnqueued(engine, actor, combatId));
}

async function endEncounterBonusHpUnqueued(engine, actor, combatId) {
  if (!actor || !engine || !combatId) return { expired: 0, pool: poolOf(actor) };
  const ledger = reconcileBonusHpLedger(actor);
  const kept = ledger.entries.filter((e) => !(e.expires?.kind === 'encounter' && e.expires.combatId === combatId));
  const expired = ledger.entries.length - kept.length;
  if (expired === 0) return { expired: 0, pool: poolOf(actor) };
  const pool = await commit(engine, actor, kept, 'bonus-hp:encounter-end');
  return { expired, pool };
}
