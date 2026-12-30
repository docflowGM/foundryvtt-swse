import assert from 'node:assert/strict';
import { makeWorld } from './helpers/wp23-sim-world.mjs';
import { applyOperation, opDocId, STATUS } from '../scripts/engine/store/settlement/slot-chain.js';
import * as J from '../scripts/engine/store/settlement/job-entitlements.js';

// WP-23 job entitlement lines (FC-063 ruling, D1 to D3). OFFLINE evidence only; nothing here is FOUNDRY_TESTED.
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const who = (name) => ({ requester: { userId: `u-${name}`, role: 'GM', source: 'test' }, executor: { userId: `u-${name}`, sessionId: `sess-${name}` } });
const JOB = 'job-1';
const pkg = () => J.packageLines(JOB, [{ actorId: 'A', type: 'credits', amount: 1000 }, { actorId: 'B', type: 'credits', amount: 1000 }, { actorId: 'C', type: 'credits', amount: 1000 }]);
const run = (client, name, planned) => applyOperation(client.ctx(), { ...planned, ...who(name) });
async function evidence(w, lines) {
  const m = new Map();
  for (const l of lines) { const rec = w.server.docs.get(await opDocId(l.id)); if (rec) m.set(l.id, rec); }
  return m;
}
const world = () => makeWorld({ seed: 7, actors: { A: { credits: 0 }, B: { credits: 0 }, C: { credits: 0 }, D: { credits: 0 } } });

