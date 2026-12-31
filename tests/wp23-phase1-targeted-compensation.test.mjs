import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// WP-23 phase 1 (FC-037/070/100/102/106): targeted compensation + pending-settlement marker, REAL TransactionEngine + REAL plan application, offline seams (L1, one client).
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
globalThis.foundry.utils.getProperty ??= (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
globalThis.foundry.utils.flattenObject ??= (o, pre = '') => Object.entries(o).reduce((r, [k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.assign(r, globalThis.foundry.utils.flattenObject(v, `${pre}${k}.`)) : (r[`${pre}${k}`] = v, r)), {});

const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const SeamAE = (await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js')).ActorEngine;
const RealAE = (await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href)).ActorEngine;
const { SnapshotManager } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/snapshot-manager.js');
const { listPendingSettlements } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-recovery.js');
const { swseLogger } = await import('/systems/foundryvtt-swse/scripts/utils/logger.js');
for (const lvl of ['info', 'warn', 'error', 'debug', 'log']) if (swseLogger[lvl]) swseLogger[lvl] = () => {};
for (const k of ['applyMutationPlan', '_rollbackTransactionalPlan', 'restoreSnapshotVerified', '_validateRecoverySnapshot', '_rewriteTemporaryIds']) SeamAE[k] = RealAE[k];

let n = 0;
const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const clone = (v) => JSON.parse(JSON.stringify(v));
const setPath = (o, p, v) => { const parts = p.split('.'); let t = o; for (let i = 0; i < parts.length - 1; i++) t = (t[parts[i]] ??= {}); const last = parts.at(-1); if (last.startsWith('-=')) delete t[last.slice(2)]; else t[last] = clone(v); };

// ---- world model: one purchaser with an item collection, strict-mode snapshot restore that NEVER verifies (the localhost behavior, FC-070)
const mkItems = (list = []) => { const c = { contents: list, get: (id) => c.contents.find((i) => i.id === id), };
  c[Symbol.iterator] = function* () { yield* c.contents; }; return c; };
const mkItem = (id, name, type = 'equipment') => ({ id, name, type, system: { qty: 1 }, toObject() { return clone({ _id: this.id, name: this.name, type: this.type, system: this.system }); } });
let buyer; let stage; let wpGate = true; let conflictWrite = null;
const world = new Map();
const reset = (credits = 1000) => {
  buyer = { id: 'buyer', name: 'Buyer', type: 'character', isOwner: true, system: { credits }, flags: {}, items: mkItems([mkItem('i-old', 'Old Pack')]), effects: [] };
  world.clear(); world.set('buyer', buyer);
  stage = { failAfterSet: false, failAdd: false, seen: [] }; conflictWrite = null;
};
globalThis.game = { ...(globalThis.game ?? {}), actors: { get: (id) => world.get(id) }, user: { isGM: true, id: 'u1', name: 'GM' }, settings: { get: (_s, k) => (k === 'wp23-settlement-chain' ? wpGate : undefined) } };
SnapshotManager.createSnapshot = async (a, label) => ({ schemaVersion: 2, scope: 'full-actor', timestamp: 1, label, data: {} });
SnapshotManager.getSnapshot = () => ({ schemaVersion: 2, scope: 'full-actor' });
SnapshotManager.restoreSnapshot = async () => false;             // strict mode: the whole-actor restore never verifies

SeamAE._validateMutationPlan = () => {}; SeamAE.recalcAll = async () => {};
SeamAE._applyCreateOps = async () => {}; SeamAE._applyUpdateOps = async () => {};
SeamAE._applyDeleteOps = async (a, del) => { for (const id of del?.items ?? []) a.items.contents = a.items.contents.filter((i) => i.id !== id); };
SeamAE._applySetOps = async (a, set) => { stage.seen.push(Object.keys(set ?? {})); for (const [k, v] of Object.entries(set ?? {})) setPath(a, k, v); if (stage.failAfterSet) throw new Error('write failed after the set landed'); if (conflictWrite) { conflictWrite(a); conflictWrite = null; } };
SeamAE._applyAddOps = async (a, add) => { for (const d of add?.items ?? []) a.items.contents.push(mkItem(`n-${a.items.contents.length}-${d.name}`, d.name, d.type)); if (stage.failAdd && (add?.items?.length ?? 0) > 0) throw new Error('embedded add failed'); };
SeamAE.createEmbeddedDocuments = async (a, _n, docs) => { for (const d of docs) a.items.contents.push(mkItem(d._id, d.name, d.type)); };
SeamAE.captureRecoverySnapshot = async () => ({ schemaVersion: 2, scope: 'full-actor', items: [], effects: [], data: {} });
SeamAE.restoreFromSnapshot = async () => ({ success: false, exact: false });

const plan = () => ({ add: { items: [{ name: 'Blaster', type: 'weapon' }] } });
const buy = (p = plan(), cost = 400) => TransactionEngine.executeMutationTransaction({ actor: buyer, mutationPlan: p, cost, transactionContext: 'store-purchase', audit: { items: [{ name: 'Blaster' }] } }, { source: 'wp23p1.test', validate: false, rederive: false });
const names = () => buyer.items.contents.map((i) => i.name).sort();

// 1. GATE OFF: unchanged legacy behavior (failing-first on main too): the whole-actor restore fails on strict mode, the purchase is left half-applied, no marker is written.
{ wpGate = false; reset(); stage.failAdd = true;
  const r = await buy();
  assert.equal(r.success, false); assert.equal(r.rollbackFailed, true, 'legacy: whole-actor restore reports failure'); assert.equal(buyer.system.credits, 600, 'legacy: credits stay spent');
  assert.equal(listPendingSettlements(buyer).length, 0); ok('gate off: legacy behavior and no marker'); }

// 2. GATE ON, failure after the credits and record landed and the item add failed: credits and the audit record are put back, the failed add leaves nothing, definitive rollback, marker cleared.
{ wpGate = true; reset(); stage.failAdd = true;
  const r = await buy();
  assert.equal(r.success, false); assert.equal(r.rolledBack, true); assert.equal(r.compensation, 'TARGETED'); assert.notEqual(r.indeterminate, true);
  assert.equal(buyer.system.credits, 1000, 'credits restored by the targeted undo (FC-070)'); assert.deepEqual(names(), ['Old Pack'], 'the partial item add was removed, the old item untouched');
  assert.equal(Object.keys(buyer.flags?.['foundryvtt-swse']?.transactions ?? {}).length, 0, 'no Success record is left for a failed purchase');
  assert.equal(listPendingSettlements(buyer).length, 0, 'marker cleared after a verified undo'); ok('gate on: targeted undo restores credits, record and items; marker cleared'); }

// 3. The marker is on the actor BEFORE the first save (FC-102/106) and is gone after success.
{ wpGate = true; reset(); let during = null;
  const seam = SeamAE._applyAddOps; SeamAE._applyAddOps = async (a, add) => { if (add?.items?.length) during = listPendingSettlements(a).map((m) => m.transactionId); return seam(a, add); };
  const r = await buy(); SeamAE._applyAddOps = seam;
  assert.equal(r.success, true); assert.equal(during.length, 1, 'a pending record existed while the saves were running'); assert.equal(listPendingSettlements(buyer).length, 0); assert.equal(buyer.system.credits, 600);
  ok('marker written before the first save, cleared after the last'); }

// 4. A client lost mid-way: the marker stays and says what was started (nothing clears it automatically).
{ wpGate = true; reset(); const seam = SeamAE._applyAddOps; SeamAE._applyAddOps = async () => { const e = new Error('connection lost'); e.lost = true; throw e; };
  SnapshotManager.restoreSnapshot = async () => false;
  // simulate the lost client by making the targeted undo itself impossible: the credits were changed by someone else in between
  conflictWrite = null; const seamSet = SeamAE._applySetOps; let calls = 0;
  SeamAE._applySetOps = async (a, set) => { calls += 1; await seamSet(a, set); if (calls === 2) setPath(a, 'system.credits', 123); };
  const r = await buy(); SeamAE._applyAddOps = seam; SeamAE._applySetOps = seamSet;
  const pending = listPendingSettlements(buyer);
  assert.equal(r.success, false); assert.equal(pending.length, 1, 'the unfinished settlement stays recorded'); assert.equal(pending[0].context, 'store-purchase'); assert.equal(pending[0].creditsBefore, 1000);
  ok('an unfinished settlement leaves a visible marker'); }

// 5. A CONFLICT: another writer changed the credits after the purchase wrote them. The targeted undo must NOT overwrite it: indeterminate, evidence, marker stays, credits keep the other writer's value.
{ wpGate = true; reset(); stage.failAdd = true;
  const seamSet = SeamAE._applySetOps; let calls = 0;
  SeamAE._applySetOps = async (a, set) => { calls += 1; await seamSet(a, set); if (calls === 2) setPath(a, 'system.credits', 777); };   // the other writer, right after the purchase's own write
  const r = await buy(); SeamAE._applySetOps = seamSet;
  assert.equal(r.success, false); assert.equal(r.indeterminate, true); assert.equal(r.rolledBack, undefined);
  assert.equal(buyer.system.credits, 777, 'the other writer\'s value is left untouched'); assert.ok(r.evidence.conflicts.some((c) => c.path === 'system.credits'));
  assert.equal(listPendingSettlements(buyer).length, 1); ok('conflict: nothing overwritten, indeterminate with evidence, marker stays'); }

// 6. Targeted undo leaves UNRELATED concurrent changes alone (the whole-actor restore would have reverted them): an item the player picked up meanwhile survives.
{ wpGate = true; reset(); stage.failAdd = true;
  const seamAdd = SeamAE._applyAddOps; SeamAE._applyAddOps = async (a, add) => { if (add?.items?.length) a.items.contents.push(mkItem('i-found', 'Found Medpac', 'equipment')); return seamAdd(a, add); };
  const r = await buy(); SeamAE._applyAddOps = seamAdd;
  assert.equal(r.rolledBack, true); assert.deepEqual(names(), ['Found Medpac', 'Old Pack'], 'only this purchase\'s item was removed'); ok('unrelated concurrent item survives the undo'); }

// 7. Removed items are re-created with their original id (store rollback / system removal flows).
{ wpGate = true; reset(); const { captureTargetedRecovery, compensateTargeted } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-recovery.js');
  const cap = captureTargetedRecovery(buyer, [{ delete: { items: ['i-old'] } }]);
  buyer.items.contents = []; const out = await compensateTargeted(buyer, cap, { source: 't' });
  assert.equal(out.restored, true); assert.ok(buyer.items.get('i-old'), 'same id'); ok('a removed item comes back with its original id'); }

// 8. An unsupported plan shape (a -= unset, a non-item delete) is never "undone" silently.
{ const { captureTargetedRecovery, compensateTargeted } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-recovery.js'); reset();
  const cap = captureTargetedRecovery(buyer, [{ set: { 'flags.x.-=y': null } }]); const out = await compensateTargeted(buyer, cap, {});
  assert.equal(out.restored, false); assert.match(String(out.error), /cannot be undone/); ok('unsupported plan shapes refuse instead of guessing'); }

console.log(`wp23-phase1-targeted-compensation: ${n} checks passed`);
