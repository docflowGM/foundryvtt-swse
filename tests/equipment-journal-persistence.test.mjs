// The equipment journal must survive a real Foundry document update, which expands dotted keys at every depth (arrays included).
// Live failure (Yarek): the first draw committed, its journal entry came back nested, and every weapon was locked as "equipment-journal-unreadable".
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
foundry.applications ??= {}; foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {}, DialogV2: class {} };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { InventoryEngine } = await import('/systems/foundryvtt-swse/scripts/engine/inventory/InventoryEngine.js');
const C = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-coordinator.js');
const J = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-transaction-journal.js');
const CR = await import('/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js');
const D = await import('/systems/foundryvtt-swse/scripts/sheets/v2/equipment-reconcile-dialog.js');
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { installCoordinatorHarness, REC, setPath } = await import('./helpers/equipment-coordinator-harness.mjs');

const clone = (v) => JSON.parse(JSON.stringify(v));
/** foundry.utils.expandObject semantics: arrays are mapped and nested objects are expanded too. */
const expand = (v) => { if (Array.isArray(v)) return v.map(expand); if (!v || typeof v !== 'object') return v; const out = {}; for (const [k, x] of Object.entries(v)) setPathRaw(out, k, expand(x)); return out; };
const setPathRaw = (o, path, value) => { const ks = path.split('.'); const last = ks.pop(); for (const k of ks) o = (o[k] ??= {}); o[last] = value; };
const h = installCoordinatorHarness(ActorEngine);
ActorEngine.updateActor = async (actor, data) => { for (const [k, v] of Object.entries(data)) setPath(actor, k, expand(clone(v))); };

const pistol = (id) => ({ id, name: 'DH-23', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: 'weapon-blaster-pistol' } } }, system: { ...REC('STOWED', null, []) } });
const actorOf = (...items) => { items.get = (id) => items.find((i) => i.id === id); return { id: 'yarek', name: 'Yarek', type: 'character', items, system: { size: 'Medium' }, flags: { 'foundryvtt-swse': {} } }; };
const log = [];
const deps = { ...h.deps, ledger: new Map(), now: () => 5, resolveActionCost: async () => 'move', isLightsaber: async () => false, currentUserId: () => 'gm',
  spendAction: async (_a, _t, meta) => { log.push(meta.requestId); return { allowed: true, committed: true }; }, spendMarkerPresent: async (_a, id) => log.includes(id) };
const ready = (a, id = 'p') => CR.getWeaponReadiness(a, id, { resolveSpecies: h.deps.resolveSpecies });
const draw = (a, id = 'p', arm = 'natural-arm-1') => InventoryEngine.requestWeaponPosture(a, { type: 'ready', itemId: id, appendageIds: [arm], grip: 'one-handed' }, { deps });
const journalOf = (a) => a.flags['foundryvtt-swse'].equipmentTxn;

// 1. draw -> readable journal -> ready -> stow and draw again; one spend per change
const a = actorOf(pistol('p'), pistol('q'));
assert.equal((await draw(a)).ok, true);
assert.equal(J.readJournal(journalOf(a)).status, 'valid', JSON.stringify(J.readJournal(journalOf(a)).issues));
assert.equal(ready(a).ready, true, 'placed in a hand = drawn');
assert.equal(ready(clone2(a)).ready, true, 'still ready after a reload');
assert.equal((await draw(a, 'q', 'natural-arm-2')).ok, true);
assert.equal((await InventoryEngine.requestWeaponPosture(a, { type: 'stow', itemId: 'p' }, { deps })).ok, true);
assert.equal(ready(a).ready, false);
assert.equal(log.length, 3);
function clone2(x) { const items = clone(Array.from(x.items)); return { ...actorOf(...items), flags: clone(x.flags) }; }

// 2. the live state: a schema-1 entry expanded by the update. Withheld, diagnosed, recovered exactly.
const broken = (() => {
  const b = clone2(a); const entries = J.readJournal(journalOf(a)).entries;
  b.flags['foundryvtt-swse'].equipmentTxn = expand({ schemaVersion: 1, entries: clone(entries) });
  return b;
})();
const rawBefore = JSON.stringify(journalOf(broken));
const locked = ready(broken, 'q');
assert.equal(locked.ready, false); assert.deepEqual(locked.gates, ['equipment-journal-unreadable']);
assert.match(CR.describeAttackBlock(broken, broken.items.get('q'), { resolveSpecies: h.deps.resolveSpecies }), /equipment history is unreadable/);
const diag = await C.diagnoseEquipmentJournal(broken, deps);
assert.equal(diag.status, 'invalid'); assert.equal(diag.issues[0].code, 'ENTRY_PATHS_EXPANDED'); assert.match(diag.issues[0].message, /entries\[0\]\.items\[0\]/);
assert.equal(diag.recovery.status, 'recoverable'); assert.equal(diag.entries[0].spend, 'committed'); assert.equal(diag.entries[0].spendMarker, true);
assert.equal(JSON.stringify(journalOf(broken)), rawBefore, 'diagnosis writes nothing');

