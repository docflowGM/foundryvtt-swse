import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.foundry.utils = globalThis.foundry.utils ?? {}; globalThis.foundry.utils.randomID ??= (k = 8) => 'r'.repeat(k);
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };

// WP-23 slice 3c: GM supplemental awards, audited corrections and legacy reconciliation. OFFLINE only; the chain itself is tested in wp23-settlement-chain / wp23-journal-write-allowlist.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
let gate = true; const messages = []; const ops = [];
globalThis.game = { settings: { get: (s, k) => (k === 'wp23-settlement-chain' ? gate : undefined) }, user: { id: 'gm', isGM: true }, actors: { get: (id) => ({ id, name: `Actor ${id}` }) } };
HolonetStorage.saveThread = async () => {};
S._isRequesterGm = (id) => id !== 'player';
S._publishSystemMessage = async (t, m) => { messages.push(m); };
S._recipientFromStableId = (id) => ({ actorId: String(id).replace('actor:', '') });
let reply = { status: 'APPLIED', applied: 500, requested: 500 };
TransactionEngine.executeSettlementOperation = async (op) => { ops.push(op); return reply; };
const thread = () => ({ id: 'T1', participants: [], metadata: { job: { rewardSettlement: { types: { credits: 'x' } } } } });

// supplemental
{
  const t = thread();
  assert.equal(await S._gmJobSupplementalAward({ thread: t, recipientId: 'actor:D', amount: 500, reason: 'late joiner', requestId: 'req-1', requesterId: 'player' }), false, 'non-GM refused');
  gate = false; assert.equal(await S._gmJobSupplementalAward({ thread: t, recipientId: 'actor:D', amount: 500, reason: 'r', requestId: 'req-1', requesterId: 'gm' }), false); gate = true;
  assert.equal(await S._gmJobSupplementalAward({ thread: t, recipientId: 'actor:D', amount: 500, reason: 'r', requesterId: 'gm' }), false, 'no request id: refused');
  assert.equal(await S._gmJobSupplementalAward({ thread: t, recipientId: 'actor:D', amount: 500, reason: '  ', requestId: 'req-1', requesterId: 'gm' }), false, 'no reason: refused');
  assert.equal(ops.length, 0, 'nothing reached the chain for any refusal');
  assert.equal(await S._gmJobSupplementalAward({ thread: t, recipientId: 'actor:D', amount: 500, reason: 'late joiner', requestId: 'req-1', requesterId: 'gm' }), true);
  assert.equal(ops.length, 1); assert.equal(ops[0].actorId, 'D'); assert.equal(ops[0].linksTo.jobId, 'T1'); assert.equal(ops[0].linksTo.kind, 'supplemental'); assert.equal(ops[0].audit.authorizedBy, 'gm');
  assert.ok(messages.some((m) => /Supplemental .* awarded to Actor D/.test(m)));
  ok('supplemental award: GM + gate + request id + reason required; own identity linked to the job; message only after APPLIED');
}
// correction with shortfall, duplicate
{
  const t = thread(); ops.length = 0; messages.length = 0;
  reply = { status: 'APPLIED', requested: -1000, applied: -600, shortfall: 400 };
  assert.equal(await S._gmJobCorrection({ thread: t, recipientId: 'actor:A', amount: 1000, reason: 'over-award', requestId: 'c1', requesterId: 'gm' }), true);
  assert.equal(ops[0].kind, 'CORRECTION'); assert.equal(ops[0].amount, -1000); assert.equal(ops[0].operationId, 'job:T1:corr:c1');
  assert.ok(messages.some((m) => /requested 1,000 credits, applied 600 credits, unresolved shortfall 400 credits \(not collected automatically\)/.test(m)));
  reply = { status: 'APPLIED', requested: -300, applied: -300, shortfall: 0 }; messages.length = 0;
  await S._gmJobCorrection({ thread: t, recipientId: 'actor:A', amount: 300, reason: 'x', requestId: 'c2', requesterId: 'gm', rewardType: 'xp' });
  assert.ok(messages.some((m) => /NOT changed/.test(m)), 'XP corrections say the level is not changed');
  reply = { status: 'DUPLICATE' }; messages.length = 0;
  assert.equal(await S._gmJobCorrection({ thread: t, recipientId: 'actor:A', amount: 1000, reason: 'over-award', requestId: 'c1', requesterId: 'gm' }), true);
  assert.equal(messages.length, 0, 'a replay publishes nothing new');
  reply = { status: 'REFUSED', error: 'lease not held' }; messages.length = 0;
  assert.equal(await S._gmJobCorrection({ thread: t, recipientId: 'actor:A', amount: 10, reason: 'x', requestId: 'c3', requesterId: 'gm' }), false);
  assert.ok(messages.some((m) => /not applied/.test(m)));
  ok('correction: separate linked operation id, requested/applied/shortfall reported, XP says level unchanged, replay is silent, failure never reported as done');
}
// reconcile
{
  const t = thread(); ops.length = 0;
  assert.equal(await S._gmJobReconcileLegacy({ thread: t, rewardType: 'credits', recipientIds: ['actor:A'], evidence: '', requesterId: 'gm' }), false, 'no evidence: refused');
  assert.equal(await S._gmJobReconcileLegacy({ thread: t, rewardType: 'xp', recipientIds: ['actor:A'], evidence: 'receipt', requesterId: 'gm' }), false, 'no legacy settlement for that reward: refused');
  assert.equal(await S._gmJobReconcileLegacy({ thread: t, rewardType: 'credits', recipientIds: ['actor:A', 'actor:B'], evidence: 'Chat receipt of 2024-01-02', requesterId: 'gm' }), true);
  assert.equal(t.metadata.job.rewardSettlement.reconciliation.length, 1); assert.deepEqual(t.metadata.job.rewardSettlement.reconciliation[0].recipientActorIds, ['A', 'B']);
  assert.equal(ops.length, 0, 'reconciliation never pays or deducts');
  ok('legacy reconciliation: GM-started, evidence required, append-only record, no payment made');
}
// view
{
  const t = thread();
  TransactionEngine.readJobSettlementEvidence = () => [{ operationId: 'job:T1:corr:c1', kind: 'CORRECTION', state: 'SETTLED', actorId: 'A', result: { requested: -1000, applied: -600, shortfall: 400 }, linksTo: { jobId: 'T1', kind: 'correction' } },
    { operationId: 'job:T1:corr:c2', kind: 'CORRECTION', state: 'CLAIMED', actorId: 'A', result: null, linksTo: { jobId: 'T1' } }];
  const v = S.jobSettlementView(t);
  assert.deepEqual(v.corrections.map((c) => c.state), ['partially-applied-shortfall', 'awaiting-gm-reconciliation']);
  ok('persisted-state view: correction states come from the journal records only (shortfall = partially applied; claimed = awaiting)');
}
console.log(`wp23-job-gm-actions: ${n} checks passed (offline)`);
