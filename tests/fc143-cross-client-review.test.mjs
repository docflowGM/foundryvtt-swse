import assert from 'node:assert/strict';
import * as ClientA from '../scripts/sheets/v2/character-sheet/character-reset-service.js';
import * as ClientB from '../scripts/sheets/v2/character-sheet/character-reset-service.js?client=B'; // a second client has its OWN process-local lock
import { makeActor, makeEngine, deps, snapshotAll, OWNER, GM } from './helpers/reset-sim-world.mjs';

// Review of PR 1389 (FC-143): the lock is process-local, so two clients can run Reset / recovery on the same actor at once. OFFLINE; each mutation yields.
const S = ClientA.RESET_STATUS; const clone = (v) => JSON.parse(JSON.stringify(v));
const delay = () => new Promise((r) => setTimeout(r, 3));
const slowEngine = (a, extra = {}) => makeEngine(a, { onCall: delay, veto: (act, i) => i.type === 'force-power' && act._items.has('i1'), ...extra });
const withoutJournal = (s) => { const c = clone(s); delete c.src.flags['foundryvtt-swse'].characterReset; c.items.sort((a, b) => a._id.localeCompare(b._id)); return c; };
const journalOf = (a) => a._source.flags['foundryvtt-swse'].characterReset;
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`); const failures = [];
const check = async (name, fn) => { try { await fn(); ok(name); } catch (e) { failures.push(`${name}: ${e.message.split('\n')[0]}`); console.log(`  [FAIL] ${name}\n         ${e.message.split('\n')[0]}`); } };

await check('X1 two clients request Reset at the same moment: the journal still holds the full original and restore returns it exactly', async () => {
  const a = makeActor(); const before = withoutJournal(snapshotAll(a));
  const [r1, r2] = await Promise.all([ClientA.requestReset(a, { user: OWNER, confirmed: true, deps: deps(slowEngine(a)) }), ClientB.requestReset(a, { user: GM, confirmed: true, deps: deps(slowEngine(a)) })]);
  const j = journalOf(a); assert.ok(j, 'a journal exists'); assert.equal(j.items.length, 4, `journal keeps all 4 original items (statuses ${r1.status}/${r2.status})`);
  const rest = await ClientA.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) });
  assert.equal(rest.status, S.RESTORED, JSON.stringify(rest)); assert.deepEqual(withoutJournal(snapshotAll(a)), before, 'restore equals the original');
});

await check('X2 resume on one client while restore runs on another: the actor ends fully reset OR fully restored, never half and never with a COMPLETE journal over restored items', async () => {
  const a = makeActor(); const before = withoutJournal(snapshotAll(a));
  await ClientA.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 6 })) }); // PENDING after some items were deleted
  assert.equal(ClientA.getResetStatus(a).pending, true);
  const [rA, rB] = await Promise.all([ClientA.reconcileReset(a, { decision: 'resume', user: OWNER, deps: deps(slowEngine(a)) }), ClientB.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(slowEngine(a)) })]);
  const j = journalOf(a); const blank = a.items.length === 0; const restored = JSON.stringify(withoutJournal(snapshotAll(a))) === JSON.stringify(before);
  assert.ok((blank && j?.state === 'COMPLETE') || (restored && !j), `inconsistent end state: items=${a.items.length}, journal=${j?.state ?? 'none'}, statuses ${rA.status}/${rB.status}`);
});

await check('X3 two clients restore the same pending reset at once: items are created once and the journal is cleared', async () => {
  const a = makeActor(); const before = withoutJournal(snapshotAll(a));
  await ClientA.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 6 })) });
  const rs = await Promise.all([ClientA.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(slowEngine(a)) }), ClientB.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(slowEngine(a)) })]);
  assert.deepEqual(withoutJournal(snapshotAll(a)), before, `restored exactly once (statuses ${rs.map((r) => r.status)})`); assert.ok(!journalOf(a), 'journal cleared');
});

await check('X4 a stale resume (started before another client finished restoring) must NOT delete the restored inventory', async () => {
  const a = makeActor(); const before = withoutJournal(snapshotAll(a));
  await ClientA.requestReset(a, { user: OWNER, confirmed: true, deps: deps(makeEngine(a, { failAt: 3 })) }); // PENDING after the first delete batch, force power still present
  let release; const gate = new Promise((r) => { release = r; });
  const slowResume = ClientA.reconcileReset(a, { decision: 'resume', user: OWNER, deps: deps(makeEngine(a, { onCall: async (c) => { if (c === 1) await gate; } })) }); // client A read the journal, will mutate after the gate
  const restored = await ClientB.reconcileReset(a, { decision: 'restore', user: GM, deps: deps(makeEngine(a)) }); // client B restores and clears the journal first
  assert.equal(restored.status, S.RESTORED);
  release(); const resumed = await slowResume;
  assert.deepEqual(withoutJournal(snapshotAll(a)), before, `restored inventory must survive the stale resume (resume reported ${resumed.status}, items now ${a.items.length})`);
});

console.log(failures.length ? `fc143-cross-client-review: ${failures.length} FAILING` : `fc143-cross-client-review: ${n} checks passed`);
if (failures.length) { console.log(failures.join('\n')); process.exit(1); }
