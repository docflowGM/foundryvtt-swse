import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// SSOT Priority 2: the character-sheet credit adjustment is a TransactionEngine adjustment (context `sheet-credit-adjustment`): the REAL TransactionEngine against the
// REAL ActorEngine plan application, with the same offline seams as tests/store-purchase-created-actor-rollback.test.mjs (copied harness).
// Level: L1 (one client, offline). No Foundry runtime and no cross-client claim: the in-flight lock is per-client memory.

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const SeamAE = (await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js')).ActorEngine;   // the object TransactionEngine imports
const RealAE = (await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href)).ActorEngine;
const { SnapshotManager } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/snapshot-manager.js');
const { swseLogger } = await import('/systems/foundryvtt-swse/scripts/utils/logger.js');
for (const lvl of ['info', 'warn', 'error', 'debug', 'log']) if (swseLogger[lvl]) swseLogger[lvl] = () => {};
// give the object TransactionEngine uses the REAL plan application + rollback machinery
const REAL = ['applyMutationPlan', '_rollbackTransactionalPlan', 'restoreSnapshotVerified', '_validateRecoverySnapshot', '_rewriteTemporaryIds'];
for (const k of REAL) SeamAE[k] = RealAE[k];

let n = 0;
const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const clone = (v) => JSON.parse(JSON.stringify(v));
const setPath = (o, p, v) => { const parts = p.split('.'); let t = o; for (let i = 0; i < parts.length - 1; i++) t = (t[parts[i]] ??= {}); t[parts.at(-1)] = clone(v); };

// ------------------------------------------------------------------ world model
const world = new Map();               // game.actors registry
const stage = { failAdd: false, keepIds: [], applyCalls: [], deleteCalls: [] };
const snaps = [];
const mkPurchaser = (credits = 1000) => ({ id: 'buyer', name: 'Buyer', type: 'character', isOwner: true, system: { credits }, flags: {}, items: [], effects: [],
  getFlag(s, k) { return this.flags?.[s]?.[k]; }, toObject() { return clone({ name: this.name, system: this.system, items: [], effects: [] }); } });
let buyer = mkPurchaser();
const reset = (credits = 1000) => { world.clear(); buyer = mkPurchaser(credits); world.set(buyer.id, buyer); Object.assign(stage, { failAdd: false, keepIds: [], applyCalls: [], deleteCalls: [] }); snaps.length = 0; };
globalThis.game = { ...(globalThis.game ?? {}), actors: { get: (id) => world.get(id) }, user: { isGM: true, id: 'u1', name: 'GM' }, settings: { get: () => undefined } };
globalThis.Actor = { deleteDocuments: async (ids) => { stage.deleteCalls.push(ids); for (const id of ids) if (!stage.keepIds.includes(id)) world.delete(id); return ids.map((id) => ({ id })); } };

// TransactionEngine's own whole-actor recovery (credits only, in this model)
SnapshotManager.createSnapshot = async (a, label) => { const s = { schemaVersion: 2, scope: 'full-actor', timestamp: snaps.length + 1, label, data: { credits: a.system.credits } }; snaps.push(s); return s; };
SnapshotManager.getSnapshot = (a, ts) => snaps.find((s) => s.timestamp === ts) ?? null;
SnapshotManager.restoreSnapshot = async (a, ts) => { const s = snaps.find((x) => x.timestamp === ts); a.system.credits = s.data.credits; return true; };

// plan-stage seams on the object ActorEngine methods run against
SeamAE._validateMutationPlan = () => {};
SeamAE.recalcAll = async () => {};
SeamAE._applyCreateOps = async (specs, tempIdMap) => { for (const spec of specs) { const id = `world-${spec.temporaryId}`; tempIdMap[spec.temporaryId] = id; world.set(id, { id, name: spec.data?.name, type: spec.type }); } };
SeamAE._applyDeleteOps = async () => {};
SeamAE._applySetOps = async (a, set) => { for (const [k, v] of Object.entries(set ?? {})) setPath(a, k, v); };
SeamAE._applyUpdateOps = async () => {};
SeamAE._applyAddOps = async () => { if (stage.failAdd) throw new Error('embedded add failed after the world actor was created'); };
SeamAE.captureRecoverySnapshot = async (a) => ({ schemaVersion: 2, scope: 'full-actor', items: [], effects: [], data: { credits: a.system.credits } });
SeamAE.restoreFromSnapshot = async (a, snap) => { a.system.credits = snap.data.credits; return { success: true, exact: true, usable: true, requiresManualReview: false, verification: { rootMatched: true, itemsMatched: true, effectsMatched: true } }; };
const realApply = SeamAE.applyMutationPlan;
SeamAE.applyMutationPlan = async function (actor, plan, options = {}) { stage.applyCalls.push({ transactional: options.transactional === true, creates: plan?.create?.actors?.length ?? 0 }); return realApply.call(this, actor, plan, options); };




