import assert from 'node:assert/strict';
import { makeWorld } from './helpers/wp23-sim-world.mjs';
import { applyOperation, healPool, verifySlotUniqueness, docId, slotDocId, opDocId, STATUS, validateOperation, computeOutcome } from '../scripts/engine/store/settlement/slot-chain.js';

// WP-23 slot chain: OFFLINE evidence only. The simulator assumes server-arbitrated duplicate-id refusal (PX-1) and lagging local copies. Nothing here is FOUNDRY_TESTED.
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const who = (name) => ({ requester: { userId: `u-${name}`, role: 'GM', source: 'test' }, executor: { userId: `u-${name}`, sessionId: `sess-${name}` } });
const op = (name, o) => ({ actorId: 'A', pool: 'credits', ...who(name), ...o });
const RUNS = Number(process.env.WP23_RUNS) || 40;

// --- identity helpers
{
  const a = await slotDocId('A', 'credits', 1), b = await slotDocId('A', 'credits', 1), c = await slotDocId('A', 'credits', 2);
  assert.equal(a, b); assert.notEqual(a, c); assert.match(a, /^[0-9A-Za-z]{16}$/);
  assert.notEqual(await opDocId('x'), await opDocId('y'));
  ok('document ids are deterministic, distinct and 16 alphanumeric characters');
}
{
  assert.equal(validateOperation(op('g1', { operationId: 'o', kind: 'DELTA', amount: 0 })).ok, false);
  assert.equal(validateOperation(op('g1', { operationId: 'o', kind: 'CORRECTION', amount: 5 })).ok, false);
  assert.equal(validateOperation({ ...op('g1', { operationId: 'o', kind: 'DELTA', amount: 5 }), requester: undefined }).ok, false);
  assert.equal(validateOperation(op('g1', { operationId: 'o', kind: 'SET', target: 5 })).ok, false);
  ok('operations require a durable id, an authenticated requester and an executor session; SET needs the value the GM saw');
}

// --- self-test fails closed against a server that does not arbitrate
{
  const good = makeWorld({ seed: 2 }); const g = good.client('g1');
  assert.equal((await verifySlotUniqueness(g.docs, 'PROBE00000000001')).ok, true);
  const bad = makeWorld({ seed: 3, brokenServer: true }); const b = bad.client('g1');
  const r = await verifySlotUniqueness(b.docs, 'PROBE00000000001');
  assert.equal(r.ok, false);
  ok('uniqueness self-test passes against an arbitrating server and FAILS CLOSED against one that accepts duplicates');
}

// --- permanent probe record: re-running the self-test with the record already present still passes; an unconfirmed refusal fails closed
{
  const w = makeWorld({ seed: 4 }); const g = w.client('g1');
  assert.equal((await verifySlotUniqueness(g.docs, 'PROBE00000000002')).ok, true);
  assert.equal((await verifySlotUniqueness(g.docs, 'PROBE00000000002')).ok, true, 'a leftover probe record from an earlier run is fine');
  assert.ok(w.server.docs.has('PROBE00000000002'), 'the probe record is never deleted');
  const silent = { async create() { return {}; } };
  assert.equal((await verifySlotUniqueness(silent, 'PROBE00000000003')).ok, false, 'no explicit refusal means not confirmed');
  const throwing = { async create() { throw new Error('network'); } };
  assert.equal((await verifySlotUniqueness(throwing, 'PROBE00000000003')).ok, false);
  ok('self-test uses one permanent probe record (never deleted); a re-run passes; a missing or errored refusal fails closed');
}

