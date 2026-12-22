import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// PKG-D1/D2 (owner ruling D-3): progression credit settlement lifecycle against the REAL TransactionEngine + REAL plan application (offline seams copied from
// tests/transaction-engine-cross-client.test.mjs). Level: L1. Real finalizer wiring is covered by tests/progression-finalize-settlement-failure-injection.test.mjs.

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




const S = await import('/systems/foundryvtt-swse/scripts/engine/store/credit-grant-settlement.js');
const { CREDIT_SETTLEMENT_STATUS: ST } = S;
const compile = (target, over = {}) => { const set = { 'system.credits': target }; const rec = S.extractCreditSettlement(buyer, set, { mode: 'levelup', sessionId: over.sessionId ?? 'sess1' }); return { set, rec }; };
const commitRecord = (rec) => { buyer.flags['foundryvtt-swse'] = buyer.flags['foundryvtt-swse'] ?? {}; (buyer.flags['foundryvtt-swse'].progressionCreditSettlements ??= {})[rec.grantId.replace(/\./g, '_')] = clone(rec); };

// 1. extraction: the plan loses the balance write and gains a PENDING record with a stable grantId; no change => no settlement
reset(1000);
let { set, rec } = compile(3000);
assert.equal('system.credits' in set, false); assert.equal(rec.status, ST.PENDING); assert.equal(rec.amount, 2000); assert.equal(rec.targetBalance, 3000);
assert.equal(set[`flags.foundryvtt-swse.progressionCreditSettlements.${rec.grantId}`], rec);
assert.equal(compile(1000).rec, null, 'no delta, no settlement record');
assert.equal(compile(3000, { sessionId: 'sess1' }).rec.grantId, rec.grantId, 'same session => same grantId');
assert.notEqual(compile(3000, { sessionId: 'sess2' }).rec.grantId, rec.grantId);
ok('the plan carries no balance write; the grant is a PENDING record with a stable id');

// 2. settle once; replay (retry, second client, resume after reload) pays exactly once
commitRecord(rec);
let out = await S.settleProgressionCredits(buyer, rec.grantId);
assert.equal(out.status, ST.COMPLETED, JSON.stringify(out.result)); assert.equal(buyer.system.credits, 3000);
out = await S.settleProgressionCredits(buyer, rec.grantId); assert.equal(out.status, ST.COMPLETED); assert.equal(buyer.system.credits, 3000);
const staleCopy = clone(rec);  // a client that still holds the PENDING record from before the first settlement
out = await S.settleProgressionCredits(buyer, staleCopy); assert.equal(buyer.system.credits, 3000, 'a stale PENDING copy cannot pay again (idempotency key)');
assert.equal(Object.values(buyer.flags['foundryvtt-swse'].transactions).filter((t) => t.idempotencyKey === rec.grantId).length, 1);
ok('settlement is idempotent across retries and stale copies');

// 3. crash between stages: finalized with a PENDING record, nothing paid; resume completes it once
reset(1000); ({ set, rec } = compile(1500)); commitRecord(rec);
assert.equal(buyer.system.credits, 1000, 'finalized, not yet settled');
let resumed = await S.resumePendingProgressionCredits(buyer);
assert.equal(resumed.length, 1); assert.equal(resumed[0].status, ST.COMPLETED); assert.equal(buyer.system.credits, 1500);
assert.equal((await S.resumePendingProgressionCredits(buyer)).length, 0, 'nothing left to resume');
ok('a PENDING grant survives the crash window and resumes exactly once');

// 4. definitive failure (e.g. no permission): FAILED, nothing paid, resumable later
reset(1000); ({ rec } = compile(1200)); commitRecord(rec);
buyer.isOwner = false;
out = await S.settleProgressionCredits(buyer, rec.grantId); assert.equal(out.status, ST.FAILED); assert.equal(buyer.system.credits, 1000);
buyer.isOwner = true;
resumed = await S.resumePendingProgressionCredits(buyer); assert.equal(resumed[0].status, ST.COMPLETED); assert.equal(buyer.system.credits, 1200);
ok('a definitive failure is FAILED, pays nothing, and is resumable');

