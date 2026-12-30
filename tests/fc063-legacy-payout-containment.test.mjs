import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, call: () => {} };
foundry.utils.randomID ??= (n = 16) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));

// FC-063 containment with the settlement switch OFF (legacy path), through the REAL entry point HolonetMessengerService._gmThreadAction.
// Modeled: two GM clients, a world-setting store for the Party Fund, shared actors with the idempotency marker model of
// TransactionEngine.executeCreditAdjustment (check marker, await, write), and interruption before the settled marker is saved. OFFLINE only.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const warnings = []; globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };

const settings = { holonetPartyFundEnabled: true, holonetPartyFundBalance: 0, holonetPartyFundLedger: [], 'wp23-settlement-chain': false };
const gm = (id, name) => ({ id, name, isGM: true });
let activeGM = gm('gmA', 'Alice (GM)'); let me = activeGM;
const clientOf = new AsyncLocalStorage(); // each GM client has its own game.user, also across awaits
globalThis.game = { get user() { return clientOf.getStore() ?? me; }, users: { get activeGM() { return activeGM; }, get: (id) => (id === 'gmA' || id === 'gmB' ? gm(id, id) : null) }, actors: { get: (id) => actors[id] ?? null }, settings: { get: (_n, k) => settings[k], set: async (_n, k, v) => { settings[k] = JSON.parse(JSON.stringify(v)); return v; } } };
const actors = { A1: { id: 'A1', name: 'Pilot', credits: 0, markers: {} }, A2: { id: 'A2', name: 'Medic', credits: 0, markers: {} } };
const creditCalls = []; const creditAmounts = [];
TransactionEngine.executeCreditAdjustment = async (ctx) => { // same check -> await -> write shape as credit-settlements.js
  const a = actors[ctx.actor.id]; creditCalls.push(ctx.idempotencyKey); creditAmounts.push(ctx.amount);
  if (ctx.idempotencyKey && a.markers[ctx.idempotencyKey]) return { success: true, duplicate: true };
  await new Promise((r) => setTimeout(r, 5));
  a.credits += ctx.amount; if (ctx.idempotencyKey) a.markers[ctx.idempotencyKey] = true; return { success: true };
};
S._publishReceiptMessage = async () => {}; S._publishSystemMessage = async () => {}; S._ensureGmObservers = () => {};
S._isRequesterGm = () => true; S._recipientFromStableId = (id) => ({ actorId: String(id).replace('actor:', '') });
S._executeAtomicJobRewardSettlement = async ({ operation }) => { try { return await operation(); } catch (e) { return { success: false, error: e.message }; } };
const stored = new Map(); let failSave = false;
HolonetStorage.getThread = async (id) => structuredClone(stored.get(id) ?? null);
HolonetStorage.saveThread = async (t) => { if (failSave) throw new Error('interrupted before the settled marker was saved'); stored.set(t.id, structuredClone(t)); };
const mk = (id, job = {}) => ({ id, participants: [{ id: 'actor:A1', actorId: 'A1' }, { id: 'actor:A2', actorId: 'A2' }], metadata: { job: { status: 'complete', rewardCredits: 1000, rewardXp: 0, ...job } } });
const act = (threadId, action, extra = {}) => S._gmThreadAction({ actorId: null, threadId, action, requesterId: 'gmA', payoutMode: 'single', recipientId: 'actor:A1', ...extra });
const total = () => actors.A1.credits + actors.A2.credits;

// 1. Two GM clients click Pay on the same job at the same moment: only the active GM's client executes; the other is refused with a clear message.
stored.set('J1', mk('J1')); warnings.length = 0;
const click = (user, extra) => clientOf.run(user, () => act('J1', 'job-payout-distribution', extra));
await Promise.all([click(gm('gmA', 'Alice (GM)'), { requestId: 'a' }), click(gm('gmB', 'Bob (GM)'), { requestId: 'b' })]);
assert.equal(creditAmounts.length, 1, 'two simultaneous GM clients make exactly one payment'); assert.equal(actors.A1.credits, creditAmounts[0], 'and the recipient receives it once');
assert.ok(warnings.some((w) => /Alice \(GM\)/.test(w) && /nothing was paid/i.test(w)), 'the other GM is told who must pay and that nothing was paid');
ok('two GM clients, one payout; the non-active GM is refused with the active GM named');

// 2. Same for XP / direct pay / items entry points (shared claim); the refused GM changes no state.
stored.set('J2', mk('J2')); me = gm('gmB', 'Bob (GM)'); const t0 = total();
await act('J2', 'job-payout', { amount: 1000, requestId: 'x' }); await act('J2', 'job-payout-distribution', { requestId: 'y' });
assert.equal(total(), t0, 'a non-active GM client pays nothing through any job credit entry point');
assert.equal((stored.get('J2').metadata.job.rewardSettlement?.payoutOccurrences ?? []).length, 0, 'and records nothing');
ok('refusal is stateless on every credit entry point');
me = activeGM;

