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

// WP-23 slice 3a: job credit payouts with the settlement gate. Gate OFF: unchanged (snapshot rollback on failure). Gate ON: every recipient line is independent, a failure never rolls
// back settled lines, the payout can be retried with the same occurrence (settled lines are no-ops), Party Fund shares are refused whole. OFFLINE evidence only.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

let gate = true; let restored = 0; const paid = new Map(); let failFor = new Set(); const messages = [];
globalThis.game = { settings: { get: (s, k) => (k === 'wp23-settlement-chain' ? gate : undefined) }, user: { id: 'gm', isGM: true }, actors: { get: (id) => ({ id, name: `Actor ${id}` }) } };
TransactionEngine.executeCreditAdjustment = async (ctx) => {
  if (failFor.has(ctx.actor.id)) return { success: false, error: 'write failed' };
  if (paid.has(ctx.idempotencyKey)) return { success: true, duplicate: true };
  paid.set(ctx.idempotencyKey, ctx.amount); return { success: true };
};
HolonetStorage.saveThread = async () => {};
S._isRequesterGm = () => true;
S._tradeSnapshotRoot = (a) => ({ id: a.id }); S._restoreTradeSnapshots = async () => { restored++; };
S._publishReceiptMessage = async (t, r) => { messages.push(r.title); }; S._publishSystemMessage = async (t, m) => { messages.push(m); };
const mkThread = () => ({ id: 'T1', participants: ['A', 'B', 'C'].map((id) => ({ id: `actor:${id}`, actorId: id })), metadata: { job: {} } });

// 1. gate on: one failing recipient does not strand or roll back the others; no receipt; occurrence not settled; types not set
{
  const t = mkThread(); paid.clear(); restored = 0; messages.length = 0; failFor = new Set(['B']);
  const r = await S._gmDistributeJobCredits({ thread: t, amount: 1000, payoutMode: 'eachFull', requesterId: 'gm', payoutOccurrenceId: 'REQ1' });
  assert.equal(r, false); assert.equal(restored, 0, 'no snapshot rollback of settled lines');
  assert.equal(paid.size, 2); assert.ok([...paid.keys()].every((k) => !k.endsWith('actor:B')));
  assert.ok(!t.metadata.job.rewardSettlement?.types?.credits, 'credits not marked settled while a recipient is unpaid');
  assert.ok(!(t.metadata.job.rewardSettlement?.payoutOccurrences ?? []).includes('REQ1'));
  assert.ok(!messages.includes('Job Payout Receipt'), 'no receipt claims a payment that did not happen');
  assert.ok(messages.some((m) => /retry the same payout/.test(m)));
  // retry the SAME occurrence once the problem is fixed: only B is newly paid
  failFor = new Set();
  const r2 = await S._gmDistributeJobCredits({ thread: t, amount: 1000, payoutMode: 'eachFull', requesterId: 'gm', payoutOccurrenceId: 'REQ1' });
  assert.equal(r2, true); assert.equal(paid.size, 3, 'A and C were not paid again; B was paid once');
  assert.ok(messages.includes('Job Payout Receipt'));
  assert.ok((t.metadata.job.rewardSettlement.payoutOccurrences).includes('REQ1'));
  ok('gate on: a failed recipient keeps the others paid exactly once, no rollback, no false receipt; retrying the same payout pays only the missing recipient');
}
// 2. gate on: a Party Fund payout is one chain line with a stable id; retry never pays the fund twice; a failed fund line is not marked settled
{
  const t = mkThread(); paid.clear(); messages.length = 0; const fundOps = new Map(); let fundFail = true;
  TransactionEngine.executeSettlementOperation = async (input) => {
    assert.equal(input.actorId, 'party-fund'); assert.equal(input.pool, 'credits'); assert.equal(input.kind, 'DELTA'); assert.equal(input.linksTo.jobId, 'T1');
    if (fundFail) return { status: 'REFUSED', error: 'lease not held' };
    if (fundOps.has(input.operationId)) return { status: 'DUPLICATE', result: { after: 1000 } };
    fundOps.set(input.operationId, input.amount); return { status: 'APPLIED', after: 1000 };
  };
  const r = await S._gmDistributeJobCredits({ thread: t, amount: 1000, payoutMode: 'partyFund', requesterId: 'gm', payoutOccurrenceId: 'REQ2' });
  assert.equal(r, false); assert.equal(fundOps.size, 0);
  assert.ok(!(t.metadata.job.rewardSettlement?.payoutOccurrences ?? []).includes('REQ2'), 'a failed fund line leaves the occurrence unsettled');
  fundFail = false;
  assert.equal(await S._gmDistributeJobCredits({ thread: t, amount: 1000, payoutMode: 'partyFund', requesterId: 'gm', payoutOccurrenceId: 'REQ2' }), true);
  assert.equal(fundOps.size, 1);
  assert.ok([...fundOps.keys()][0].includes('REQ2') && [...fundOps.keys()][0].includes('party-fund'), 'stable per-occurrence id');
  assert.ok(messages.some((m) => /Party Fund received/.test(m)));
  ok('gate on: the Party Fund is one chain line with a stable id; a failure leaves the payout retryable and unsettled; the retry pays it once');
}
// 2b. gate on: legacy Party Fund writes (player contribution, GM charge/payment/deposit) are refused whole; gate off they are untouched code paths
{
  messages.length = 0;
  const t = mkThread();
  assert.equal(await S._gmContributeToPartyFund({ actorId: 'A', thread: t, amount: 100, requesterId: 'gm' }), false);
  assert.equal(await S._gmChargePartyFund({ thread: t, amount: 100, requesterId: 'gm' }), false);
  assert.equal(await S._gmPayFromPartyFund({ thread: t, amount: 100, recipientId: 'actor:A', requesterId: 'gm' }), false);
  assert.equal(messages.filter((m) => /derived from the settlement journal/.test(m)).length, 3);
  const r = await S._gmTransferCredits({ actorId: 'A', thread: t, amount: 100, recipientId: 'party-fund', requesterId: 'gm', asJobPayout: false });
  assert.notEqual(r, true, 'a plain GM deposit with no occurrence id is refused while gated');
  ok('gate on: player contributions and GM fund charges, payments and deposits are refused whole, with a clear message and nothing moved');
}
// 3. gate off: failure rolls back exactly as before
{
  gate = false; const t = mkThread(); paid.clear(); restored = 0; failFor = new Set(['B']);
  const r = await S._gmDistributeJobCredits({ thread: t, amount: 1000, payoutMode: 'eachFull', requesterId: 'gm', payoutOccurrenceId: 'REQ3' });
  assert.equal(r, false); assert.equal(restored, 1, 'old atomic snapshot rollback is unchanged with the gate off');
  gate = true;
  ok('gate off: behavior unchanged (stops at the first failure and restores the snapshots)');
}
console.log(`wp23-job-payout-chain: ${n} checks passed (offline)`);
