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




// PKG-B1 / D-3: cross-client behavior of TransactionEngine credit adjustments, stated at the level the engine can actually guarantee.
//  - SAME idempotency key from two clients holding the same stale view: both compute the same absolute target, so the balance converges and the ledger keeps ONE entry.
//  - DIFFERENT keys from overlapping stale views: a lost update is NOT prevented (no cross-client lock exists); it is DETECTED by ledger continuity and corrected once by a GM.
// Live multi-client timing remains POST_MERGE_FOUNDRY_ACCEPTANCE; this models the stale-view interleavings offline.
const adjust = (amount, key, ctx = 'gm-credit-adjustment') => TransactionEngine.executeCreditAdjustment({ actor: buyer, amount, reason: 'grant', transactionContext: ctx, idempotencyKey: key }, { source: 'cross-client-test' });
// A "client" is simulated by running the engine against a stale copy of the wallet document that shares the same persisted store.
const staleViewOf = (store) => ({ ...store, system: { ...store.system }, flags: JSON.parse(JSON.stringify(store.flags ?? {})) });
const runOnStaleView = async (stale, amount, key) => {
  const real = world.get('buyer');
  world.set('buyer', stale);                       // this client's game.actors still shows the stale document
  let out; try { out = await TransactionEngine.executeCreditAdjustment({ actor: stale, amount, reason: 'grant', transactionContext: 'gm-credit-adjustment', idempotencyKey: key }, { source: 'cross-client-test' }); } finally { world.set('buyer', real); }
  // the stale client's persisted write lands on the shared server document (last write wins per path)
  for (const k of ['system.credits']) setPath(real, k, stale.system.credits);
  real.flags['foundryvtt-swse'] = real.flags['foundryvtt-swse'] ?? {};
  real.flags['foundryvtt-swse'].transactions = { ...(real.flags['foundryvtt-swse'].transactions ?? {}), ...(stale.flags['foundryvtt-swse']?.transactions ?? {}) };
  return out;
};

// 1. same key, two clients with the same stale base: balance converges, one ledger entry per transaction id, key present
reset(1000);
const a = staleViewOf(buyer), b = staleViewOf(buyer);
await runOnStaleView(a, 200, 'grant-X');
await runOnStaleView(b, 200, 'grant-X');
assert.equal(buyer.system.credits, 1200, 'both computed the same absolute target: paid once');
assert.ok(TransactionEngine.findTransactionByIdempotencyKey(buyer, 'grant-X'));
ok('same key from two stale clients converges to one payment');

// 2. a client whose view already includes the commit sees the key and does nothing (stale-state refresh)
const fresh = staleViewOf(buyer);
let r = await TransactionEngine.executeCreditAdjustment({ actor: fresh, amount: 200, reason: 'grant', transactionContext: 'gm-credit-adjustment', idempotencyKey: 'grant-X' }, { source: 'cross-client-test' });
assert.equal(r.duplicate, true); assert.equal(fresh.system.credits, 1200);
ok('a refreshed client reports the duplicate');

// 3. different keys, same stale base: the lost update is DETECTED (never prevented). Nothing is auto-corrected; a GM must confirm the exact group and amount.
const reconState = () => TransactionEngine.getLedgerReconciliationState(buyer);
reset(1000);
const c = staleViewOf(buyer), d = staleViewOf(buyer);
await runOnStaleView(c, 100, 'grant-1');     // writes 1100
await runOnStaleView(d, 50, 'grant-2');      // stale base 1000 -> writes 1050, overwriting the 100
assert.equal(buyer.system.credits, 1050, 'the lost update is real: 100 is missing');
let report = TransactionEngine.inspectLedger(buyer);
assert.equal(report.status, 'NEEDS_RECONCILIATION', JSON.stringify(report.reasons));
const group = report.overlapGroups[0];
assert.equal(group.identified, true); assert.equal(group.lostDelta, 100);
assert.equal(buyer.system.credits, 1050, 'inspection never changes credits');
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: false }, confirm: { groupId: group.groupId, amount: 100 } })).status, 'denied');
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true } })).status, 'unconfirmed', 'no confirmation, no correction');
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true }, confirm: { groupId: group.groupId, amount: 999 } })).status, 'unconfirmed', 'wrong amount refused');
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true }, confirm: { groupId: 'nope', amount: 100 } })).status, 'unconfirmed', 'unknown group refused');
assert.equal(buyer.system.credits, 1050);
ok('lost update is detected; unauthorized or unconfirmed corrections change nothing');

// 4. confirmed correction applies once; replay (double click, second GM, retry) cannot pay twice
let fixed = await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true, id: 'gm1' }, confirm: { groupId: group.groupId, amount: 100 } });
assert.equal(fixed.status, 'corrected', JSON.stringify(fixed)); assert.equal(buyer.system.credits, 1150);
for (const u of ['gm1', 'gm2']) {
  const again = await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true, id: u }, confirm: { groupId: group.groupId, amount: 100 } });
  assert.ok(['clean', 'duplicate', 'unconfirmed'].includes(again.status), again.status); assert.equal(buyer.system.credits, 1150, 'replay never pays twice');
}
assert.equal(TransactionEngine.inspectLedger(buyer).status, 'CLEAN');
ok('a confirmed correction is ledgered and applies exactly once');