// 1. original payout, two paid, third missed: completing the third does not repay the first two (the ruling's own example)
{
  const w = world(); const g1 = w.client('g1'); const lines = pkg();
  await run(g1, 'g1', J.operationForLine(lines[0])); await run(g1, 'g1', J.operationForLine(lines[1]));
  await w.settle();
  assert.equal(J.deriveJobState(lines, await evidence(w, lines)), J.JOB_STATE.PARTIALLY_PAID);
  const missed = J.planMissedPayment({ jobId: JOB, packageLinesList: lines, recipientActorId: 'C', type: 'credits' });
  assert.equal(missed.ok, true);
  assert.equal((await run(g1, 'g1', missed.operation)).status, STATUS.APPLIED);
  // a second GM replays the whole original payout: every line is a duplicate, nobody is paid twice
  const g2 = w.client('g2'); const replays = [];
  for (const l of lines) replays.push(await run(g2, 'g2', J.operationForLine(l)));
  await w.settle();
  assert.ok(replays.every((r) => r.status === STATUS.DUPLICATE));
  assert.deepEqual([w.server.actors.A.credits, w.server.actors.B.credits, w.server.actors.C.credits], [1000, 1000, 1000]);
  assert.equal(J.deriveJobState(lines, await evidence(w, lines)), J.JOB_STATE.PAID);
  ok('three recipients at 1000: two paid, the missed third completed, a full replay from another GM pays nobody twice; job is Paid only when every line is settled');
}
// 2. D3: a recipient outside the package is NOT a missed recipient; supplemental needs authorization and a new identity; package unchanged
{
  const lines = pkg();
  const r = J.planMissedPayment({ jobId: JOB, packageLinesList: lines, recipientActorId: 'D', type: 'credits' });
  assert.equal(r.ok, false); assert.equal(r.code, 'NOT_IN_PACKAGE');
  assert.equal(J.planSupplementalAward({ jobId: JOB, recipientActorId: 'D', type: 'credits', amount: 500, operationId: 's1' }).code, 'NOT_AUTHORIZED');
  const auth = { gmUserId: 'u-g1', reason: 'joined late, GM approved' };
  const s = J.planSupplementalAward({ jobId: JOB, recipientActorId: 'D', type: 'credits', amount: 500, operationId: 's1', authorization: auth });
  assert.equal(s.ok, true); assert.equal(s.operation.linksTo.jobId, JOB); assert.equal(s.operation.audit.authorizedBy, 'u-g1');
  assert.ok(!lines.some((l) => l.id === s.line.id), 'the original package is untouched');
  const w = world(); const g1 = w.client('g1');
  assert.equal((await run(g1, 'g1', s.operation)).status, STATUS.APPLIED);
  assert.equal((await run(g1, 'g1', s.operation)).status, STATUS.DUPLICATE);
  const s2 = J.planSupplementalAward({ jobId: JOB, recipientActorId: 'D', type: 'credits', amount: 500, operationId: 's2', authorization: auth });
  assert.notEqual(s2.line.id, s.line.id);
  assert.equal((await run(g1, 'g1', s2.operation)).status, STATUS.APPLIED); // a second, separately authorized award is allowed
  await w.settle(); assert.equal(w.server.actors.D.credits, 1000);
  ok('D3: outside-package recipient is refused as a missed payment; a supplemental award needs a GM and a reason, gets its own identity, never changes the package, and a retry is a no-op');
}
// 3. D1: correction larger than the balance; applied + shortfall recorded; retry deducts nothing; UI state from persisted evidence only
{
  const w = makeWorld({ seed: 9, actors: { A: { credits: 600 } } }); const g1 = w.client('g1'); const line = pkg()[0];
  const c = J.planCorrection({ jobId: JOB, line, amount: -1000, operationId: 'c1', reason: 'over-award' });
  assert.equal(c.ok, true); assert.equal(c.operation.linksTo.line, line.id);
  assert.equal(J.correctionUiState(null), J.CORRECTION_UI.AWAITING);
  const r = await run(g1, 'g1', c.operation);
  await w.settle();
  assert.equal(r.requested, -1000); assert.equal(r.applied, -600); assert.equal(r.shortfall, 400); assert.equal(w.server.actors.A.credits, 0);
  const rec = w.server.docs.get(await opDocId(c.operation.operationId));
  assert.equal(J.correctionUiState(rec), J.CORRECTION_UI.PARTIAL);
  assert.equal((await run(g1, 'g1', c.operation)).status, STATUS.DUPLICATE); assert.equal(w.server.actors.A.credits, 0);
  // a later award does not collect the shortfall
  await run(g1, 'g1', J.operationForLine(line)); await w.settle();
  assert.equal(w.server.actors.A.credits, 1000);
  const full = J.planCorrection({ jobId: JOB, line, amount: -300, operationId: 'c2', reason: 'fix' });
  await run(g1, 'g1', full.operation); await w.settle();
  assert.equal(J.correctionUiState(w.server.docs.get(await opDocId('job:job-1:corr:c2'))), J.CORRECTION_UI.APPLIED);
  ok('D1: a 1000 correction against 600 applies 600, records 400 shortfall, retry deducts nothing, a later award collects nothing; UI state comes only from the persisted record');
}
// 4. correction planning refuses additions and missing reasons; identity ignores amounts
{
  const line = pkg()[0];
  assert.equal(J.planCorrection({ jobId: JOB, line, amount: 50, operationId: 'x', reason: 'r' }).ok, false);
  assert.equal(J.planCorrection({ jobId: JOB, line, amount: -50, operationId: 'x', reason: ' ' }).code, 'REASON_REQUIRED');
  assert.equal(J.planCorrection({ jobId: JOB, line, amount: -50, operationId: 'x', reason: 'r' }).operation.operationId, J.planCorrection({ jobId: JOB, line, amount: -999, operationId: 'x', reason: 'r' }).operation.operationId);
  assert.notEqual(J.originalLineId(JOB, 'A', 'credits'), J.originalLineId(JOB, 'A', 'xp'));
  assert.throws(() => J.packageLines(JOB, [{ actorId: 'A', type: 'credits', amount: 5 }, { actorId: 'A', type: 'credits', amount: 6 }]));
  ok('corrections are removals with a reason; identity is the operation id (not the amount); one line per recipient and reward type');
}
// 5. job state derivation including needs-GM, claimed and legacy imports
{
  const lines = pkg(); const ev = new Map();
  assert.equal(J.deriveJobState(lines, ev), J.JOB_STATE.UNPAID);
  ev.set(lines[0].id, { state: 'CLAIMED' });
  assert.equal(J.deriveJobState(lines, ev), J.JOB_STATE.PARTIALLY_PAID);
  ev.set(lines[1].id, { state: 'REJECTED' });
  assert.equal(J.deriveJobState(lines, ev), J.JOB_STATE.NEEDS_GM);
  const named = J.importLegacySettlement({ id: JOB, status: 'paid', rewardSettlement: { types: { credits: true }, history: [{ type: 'credits', recipientActorIds: ['A', 'B'] }] } });
  assert.deepEqual(Object.keys(named.settledLines).sort(), [J.originalLineId(JOB, 'A', 'credits'), J.originalLineId(JOB, 'B', 'credits')].sort());
  assert.equal(J.deriveLineState(lines[0], new Map(), named.settledLines), J.LINE_STATE.LEGACY_SETTLED);
  assert.equal(J.deriveLineState(lines[2], new Map(), named.settledLines), J.LINE_STATE.PENDING);
  const unknown = J.importLegacySettlement({ id: JOB, status: 'paid', rewardSettlement: { types: { credits: true }, history: [{ type: 'credits' }] } });
  assert.deepEqual(unknown.unverifiedTypes, ['credits']); assert.deepEqual(unknown.settledLines, {});
  ok('job state is derived from persisted evidence (claimed = partial, rejected = needs GM); legacy 1302 settlements import without inferring recipients: unnamed ones become an unverified marker');
}
// 6. XP warning, no level change
{
  assert.deepEqual(J.xpBelowLevelThreshold(900, 2, { 2: 1000 }), { below: true, needed: 1000, total: 900 });
  assert.equal(J.xpBelowLevelThreshold(1000, 2, { 2: 1000 }).below, false);
  assert.equal(J.xpBelowLevelThreshold(0, 2, {}).below, false);
  ok('XP below the current level threshold produces a warning only; no table is read or changed');
}
console.log(`wp23-job-entitlements: ${n} checks passed (offline)`);