// --- PX-7: two GMs, two independent 600 corrections against 600
for (let seed = 1; seed <= RUNS; seed++) {
  const w = makeWorld({ seed, actors: { A: { credits: 600 } } });
  const g1 = w.client('g1'), g2 = w.client('g2');
  const o1 = op('g1', { operationId: 'corr-1', kind: 'CORRECTION', amount: -600, reason: 'over-award' });
  const o2 = op('g2', { operationId: 'corr-2', kind: 'CORRECTION', amount: -600, reason: 'over-award (second GM)' });
  const [r1, r2] = await Promise.all([applyOperation(g1.ctx(), o1), applyOperation(g2.ctx(), o2)]);
  await w.settle();
  assert.equal(r1.status, STATUS.APPLIED); assert.equal(r2.status, STATUS.APPLIED);
  assert.equal(r1.applied + r2.applied, -600, `seed ${seed}: combined applied`);
  assert.equal(r1.shortfall + r2.shortfall, 600, `seed ${seed}: combined shortfall`);
  assert.equal(w.server.actors.A.credits, 0); assert.ok(w.server.actors.A.credits >= 0);
  assert.equal(w.server.actors.A.seq.credits, 2);
  assert.equal(r1.requested, -600); assert.equal(r2.requested, -600);
  const rec1 = w.server.docs.get(await opDocId('corr-1')), rec2 = w.server.docs.get(await opDocId('corr-2'));
  assert.equal(rec1.state, 'SETTLED'); assert.equal(rec2.state, 'SETTLED');
  assert.notEqual(rec1.result.slot, rec2.result.slot);
  // replay either, from either client: nothing more is deducted
  const d1 = await applyOperation(g2.ctx(), o1); const d2 = await applyOperation(g1.ctx(), o2);
  await w.settle();
  assert.equal(d1.status, STATUS.DUPLICATE); assert.equal(d2.status, STATUS.DUPLICATE);
  assert.equal(w.server.actors.A.credits, 0); assert.equal(w.server.actors.A.seq.credits, 2);
}
ok(`PX-7 (offline, ${RUNS} randomized interleavings): combined applied 600, balance 0, combined shortfall 600, two durable records, replay deducts nothing`);

// --- two different payouts to one actor from stale copies: no lost update
for (let seed = 1; seed <= RUNS; seed++) {
  const w = makeWorld({ seed: 100 + seed, actors: { A: { credits: 50, xp: 0 } } });
  const g1 = w.client('g1'), g2 = w.client('g2');
  const rs = await Promise.all([
    applyOperation(g1.ctx(), op('g1', { operationId: 'pay-1', kind: 'DELTA', amount: 100 })),
    applyOperation(g2.ctx(), op('g2', { operationId: 'pay-2', kind: 'DELTA', amount: 1000 })),
    applyOperation(g1.ctx(), op('g1', { operationId: 'xp-1', pool: 'xp', kind: 'DELTA', amount: 300 })),
    applyOperation(g2.ctx(), op('g2', { operationId: 'xp-2', pool: 'xp', kind: 'DELTA', amount: 200 }))
  ]);
  await w.settle();
  assert.ok(rs.every((r) => r.status === STATUS.APPLIED), JSON.stringify(rs));
  assert.equal(w.server.actors.A.credits, 1150, `seed ${seed}`); assert.equal(w.server.actors.A.seq.credits, 2);
  assert.equal(w.server.actors.A.xp, 500); assert.equal(w.server.actors.A.seq.xp, 2);
}
ok(`two different payouts (credits and XP) from independent stale clients both apply, ${RUNS} interleavings: no lost update`);

// --- same operation id from two clients at once: one application
for (let seed = 1; seed <= RUNS; seed++) {
  const w = makeWorld({ seed: 200 + seed, actors: { A: { credits: 0 } } });
  const g1 = w.client('g1'), g2 = w.client('g2');
  const o = (name) => op(name, { operationId: 'job-77:A:credits', kind: 'DELTA', amount: 1000 });
  const rs = await Promise.all([applyOperation(g1.ctx(), o('g1')), applyOperation(g2.ctx(), o('g2')), applyOperation(g1.ctx(), o('g1'))]);
  await w.settle();
  assert.equal(w.server.actors.A.credits, 1000, `seed ${seed}: ${JSON.stringify(rs.map((r) => r.status))}`); assert.equal(w.server.actors.A.seq.credits, 1);
  assert.ok(rs.every((r) => [STATUS.APPLIED, STATUS.DUPLICATE, STATUS.INDETERMINATE].includes(r.status)));
  assert.ok(rs.filter((r) => r.status === STATUS.APPLIED).length >= 1);
}
ok(`same operation id from two GMs and a second tab: applied exactly once, ${RUNS} interleavings`);