// 5. a clean ledger needs no correction
reset(1000);
await adjust(10, 'k1'); await adjust(20, 'k2');
assert.equal(TransactionEngine.inspectLedger(buyer).status, 'CLEAN');
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true } })).status, 'clean');
ok('sequential adjustments chain; no correction applies');

// 6. duplicate physical records for one key: evidence preserved, logically one settlement, never auto-corrected
reset(1000);
await adjust(200, 'dup-k');
const tx0 = Object.values(buyer.flags['foundryvtt-swse'].transactions)[0];
buyer.flags['foundryvtt-swse'].transactions['copy-of-record'] = { ...clone(tx0), id: 'copy-of-record' };
report = TransactionEngine.inspectLedger(buyer);
assert.equal(report.status, 'INDETERMINATE'); assert.equal(report.duplicateKeyRecords.length, 1);
assert.equal(Object.keys(buyer.flags['foundryvtt-swse'].transactions).length, 2, 'both physical records preserved');
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true }, confirm: { groupId: 'x', amount: 200 } })).status, 'indeterminate');
assert.equal(buyer.system.credits, 1200, 'duplicate records never create or remove credits');
ok('duplicated records are preserved as evidence and block automatic correction');

// 7. a missing record / non-ledger writer: unexplained gap is INDETERMINATE, never corrected
reset(1000);
await adjust(10, 'g1'); buyer.system.credits = 5000;     // a writer outside the ledger
await adjust(20, 'g2');
report = TransactionEngine.inspectLedger(buyer);
assert.equal(report.status, 'INDETERMINATE'); assert.ok(report.unexplainedGaps.length >= 1);
assert.equal((await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true }, confirm: { groupId: 'x', amount: 1 } })).status, 'indeterminate');
assert.equal(buyer.system.credits, 5020);
ok('an unexplained gap is INDETERMINATE and is never corrected automatically');

// 8. INDETERMINATE persists across restarts: the classification derives only from persisted flags
const persisted = JSON.parse(JSON.stringify({ system: buyer.system, flags: buyer.flags, id: buyer.id }));
assert.equal(TransactionEngine.inspectLedger(persisted).status, 'INDETERMINATE');
ok('classification is identical from persisted state (restart-safe)');

// 9. post-commit read-back flags reconcileRequired AND sets the durable marker; automatic settlements are then refused, GM contexts still work
reset(1000);
const realApplyFn = SeamAE.applyMutationPlan;
SeamAE.applyMutationPlan = async function (actor, plan) { setPath(actor, 'system.credits', 1); for (const [k, v] of Object.entries(plan.set)) if (k !== 'system.credits') setPath(actor, k, v); };
r = await adjust(100, 'k-rb'); SeamAE.applyMutationPlan = realApplyFn;
assert.equal(r.success, true); assert.equal(r.reconcileRequired, true, JSON.stringify(r));
assert.equal(reconState().required, true, 'durable marker set');
const auto = await adjust(5, 'auto-1', 'store-credit-adjustment');
assert.equal(auto.success, false); assert.equal(auto.reconciliationRequired, true);
const autoRetry = await adjust(5, 'auto-1', 'store-credit-adjustment');
assert.equal(autoRetry.success, false, 'the retry stays blocked (no unsafe automatic retry)');
const gmAdj = await adjust(5, 'gm-1');
assert.equal(gmAdj.success, true, 'an authorized GM adjustment is still possible');
assert.equal((await TransactionEngine.resolveLedgerReconciliation(buyer, { user: { isGM: false } })).status, 'denied');
assert.equal(reconState().required, true);
assert.equal((await TransactionEngine.resolveLedgerReconciliation(buyer, { user: { isGM: true, id: 'gm1' }, note: 'reviewed' })).status, 'resolved');
assert.equal(reconState().required, false); assert.equal(reconState().history.length >= 1, true, 'history preserved');
assert.equal((await adjust(5, 'auto-2', 'store-credit-adjustment')).success, true, 'automatic settlements resume after GM resolution');
ok('read-back failure marks the wallet; automatic retries are blocked until a GM resolves it');

// 10. interrupted correction: the correction's own outcome is retried through the same key and cannot double-apply
reset(1000);
const e = staleViewOf(buyer), f = staleViewOf(buyer);
await runOnStaleView(e, 100, 'i-1'); await runOnStaleView(f, 50, 'i-2');
const g2 = TransactionEngine.inspectLedger(buyer).overlapGroups[0];
const realApply2 = SeamAE.applyMutationPlan; let fail = true;
SeamAE.applyMutationPlan = async function (...a) { if (fail) { fail = false; throw new Error('interrupted'); } return realApply2.apply(this, a); };
const interrupted = await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true }, confirm: { groupId: g2.groupId, amount: 100 } });
SeamAE.applyMutationPlan = realApply2;
assert.notEqual(interrupted.status, 'corrected'); assert.equal(buyer.system.credits, 1050, 'failed correction left the balance untouched');
const retried = await TransactionEngine.applyLedgerCorrection(buyer, { user: { isGM: true }, confirm: { groupId: g2.groupId, amount: 100 } });
assert.equal(retried.status, 'corrected', JSON.stringify(retried)); assert.equal(buyer.system.credits, 1150);
ok('an interrupted correction can be retried and applies exactly once');
process.stdout.write('transaction-engine-cross-client: ok\n');
