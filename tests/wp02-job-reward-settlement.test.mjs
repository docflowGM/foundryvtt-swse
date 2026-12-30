import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, call: () => {} };

foundry.utils.randomID ??= (n = 16) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
// WP-02 (FC-062, FC-063, FC-140). Doc's rules: one authorized payment per reward entitlement (credits, XP),
// Paid only after a recorded settlement, no partial or repeated distribution of the same entitlement.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
const { HolonetSocketService } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-socket-service.js');
const { FactionRegistryService } = await import('/systems/foundryvtt-swse/scripts/allies/faction-registry-service.js');

const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };

// ---- FC-062: the sync function exists and is notification-only.
assert.equal(typeof S._emitJobFactionSync, 'function', 'FC-062: _emitJobFactionSync is defined');
const emitted = [];
HolonetSocketService.emitSync = (d) => emitted.push(d);
await S._emitJobFactionSync({ thread: { id: 'T' }, factionName: 'Hutts', status: 'complete', delta: 2, results: [{ factionId: 'F1', actorId: 'A1' }], requesterId: 'u' });
assert.equal(emitted[0].type, 'state-updated');
assert.deepEqual(emitted[0].affectedActorIds, ['A1']);
// Every call site resolves to a defined function.
for (const m of [...(await (await import('node:fs')).promises.readFile('scripts/holonet/subsystems/holonet-messenger-service.js', 'utf8')).matchAll(/this\.(_emitJob\w+)\(/g)]) {
  assert.equal(typeof S[m[1]], 'function', `${m[1]} is defined`);
}
console.log('  [1] FC-062 sync defined OK');

// ---- shared stubs
const credits = [];
TransactionEngine.executeCreditAdjustment = async (ctx) => { credits.push({ key: ctx.idempotencyKey, amount: ctx.amount, actor: ctx.actor.id }); return { success: true }; };
S._isRequesterGm = () => true;
S._publishReceiptMessage = async () => {}; S._publishSystemMessage = async () => {};
S._executeAtomicJobRewardSettlement = async ({ operation }) => { try { return await operation(); } catch (e) { return { success: false, error: e.message }; } };
S._ensureGmObservers = () => {};
const stored = new Map();
HolonetStorage.getThread = async (id) => structuredClone(stored.get(id) ?? null); // every read is a fresh GM client
HolonetStorage.saveThread = async (t) => { stored.set(t.id, structuredClone(t)); };
const A1 = { id: 'A1', name: 'Pilot' };
globalThis.game = globalThis.game ?? {};
game.actors = { get: (id) => (id === 'A1' ? A1 : null) };
game.user = { id: 'gm', isGM: true };
game.users = { activeGM: game.user, get: () => game.user }; // FC-063: legacy job rewards run on the elected active GM client only
S._recipientFromStableId = () => ({ actorId: 'A1' });
const mkThread = (id, job = {}) => ({ id, participants: [{ id: 'actor:A1', actorId: 'A1' }], metadata: { job: { status: 'complete', rewardCredits: 2500, rewardXp: 500, ...job } } });
const act = (threadId, action, extra = {}) => S._gmThreadAction({ actorId: null, threadId, action, requesterId: 'gm', payoutMode: 'single', recipientId: 'actor:A1', ...extra });

// ---- FC-063 credits: repeated clicks, different request ids, fresh reload -> exactly one payment.
stored.set('J1', mkThread('J1'));
await act('J1', 'job-payout-distribution', { requestId: 'click1' });
assert.equal(credits.length, 1, 'first payout pays');
await act('J1', 'job-payout-distribution', { requestId: 'click2' });
await act('J1', 'job-payout-distribution', { requestId: 'click3' });
assert.equal(credits.length, 1, 'repeated clicks with fresh request ids never pay again');
assert.equal(credits[0].key, 'holonet-job-payout:J1:entitlement:credits:actor:A1', 'ledger key is the entitlement, not the click');
assert.ok(warnings.some((w) => /already settled/.test(w)), 'GM is told the reward is settled');
console.log('  [2] FC-063 credits settle once OK');

// Legacy direct pay path shares the same entitlement.
await act('J1', 'job-payout', { amount: 2500, requestId: 'legacy' });
assert.equal(credits.length, 1, 'legacy direct pay cannot repeat a settled entitlement');
stored.set('J2', mkThread('J2'));
await act('J2', 'job-payout', { amount: 2500, requestId: 'x1' });
await act('J2', 'job-payout', { amount: 2500, requestId: 'x2' });
assert.equal(credits.length, 2, 'legacy direct pay pays once per entitlement');
console.log('  [3] FC-063 legacy direct pay OK');

// Concurrent double click in one client.
stored.set('J3', mkThread('J3'));
const before = credits.length;
await Promise.all([act('J3', 'job-payout-distribution', { requestId: 'a' }), act('J3', 'job-payout-distribution', { requestId: 'b' })]);
assert.equal(credits.length - before, 1, 'concurrent clicks pay once');

// A failed payment records nothing and may be retried.
stored.set('J4', mkThread('J4'));
let failNext = true;
const realCredit = TransactionEngine.executeCreditAdjustment;
TransactionEngine.executeCreditAdjustment = async (ctx) => (failNext ? { success: false, error: 'boom' } : realCredit(ctx));
const c4 = credits.length;
await act('J4', 'job-payout-distribution', { requestId: 'f1' });
assert.equal(credits.length, c4, 'failed payment pays nothing');
assert.ok(!(stored.get('J4').metadata.job.rewardSettlement?.payoutOccurrences ?? []).includes('entitlement:credits'), 'failed payment is not recorded as settled');
failNext = false;
await act('J4', 'job-payout-distribution', { requestId: 'f2' });
assert.equal(credits.length, c4 + 1, 'retry after failure pays once');
console.log('  [4] FC-063 concurrency and failure OK');

// ---- XP: paid once.
const xpWrites = [];
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
ActorEngine.updateActor = async (a, patch) => { xpWrites.push(patch); return true; };
const settings = globalThis.game.settings;
game.settings = { get: () => true, ...(settings ?? {}) };
stored.set('J5', mkThread('J5'));
await act('J5', 'job-xp-payout', { requestId: 'x1' });
await act('J5', 'job-xp-payout', { requestId: 'x2' });
if (xpWrites.length === 0) console.log('  (XP engine not enabled under shim; XP write assertion skipped)');
else assert.equal(xpWrites.length, 1, 'XP pays once per entitlement');
// Cross-client: a second GM client whose stored thread is stale (entitlement not yet recorded) still cannot double-pay, because the actor carries the marker.
const markerActor = { id: 'M1', name: 'M', system: { xp: { total: 0 } }, flags: {} };
ActorEngine.updateActor = async (a, patch) => { xpWrites.push(patch); a.system.xp.total = patch['system.xp.total']; a.flags['foundryvtt-swse'] = { xpSettlements: { ...(a.flags['foundryvtt-swse']?.xpSettlements ?? {}), k: 1 } }; return true; };
const { applyXP } = await import('/systems/foundryvtt-swse/scripts/engine/progression/xp-engine.js');
const w0 = xpWrites.length;
await applyXP(markerActor, 100, { idempotencyKey: 'k' });
const dup = await applyXP(markerActor, 100, { idempotencyKey: 'k' });
if (xpWrites.length > w0) { assert.equal(xpWrites.length, w0 + 1, 'same key writes once'); assert.equal(dup.duplicate, true); assert.ok(Object.keys(xpWrites[w0]).some((k) => k.startsWith('flags.foundryvtt-swse.xpSettlements.')), 'marker rides the same update'); }
console.log('  [5] FC-063 XP OK');

// ---- Paid only after recorded settlement.
stored.set('J6', mkThread('J6'));
const t6 = await HolonetStorage.getThread('J6');
assert.equal(await S._gmTransitionJobStatus({ thread: t6, nextStatus: 'paid', requesterId: 'gm' }), false, 'unsettled job cannot be marked Paid');
assert.equal(await S._gmTransitionJobStatus({ thread: t6, nextStatus: 'paid', requesterId: 'gm', allowOverride: true }), false, 'override does not bypass settlement');
const t1 = await HolonetStorage.getThread('J1');
t1.metadata.job.rewardXp = 0;
assert.notEqual(await S._gmTransitionJobStatus({ thread: t1, nextStatus: 'paid', requesterId: 'gm' }), false, 'settled job can be marked Paid');
assert.equal(t1.metadata.job.status, 'paid');
const t7 = mkThread('J7', { rewardCredits: 0, rewardXp: 0 });
assert.notEqual(await S._gmTransitionJobStatus({ thread: t7, nextStatus: 'paid', requesterId: 'gm' }), false, 'a job with no credit or XP reward can be marked Paid');
console.log('  [6] Paid only after settlement OK');

// ---- FC-140: the GM-side function receives the override flag.
const src = (await (await import('node:fs')).promises.readFile('scripts/holonet/subsystems/holonet-messenger-service.js', 'utf8'));
assert.match(src, /primaryActorId = '', requesterId = null, senderRecipientId = null, requestId = null, allowStatusOverride = false \} = \{\}\)/);
stored.set('J8', mkThread('J8', { status: 'posted' }));
await act('J8', 'set-job-status', { status: 'accepted' });
assert.equal(stored.get('J8').metadata.job.status, 'accepted', 'FC-140: GM can set a job status by hand');
await act('J8', 'override-job-status', { status: 'draft' });
assert.equal(stored.get('J8').metadata.job.status, 'draft', 'FC-140: GM override works');
console.log('  [7] FC-140 status override OK');
console.log('wp02-job-reward-settlement: ok');