const GM = { context: C.GM_LOCAL_CONTEXT };
assert.equal((await C.recoverEquipmentJournal(broken, { ...GM, digest: 'f'.repeat(64) }, deps)).status, 'STALE_STATE');
assert.equal((await C.recoverEquipmentJournal(broken, { ...GM, digest: diag.digest }, { ...deps, isGm: () => false })).status, 'REJECTED_NOT_GM');
assert.equal((await C.recoverEquipmentJournal(broken, { digest: diag.digest }, deps)).status, 'NO_AUTHORITATIVE_EXECUTOR');
assert.equal(JSON.stringify(journalOf(broken)), rawBefore);

const saved = []; const items = JSON.stringify(broken.items);
const ui = (extra) => ({ coordinatorDeps: deps, isGm: () => true, notify: { info() {}, warn() {} }, save: (t) => saved.push(t), confirm: async () => true, ...extra });
assert.equal(await D.inspectEquipmentJournal(broken, ui({ confirm: async () => false })), false);
assert.equal(JSON.stringify(journalOf(broken)), rawBefore, 'cancel changes nothing');
assert.equal(await D.inspectEquipmentJournal(broken, ui()), true);
assert.deepEqual(JSON.parse(saved[0]), JSON.parse(rawBefore), 'the original is exported first');
assert.deepEqual(J.readJournal(journalOf(broken)).entries, J.readJournal(journalOf(a)).entries, 'exactly the original record');
assert.deepEqual(JSON.parse(broken.flags['foundryvtt-swse'].equipmentTxnRecovery.receipts[0].original), JSON.parse(rawBefore));
assert.equal(JSON.stringify(broken.items), items, 'no weapon changed'); assert.equal(log.length, 3, 'no action spent');
assert.equal(ready(broken, 'q').ready, true); assert.equal(ready(broken, 'p').ready, false);

// 3. an unfinished entry stays unfinished after recovery and goes to the existing GM reconciliation
const half = clone2(a);
half.flags['foundryvtt-swse'].equipmentTxn = expand({ schemaVersion: 1, entries: clone(J.readJournal(journalOf(a)).entries).map((e, i) => (i === 1 ? { ...e, phase: 'APPLIED' } : e)) });
await D.inspectEquipmentJournal(half, ui());
assert.deepEqual(ready(half, 'q').gates, ['unresolved-equipment-transaction']);

// 4. nothing is guessed: any other damage is refused and kept
const good = clone(J.readJournal(journalOf(a)).entries); const v1 = (f) => { const e = clone(good); f(e); return { schemaVersion: 1, entries: e }; };
for (const [name, raw] of Object.entries({
  schema: { schemaVersion: 9, entries: [] }, container: { schemaVersion: 1, entries: {} }, digest: v1((e) => { delete e[0].planDigest; }), phase: v1((e) => { e[0].phase = 'DONE'; }),
  spend: v1((e) => { e[0].spend = { state: 'free' }; }), duplicate: v1((e) => { e[1].requestId = e[0].requestId; }), foreign: expand(v1((e) => { e[0].items[0].target['system.other'] = 1; })), lost: expand(v1((e) => { e[0].items[0].beforeAbsent = []; })),
})) {
  const x = clone2(a); x.flags['foundryvtt-swse'].equipmentTxn = clone(raw);
  const d = await C.diagnoseEquipmentJournal(x, deps);
  assert.equal(d.status, 'invalid', name); assert.equal(d.recovery.status, 'unrecoverable', name); assert.ok(d.recovery.blockers.length, name);
  assert.equal((await C.recoverEquipmentJournal(x, { ...GM, digest: d.digest }, deps)).status, 'UNRECOVERABLE', name);
  assert.deepEqual(journalOf(x), raw, name); assert.equal(ready(x, 'q').ready, false, name);
  assert.equal((await draw(x)).ok, false, name);
}
for (const raw of [undefined, { schemaVersion: 1, entries: [] }, { schemaVersion: 2, entries: [] }]) { const x = actorOf(pistol('p')); if (raw) x.flags['foundryvtt-swse'].equipmentTxn = raw; assert.equal((await draw(x)).ok, true); assert.equal(ready(x).ready, true); }

// 5. a journal write that does not persist is a failed write: no weapon is touched, nothing is spent
const lossy = actorOf(pistol('p')); const keep = ActorEngine.updateActor; ActorEngine.updateActor = async () => {};
const failed = await draw(lossy); ActorEngine.updateActor = keep;
assert.equal(failed.status, 'JOURNAL_WRITE_FAILED'); assert.equal(lossy.items.get('p').system.weaponPosture, 'STOWED'); assert.equal(ready(lossy).ready, false);
// 6. an inventory row says "equipped" for a held weapon (not for the old markers, which a draw never updates)
{
  const { RowTransformers } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/context/RowTransformers.js');
  const x = actorOf({ ...pistol('p'), system: { ...REC('STOWED', null, []), equipped: false } }, { ...pistol('q'), system: { ...REC('STOWED', null, []), equipped: true } });
  for (const i of x.items) i.actor = x;
  assert.equal((await draw(x)).ok, true);
  assert.equal(RowTransformers.toInventoryRow(x.items.get('p'), true).equipped, true, 'drawn');
  assert.equal(RowTransformers.toInventoryRow(x.items.get('q'), true).equipped, false, 'stowed despite the old marker');
}
console.log('PASS equipment journal persistence and recovery');