// 5. indeterminate outcome (write failed AND rollback not verified): INDETERMINATE persists, never retried automatically
reset(1000); ({ rec } = compile(1200)); commitRecord(rec);
const realApplyFn = SeamAE.applyMutationPlan;
SeamAE.applyMutationPlan = async function (actor, plan, o) { if (plan?.set?.['system.credits'] !== undefined) { setPath(actor, 'system.credits', plan.set['system.credits']); const e = new Error('write failed after the grant landed'); e.rollbackOutcome = 'INDETERMINATE'; e.partialMutationPossible = true; throw e; } return realApplyFn.call(this, actor, plan, o); };
SnapshotManager.restoreSnapshot = async () => { throw new Error('restore failed'); };
out = await S.settleProgressionCredits(buyer, rec.grantId);
SeamAE.applyMutationPlan = realApplyFn;
assert.equal(out.status, ST.INDETERMINATE, JSON.stringify(out.result));
const balanceAfterIndeterminate = buyer.system.credits;
assert.equal((await S.resumePendingProgressionCredits(buyer)).length, 0, 'INDETERMINATE is not auto-resumed');
out = await S.settleProgressionCredits(buyer, rec.grantId); assert.equal(out.status, ST.INDETERMINATE); assert.equal(buyer.system.credits, balanceAfterIndeterminate, 'a direct retry is blocked too');
ok('an indeterminate settlement persists and blocks automatic retry');

// 6. ledger reconciliation hold: automatic grant refused (FAILED, nothing paid) until a GM resolves, then resumes
reset(1000); ({ rec } = compile(1100)); commitRecord(rec);
buyer.flags['foundryvtt-swse'].ledgerReconciliation = { required: true, since: 1, reason: 'test' };
out = await S.settleProgressionCredits(buyer, rec.grantId); assert.equal(out.status, ST.FAILED); assert.equal(out.result.reconciliationRequired, true); assert.equal(buyer.system.credits, 1000);
await TransactionEngine.resolveLedgerReconciliation(buyer, { user: { isGM: true, id: 'gm1' } });
resumed = await S.resumePendingProgressionCredits(buyer); assert.equal(resumed[0].status, ST.COMPLETED); assert.equal(buyer.system.credits, 1100);
ok('the reconciliation hold blocks automatic grants until a GM resolves it');

// 7. negative delta (a profile wallet below the current balance) settles as a debit, once
reset(1000); ({ rec } = compile(400)); commitRecord(rec); assert.equal(rec.amount, -600);
out = await S.settleProgressionCredits(buyer, rec.grantId); assert.equal(out.status, ST.COMPLETED); assert.equal(buyer.system.credits, 400);
ok('an exact lower wallet settles as one ledgered debit');
// 8. no shared fallback identity: a session without a usable id gets a generated unique id stored in the record; two such grants never share a key
reset(1000);
const g1 = S.extractCreditSettlement(buyer, { 'system.credits': 1100 }, { mode: 'levelup', sessionId: null });
const g2 = S.extractCreditSettlement(buyer, { 'system.credits': 1100 }, { mode: 'levelup', sessionId: 'unknown' });
assert.notEqual(g1.grantId, g2.grantId); assert.equal(g1.grantId.includes('unknown'), false); assert.equal(g1.generatedId, true);
assert.throws(() => S.creditGrantId('a', 'levelup', 'unknown')); assert.throws(() => S.creditGrantId(undefined, 'levelup', 's')); assert.throws(() => S.creditGrantId('a', null, 's'));
ok('grant identity never falls back to a shared value');

// 9. visible recovery: render-time surfacing resumes PENDING/FAILED once, reports INDETERMINATE without retrying, ignores COMPLETED, and respects ownership
const notes = []; const notify = { info: (m) => notes.push(['info', m]), warn: (m) => notes.push(['warn', m]) };
reset(1000); ({ rec } = compile(1300, { sessionId: 'surf1' })); commitRecord(rec);
assert.deepEqual(await S.surfaceCreditSettlements(buyer, { user: { isGM: false }, notify }).then((r) => r.length), 1);
assert.equal(buyer.system.credits, 1300); assert.equal(notes.at(-1)[0], 'info');
assert.equal((await S.surfaceCreditSettlements(buyer, { user: { isGM: false }, notify })).length, 0, 'completed grants are not surfaced again');
reset(1000); ({ rec } = compile(1400, { sessionId: 'surf2' })); commitRecord(rec);
buyer.flags['foundryvtt-swse'].progressionCreditSettlements[rec.grantId].status = ST.INDETERMINATE;
const before = buyer.system.credits;
const rep = await S.surfaceCreditSettlements(buyer, { user: { isGM: true }, notify });
assert.equal(rep[0].status, ST.INDETERMINATE); assert.equal(buyer.system.credits, before, 'INDETERMINATE is reported, never retried'); assert.equal(notes.at(-1)[0], 'warn');
reset(1000); ({ rec } = compile(1500, { sessionId: 'surf3' })); commitRecord(rec);
assert.equal((await S.surfaceCreditSettlements({ ...buyer, isOwner: false }, { user: { isGM: false }, notify })).length, 0, 'a non-owner non-GM cannot trigger settlement'); assert.equal(buyer.system.credits, 1000);
ok('unsettled grants are surfaced; INDETERMINATE is reported only');