// --- id reuse, invalid
{
  const w = makeWorld({ seed: 5, actors: { A: { credits: 0 } } }); const g1 = w.client('g1');
  await applyOperation(g1.ctx(), op('g1', { operationId: 'x', kind: 'DELTA', amount: 10 }));
  const re = await applyOperation(g1.ctx(), op('g1', { operationId: 'x', kind: 'DELTA', amount: 11 }));
  assert.equal(re.status, STATUS.ID_REUSED);
  const same = await applyOperation(g1.ctx(), op('g1', { operationId: 'x', kind: 'DELTA', amount: 10 }));
  assert.equal(same.status, STATUS.DUPLICATE);
  const other = await applyOperation(g1.ctx(), op('g1', { operationId: 'y', kind: 'DELTA', amount: 10 }));
  assert.equal(other.status, STATUS.APPLIED);
  assert.equal(w.server.actors.A.credits, 20);
  ok('same id + same operation is a retry; same id + different operation is refused; a different id with the same amount is a new operation');
}

// --- insufficient delta, partial correction, retry, no auto-collection
{
  const w = makeWorld({ seed: 6, actors: { A: { credits: 600 } } }); const g1 = w.client('g1');
  const spend = await applyOperation(g1.ctx(), op('g1', { operationId: 's1', kind: 'DELTA', amount: -700 }));
  assert.equal(spend.status, STATUS.REJECTED); assert.equal(spend.reason, 'INSUFFICIENT'); assert.equal(w.server.actors.A.credits, 600);
  const corr = await applyOperation(g1.ctx(), op('g1', { operationId: 'c1', kind: 'CORRECTION', amount: -1000 }));
  assert.equal(corr.applied, -600); assert.equal(corr.shortfall, 400); assert.equal(corr.requested, -1000); assert.equal(w.server.actors.A.credits, 0);
  const retry = await applyOperation(g1.ctx(), op('g1', { operationId: 'c1', kind: 'CORRECTION', amount: -1000 }));
  assert.equal(retry.status, STATUS.DUPLICATE); assert.equal(retry.result.shortfall, 400); assert.equal(w.server.actors.A.credits, 0);
  const award = await applyOperation(g1.ctx(), op('g1', { operationId: 'a1', kind: 'DELTA', amount: 100 }));
  assert.equal(award.status, STATUS.APPLIED); assert.equal(w.server.actors.A.credits, 100, 'a later award does NOT collect the shortfall');
  ok('overdrawn DELTA rejected; correction records requested/applied/shortfall, never negative; retry deducts nothing; later award is not auto-collected');
}

// --- XP: never negative, no level logic in the chain
{
  const w = makeWorld({ seed: 7, actors: { A: { xp: 2000 } } }); const g1 = w.client('g1');
  const c = await applyOperation(g1.ctx(), op('g1', { operationId: 'x1', pool: 'xp', kind: 'CORRECTION', amount: -5000 }));
  assert.equal(c.applied, -2000); assert.equal(c.shortfall, 3000); assert.equal(w.server.actors.A.xp, 0);
  ok('XP correction is floored at zero with the shortfall recorded; the chain touches only the pool, never levels');
}