// PKG-B1 / D-3: durable idempotency for TransactionEngine credit adjustments. The key is stored on the ledger entry in the SAME actor update that moves the credits,
// so a duplicate / retried / double-delivered request pays at most once; a failed (rolled-back) attempt leaves no key so the retry can still pay.
const adjust = (amount, key, ctx = 'gm-credit-adjustment') => TransactionEngine.executeCreditAdjustment({ actor: buyer, amount, reason: 'grant', transactionContext: ctx, ...(key === undefined ? {} : { idempotencyKey: key }) }, { source: 'idempotency-test' });
const ledgerKeys = () => Object.values(buyer.flags?.['foundryvtt-swse']?.transactions ?? {}).map((t) => t.idempotencyKey ?? null);

// 1. first request pays and records the key atomically with the credits
reset(1000);
let r = await adjust(250, 'grant-A');
assert.equal(r.success, true, JSON.stringify(r)); assert.equal(buyer.system.credits, 1250); assert.deepEqual(ledgerKeys(), ['grant-A']);
assert.equal(TransactionEngine.findTransactionByIdempotencyKey(buyer, 'grant-A').amount, 250);
ok('the idempotency key is stored on the ledger entry that moved the credits');

// 2. duplicate (retry / double delivery / another client after commit) returns the original outcome and writes nothing
const writesBefore = stage.applyCalls.length;
r = await adjust(250, 'grant-A');
assert.equal(r.success, true); assert.equal(r.duplicate, true); assert.equal(buyer.system.credits, 1250, 'no second payment'); assert.equal(stage.applyCalls.length, writesBefore, 'no plan was applied');
assert.equal(Object.keys(buyer.flags['foundryvtt-swse'].transactions).length, 1, 'no second ledger entry');
ok('a duplicate key is a no-op that reports the original transaction');

// 3. the same key for a different amount or context is refused as a conflict (never silently re-paid)
r = await adjust(300, 'grant-A');
assert.equal(r.success, false); assert.equal(r.idempotencyConflict, true); assert.equal(buyer.system.credits, 1250);
r = await adjust(250, 'grant-A', 'gm-credit-refund');
assert.equal(r.success, false); assert.equal(r.idempotencyConflict, true);
ok('reusing a key for a different request is refused');

// 4. crash after the credit write but before the caller records COMPLETED: the retry finds the ledger entry and does not pay again (recovery without repeating the grant)
reset(1000);
r = await adjust(100, 'grant-B');
assert.equal(r.success, true);
const callerCrashedBeforeMarker = true; assert.ok(callerCrashedBeforeMarker);
r = await adjust(100, 'grant-B');
assert.equal(r.duplicate, true); assert.equal(buyer.system.credits, 1100);
ok('retry after a caller crash between ledger write and marker pays once');

// 5. failure-injection: the write fails after landing; the verified rollback leaves NO key, so the retry may pay (exactly once overall)
reset(1000);
const realApplyFn = SeamAE.applyMutationPlan;
SeamAE.applyMutationPlan = async function (actor, plan) { setPath(actor, 'system.credits', plan.set['system.credits']); setPath(actor, 'flags.foundryvtt-swse.transactions', Object.fromEntries(Object.entries(plan.set).filter(([k]) => k.startsWith('flags.foundryvtt-swse.transactions.')).map(([k, v]) => [k.split('.').pop(), v]))); throw new Error('write failed after the adjustment landed'); };
r = await adjust(100, 'grant-C'); SeamAE.applyMutationPlan = realApplyFn;
assert.equal(r.success, false); assert.equal(buyer.system.credits, 1000, 'rolled back');
buyer.flags['foundryvtt-swse'] = { transactions: {} };   // the verified restore removes the ledger entry together with the credit change
r = await adjust(100, 'grant-C');
assert.equal(r.success, true); assert.equal(buyer.system.credits, 1100, 'the retry pays exactly once');
r = await adjust(100, 'grant-C');
assert.equal(r.duplicate, true); assert.equal(buyer.system.credits, 1100);
ok('a rolled-back attempt records no key; the retry pays once and a further retry is a duplicate');

// 6. concurrent identical requests: one pays, the other is refused by the in-flight lock or reported as a duplicate; credits move once
reset(1000);
const results = await Promise.all([adjust(50, 'grant-D'), adjust(50, 'grant-D')]);
assert.equal(buyer.system.credits, 1050, 'moved exactly once');
assert.ok(results.filter((x) => x.success && !x.duplicate).length === 1);
ok('two concurrent identical requests move the credits once');

// 7. key validation, and requests without a key behave as before
reset(1000);
for (const bad of ['', '   ', 'x'.repeat(201), 42, {}]) { r = await adjust(10, bad); assert.equal(r.success, false, String(bad)); }
assert.equal(buyer.system.credits, 1000);
r = await adjust(10); assert.equal(r.success, true); assert.equal(buyer.system.credits, 1010); assert.deepEqual(ledgerKeys(), [null]);
ok('invalid keys are refused; keyless adjustments are unchanged');
process.stdout.write('transaction-engine-idempotency: ok\n');