// 10. grantExactWallet (follower flow): record then settle, once; a wallet already at the target is a no-op
reset(1000);
let gw = await S.grantExactWallet(buyer, 250, { mode: 'follower-materialize' });
assert.equal(gw.status, ST.COMPLETED, JSON.stringify(gw.result)); assert.equal(buyer.system.credits, 250);
assert.equal((await S.grantExactWallet(buyer, 250, { mode: 'follower-materialize' })).status, ST.NONE);
ok('exact-wallet grants settle through TransactionEngine');
// 11. concurrency (shakedown 2026-12-22, Yarek chargen "Credit adjustment already in progress"): the finalizer's settlement and the sheet render hook's
//     surfacing of the same PENDING grant overlap. One payment, the record ends COMPLETED (never overwritten FAILED), no false warning.
reset(1000); ({ rec } = compile(1250, { sessionId: 'race1' })); commitRecord(rec);
const raceNotes = []; const raceNotify = { info: (m) => raceNotes.push(['info', m]), warn: (m) => raceNotes.push(['warn', m]) };
const finalizerSettle = S.settleProgressionCredits(buyer, rec);
assert.equal(S.isProgressionCreditSettlementInFlight(buyer, rec.grantId), true);
const [fin, surf, again] = await Promise.all([finalizerSettle, S.surfaceCreditSettlements(buyer, { user: { isGM: true }, notify: raceNotify }), S.settleProgressionCredits(buyer, rec.grantId)]);
assert.equal(fin.status, ST.COMPLETED, JSON.stringify(fin.result)); assert.equal(again, fin, 'a concurrent direct call shares the in-flight settlement (same outcome object)');
assert.equal(again.status, ST.COMPLETED); assert.deepEqual(surf, [], 'the render hook skips a grant that is being settled');
assert.equal(buyer.system.credits, 1250, 'paid exactly once');
assert.equal(buyer.flags['foundryvtt-swse'].progressionCreditSettlements[rec.grantId].status, ST.COMPLETED, 'record not overwritten FAILED');
assert.equal(raceNotes.length, 0, 'no "already in progress" or FAILED warning');
assert.equal(S.isProgressionCreditSettlementInFlight(buyer, rec.grantId), false, 'flight released');
// repeated finalization requests after completion: no second payment, no second ledger entry
const ledgerBefore = Object.keys(buyer.flags['foundryvtt-swse'].transactions ?? {}).length;
const rep2 = await Promise.all([S.settleProgressionCredits(buyer, rec), S.settleProgressionCredits(buyer, rec)]);
assert.ok(rep2.every((r) => r.status === ST.COMPLETED)); assert.equal(buyer.system.credits, 1250);
assert.equal(Object.keys(buyer.flags['foundryvtt-swse'].transactions ?? {}).length, ledgerBefore, 'no extra ledger entry');
// two different grants on one actor are not coalesced (no lost award)
reset(1000); const ga = compile(1100, { sessionId: 'raceA' }).rec; commitRecord(ga);
const [ra] = await Promise.all([S.settleProgressionCredits(buyer, ga)]);
const gb = compile(1300, { sessionId: 'raceB' }).rec; commitRecord(gb);
const rb = await S.settleProgressionCredits(buyer, gb);
assert.equal(ra.status, ST.COMPLETED); assert.equal(rb.status, ST.COMPLETED); assert.equal(buyer.system.credits, 1300, 'both distinct grants paid');
ok('concurrent and repeated settlement of one grant pays once without a false failure; distinct grants are not lost');
process.stdout.write('progression-credit-settlement: ok\n');