// --- SET rejects stale assumptions
{
  const w = makeWorld({ seed: 8, actors: { A: { credits: 2000 } } });
  const g1 = w.client('g1'), g2 = w.client('g2');
  const set = (name, id) => op(name, { operationId: id, kind: 'SET', target: 1500, expected: { seq: 0, balance: 2000 } });
  const rs = await Promise.all([applyOperation(g1.ctx(), set('g1', 'set-1')), applyOperation(g2.ctx(), set('g2', 'set-2'))]);
  await w.settle();
  const statuses = rs.map((r) => r.status).sort();
  assert.deepEqual(statuses, [STATUS.APPLIED, STATUS.REJECTED].sort());
  assert.equal(rs.find((r) => r.status === STATUS.REJECTED).reason, 'CONFLICT');
  assert.equal(w.server.actors.A.credits, 1500);
  await applyOperation(g1.ctx(), op('g1', { operationId: 'd1', kind: 'DELTA', amount: 100 }));
  const stale = await applyOperation(g2.ctx(), op('g2', { operationId: 'set-3', kind: 'SET', target: 900, expected: { seq: 1, balance: 1500 } }));
  assert.equal(stale.status, STATUS.REJECTED); assert.equal(stale.current.balance, 1600); assert.equal(w.server.actors.A.credits, 1600);
  ok('absolute SET from a stale view is rejected as a conflict and never overwrites an intervening change; two GMs setting the same value: one wins, one is told');
}

// --- stale executor: fence stops it; a late stale write is detected and healed
{
  const w = makeWorld({ seed: 9, actors: { A: { credits: 0 } } });
  const gA = w.client('gA'), gB = w.client('gB');
  let fenceOk = true;
  const ctxA = gA.ctx({ fence: async () => fenceOk });
  let release; const held = new Promise((r) => { release = r; });
  gA.hooks.beforeApply = async () => { gA.hooks.beforeApply = null; await held; };   // A is suspended after creating its slot, before applying
  const pA = applyOperation(ctxA, op('gA', { operationId: 'late-1', kind: 'DELTA', amount: 100 }));
  await w.settle();
  // GM B takes over: completes A's slot and applies its own
  const rB = await applyOperation(gB.ctx(), op('gB', { operationId: 'next-2', kind: 'DELTA', amount: 10 }));
  await w.settle();
  assert.equal(rB.status, STATUS.APPLIED); assert.equal(w.server.actors.A.credits, 110);
  fenceOk = false; release();                                   // A resumes after being superseded
  const rA = await pA; await w.settle();
  assert.equal(rA.status, STATUS.STALE_EXECUTOR);
  // A wrote its stale slot? With its own stale cache the apply guard writes seq1/100 over seq2/110 ONLY if the fence let it; here it did not.
  const healed = await healPool(gB.ctx(), 'A', 'credits'); await w.settle();
  assert.equal(w.server.actors.A.credits, 110); assert.equal(w.server.actors.A.seq.credits, 2);
  const slotA = w.server.docs.get(await slotDocId('A', 'credits', 1));
  assert.equal(slotA.operationId, 'late-1'); assert.equal(slotA.after, 100);
  ok('stale executor is stopped by the fence; its already-created slot is completed by the successor; no payout lost or doubled');
  // Without a fence the late stale write lands and is detected + healed (FAILURE DETECTED AND RECOVERED, not exclusion)
  const w2 = makeWorld({ seed: 10, actors: { A: { credits: 0 } } });
  const a2 = w2.client('a2'), b2 = w2.client('b2');
  let rel2; const held2 = new Promise((r) => { rel2 = r; });
  a2.hooks.beforeApply = async () => { a2.hooks.beforeApply = null; await held2; };
  const p2 = applyOperation(a2.ctx(), op('a2', { operationId: 'late-1', kind: 'DELTA', amount: 100 }));
  await w2.settle();
  await applyOperation(b2.ctx(), op('b2', { operationId: 'next-2', kind: 'DELTA', amount: 10 }));
  await w2.settle();
  rel2(); const r2 = await p2; await w2.settle();
  assert.equal(r2.status, STATUS.APPLIED);
  assert.equal(r2.healed, true, 'the stale write really landed and was repaired');
  assert.equal(w2.server.actors.A.credits, 110); assert.equal(w2.server.actors.A.seq.credits, 2);
  ok('with no fence, a late stale cache write by an expired executor is detected and repaired from the chain (classified recovery, not prevention)');
}

