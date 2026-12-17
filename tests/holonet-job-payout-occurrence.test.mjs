import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// PKG-B2: a job payout is identified by the AUTHORIZED occurrence (the request that authorized it), not by the thread alone. Redelivery of the same request pays once;
// a second legitimate payout in the same thread (a different request) still pays. The idempotency key reaches TransactionEngine on every actor leg.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
// The real storage authority (scripts/holonet/subsystems/holonet-storage.js). A failed import must fail this test, not silently skip the persistence stub.
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
assert.equal(typeof HolonetStorage?.saveThread, 'function', 'HolonetStorage.saveThread is the persistence authority the payout path calls');
const calls = [];
TransactionEngine.executeCreditAdjustment = async (ctx) => { calls.push({ key: ctx.idempotencyKey, amount: ctx.amount, actor: ctx.actor.id }); return { success: true }; };
S._isRequesterGm = () => true;
S._publishReceiptMessage = async () => {}; S._publishSystemMessage = async () => {};
S._executeAtomicJobRewardSettlement = async ({ operation }) => { try { return await operation(); } catch (e) { return { success: false, error: e.message }; } };
let saved = 0;
HolonetStorage.saveThread = async () => { saved++; };
const thread = { id: 'T1', participants: [], metadata: { job: {} } };
const actor = { id: 'A1', name: 'Pilot' };

// Key shape
assert.equal(S._payoutIdempotencyKey(thread, 'REQ1', 'actor:A1'), 'holonet-job-payout:T1:REQ1:actor:A1');
assert.equal(S._payoutIdempotencyKey(thread, null, 'actor:A1'), undefined, 'no occurrence, no key (legacy callers unchanged)');
console.log('  [1] key is thread + occurrence + lane OK');

// First occurrence pays with the key; redelivery is a no-op; a different occurrence in the SAME thread pays again.
assert.equal(await S._gmAtomicJobCreditPayout({ thread, amount: 100, recipientId: 'actor:A1', targetActor: actor, requesterId: 'u', payoutOccurrenceId: 'REQ1' }), true);
assert.equal(calls.length, 1); assert.equal(calls[0].key, 'holonet-job-payout:T1:REQ1:actor:A1');
assert.ok(thread.metadata.job.rewardSettlement.payoutOccurrences.includes('REQ1'));
assert.equal(await S._gmAtomicJobCreditPayout({ thread, amount: 100, recipientId: 'actor:A1', targetActor: actor, requesterId: 'u', payoutOccurrenceId: 'REQ1' }), true);
assert.equal(calls.length, 1, 'redelivered request does not pay twice');
await S._gmAtomicJobCreditPayout({ thread, amount: 100, recipientId: 'actor:A1', targetActor: actor, requesterId: 'u', payoutOccurrenceId: 'REQ2' });
assert.equal(calls.length, 2, 'a second legitimate payout in the same thread still pays');
assert.notEqual(calls[0].key, calls[1].key);
assert.equal(saved, 2, 'each paid occurrence persists its settlement through HolonetStorage.saveThread; the redelivery persists nothing');
console.log('  [2] redelivery pays once; second authorized payout in one thread pays OK');
// Distribution: an occurrence already settled returns before any side effect.
thread.metadata.job.rewardSettlement.payoutOccurrences.push('REQD');
const before = calls.length;
assert.equal(await S._gmDistributeJobCredits({ thread, amount: 50, payoutMode: 'eachFull', requesterId: 'u', payoutOccurrenceId: 'REQD' }), true);
assert.equal(calls.length, before, 'settled distribution occurrence is a no-op');
console.log('  [3] settled distribution occurrence is a no-op OK');
console.log('holonet-job-payout-occurrence: ok');