// 3. Interrupted payout (credits applied, settled marker lost), then retry: the Party Fund share is applied once.
Object.assign(actors.A1, { credits: 0, markers: {} }); Object.assign(actors.A2, { credits: 0, markers: {} }); settings.holonetPartyFundBalance = 0; settings.holonetPartyFundLedger = [];
stored.set('J3', mk('J3', { rewardCredits: 1000 }));
failSave = true; await act('J3', 'job-payout-distribution', { amount: 1000, requestId: 'p1', payoutMode: 'splitWithPartyCut', recipientIds: ['actor:A1', 'actor:A2'], partyFundCutPercent: 20 }).catch(() => {});
failSave = false; await act('J3', 'job-payout-distribution', { amount: 1000, requestId: 'p2', payoutMode: 'splitWithPartyCut', recipientIds: ['actor:A1', 'actor:A2'], partyFundCutPercent: 20 });
assert.equal(settings.holonetPartyFundBalance, 200, 'Party Fund share is credited once after an interrupted payout is retried');
assert.equal(actors.A1.credits, 400); assert.equal(actors.A2.credits, 400); assert.equal(total() + settings.holonetPartyFundBalance, 1000, 'credits in = credits reward');
ok('interrupted payout retry never doubles the Party Fund share or the actor credits');

// 4. Item rewards: repeated award of the same items to the same recipient creates them once.
const created = [];
S._resolveJobItemGrantDocuments = async () => ({ createData: [{ name: 'Blaster', type: 'weapon' }], createdNames: ['Blaster'], errors: [] });
ActorEngine.createEmbeddedDocuments = async (actor, _t, items) => { created.push({ actor: actor.id, n: items.length }); return items; };
stored.set('J4', mk('J4'));
const award = (rid, extra = {}) => act('J4', 'award-job-items', { requestId: rid, recipientId: 'actor:A1', distributionMode: 'single-copy', itemUuids: ['Item.blaster1'], ...extra });
await award('i1'); await award('i2'); await Promise.all([award('i3'), award('i4')]);
assert.equal(created.length, 1, 'the same item reward is delivered to the same recipient once');
assert.ok(warnings.some((w) => /already (been )?awarded|already delivered/i.test(w)), 'GM is told it was already awarded');
await award('i5', { recipientId: 'actor:A2' });
assert.equal(created.length, 2, 'a different recipient may still receive the item reward (per recipient, per item)');
ok('item rewards are delivered once per recipient and item; other recipients unaffected');

// 5. Gate ON is untouched by the legacy executor rule (the chain has its own lease): a non-active GM is not refused by this guard.
settings['wp23-settlement-chain'] = true; me = gm('gmB', 'Bob (GM)'); warnings.length = 0;
assert.equal(S._legacyPayoutExecutorAllowed(), true, 'with the switch on the legacy executor rule steps aside');
settings['wp23-settlement-chain'] = false; assert.equal(S._legacyPayoutExecutorAllowed(), false, 'with the switch off a non-active GM is refused');
settings['wp23-settlement-chain'] = true; const before = created.length; await clientOf.run(gm('gmB', 'Bob (GM)'), () => award('i6', { recipientId: 'actor:A1', itemUuids: ['Item.other'] }));
assert.equal(created.length, before, 'item rewards need the active GM client even with the switch on (they are not chain entries)');
settings['wp23-settlement-chain'] = false; activeGM = gm('gmA', 'Alice (GM)');
activeGM = null; me = gm('gmA', 'Alice (GM)'); assert.equal(S._legacyPayoutExecutorAllowed(), false, 'no resolvable active GM fails closed');
ok('executor rule: switch on steps aside, no active GM fails closed');
// 6. Duplicate click, same-request replay and partial failure (one recipient fails, retry): every recipient is paid exactly once overall.
settings['wp23-settlement-chain'] = false; activeGM = gm('gmA', 'Alice (GM)'); me = activeGM;
Object.assign(actors.A1, { credits: 0, markers: {} }); Object.assign(actors.A2, { credits: 0, markers: {} }); settings.holonetPartyFundBalance = 0; settings.holonetPartyFundLedger = [];
stored.set('J6', mk('J6'));
const realCredit = TransactionEngine.executeCreditAdjustment; let failA2 = true;
TransactionEngine.executeCreditAdjustment = async (ctx) => (failA2 && ctx.actor.id === 'A2' ? { success: false, error: 'actor locked' } : realCredit(ctx));
const eachFull = (rid) => act('J6', 'job-payout-distribution', { amount: 500, requestId: rid, payoutMode: 'eachFull', recipientIds: ['actor:A1', 'actor:A2'] });
await eachFull('d1'); // A1 paid, A2 failed
assert.equal(stored.get('J6').metadata.job.rewardSettlement?.payoutOccurrences?.length ?? 0, 0, 'a partial failure is never recorded as settled');
failA2 = false;
await Promise.all([eachFull('d2'), eachFull('d2')]); // duplicate click AND replay of the same request id, both after the failure was fixed
await eachFull('d2');
assert.equal(actors.A1.credits, 500, 'A1 (paid before the failure) is not paid again'); assert.equal(actors.A2.credits, 500, 'A2 is paid once after the retry');
assert.equal((stored.get('J6').metadata.job.rewardSettlement.payoutOccurrences ?? []).length, 1, 'settled exactly once');
ok('partial failure, duplicate click and same-request replay: each recipient paid exactly once');
console.log(`fc063-legacy-payout-containment: ${n} checks passed`);