// --- crash mid-apply: the slot exists, the cache never moved; any client completes it, a retry does not double
{
  const w = makeWorld({ seed: 11, actors: { A: { credits: 100 } } });
  const g1 = w.client('g1'), g2 = w.client('g2');
  g1.hooks.beforeApply = async () => { throw new Error('client crashed'); };
  await assert.rejects(applyOperation(g1.ctx(), op('g1', { operationId: 'crash-1', kind: 'DELTA', amount: 500 })), /crashed/);
  await w.settle();
  assert.equal(w.server.actors.A.credits, 100, 'cache not moved: the operation is claimed and has a slot, not applied');
  assert.equal(w.server.docs.get(await opDocId('crash-1')).state, 'CLAIMED');
  const other = await applyOperation(g2.ctx(), op('g2', { operationId: 'other-1', kind: 'DELTA', amount: 5 })); await w.settle();
  assert.equal(other.status, STATUS.APPLIED); assert.equal(w.server.actors.A.credits, 605, 'catch-up applied the crashed slot first, exactly once');
  const resume = await applyOperation(g2.ctx(), op('g1', { operationId: 'crash-1', kind: 'DELTA', amount: 500 })); await w.settle();
  assert.equal(resume.status, STATUS.APPLIED); assert.equal(w.server.actors.A.credits, 605); assert.equal(w.server.actors.A.seq.credits, 2);
  assert.equal(w.server.docs.get(await opDocId('crash-1')).state, 'SETTLED');
  ok('interrupted operation stays claimed and recoverable; completed steps are never replayed (credits applied once)');
}

// --- drift: an out-of-chain write is reported, never overwritten
{
  const w = makeWorld({ seed: 12, actors: { A: { credits: 100 } } });
  const g1 = w.client('g1'), g2 = w.client('g2');
  await applyOperation(g1.ctx(), op('g1', { operationId: 'd-1', kind: 'DELTA', amount: 50 })); await w.settle();
  w.server.actors.A.credits = 175; g1.actorCache.A = JSON.parse(JSON.stringify(w.server.actors.A)); g2.actorCache.A = JSON.parse(JSON.stringify(w.server.actors.A)); // a player purchase on the old path: +25, no seq change
  const setR = await applyOperation(g2.ctx(), op('g2', { operationId: 'd-2', kind: 'SET', target: 10, expected: { seq: 1, balance: 150 } }));
  assert.equal(setR.status, STATUS.REJECTED);
  const heal = await healPool(g1.ctx(), 'A', 'credits');
  assert.equal(heal.healed, false); assert.ok(heal.drift); assert.equal(w.server.actors.A.credits, 175, 'drift is never overwritten');
  const delta = await applyOperation(g2.ctx(), op('g2', { operationId: 'd-3', kind: 'DELTA', amount: 10 })); await w.settle();
  assert.equal(delta.status, STATUS.APPLIED); assert.ok(delta.drift); assert.equal(delta.before, 175); assert.equal(w.server.actors.A.credits, 185);
  ok('an out-of-chain balance write is reported as drift (GM reconciliation), never overwritten; DELTA builds on the real balance and records the drift');
}

// --- pure outcome
{
  assert.deepEqual(computeOutcome({ kind: 'CORRECTION', amount: -600 }, { seq: 3, balance: 0 }), { requested: -600, applied: -0, shortfall: 600, after: 0 });
  ok('computeOutcome: correction against an empty balance applies nothing and records the whole shortfall');
}
console.log(`wp23-settlement-chain: ${n} checks passed (offline only; PX-1 server arbitration is assumed, not established)`);
