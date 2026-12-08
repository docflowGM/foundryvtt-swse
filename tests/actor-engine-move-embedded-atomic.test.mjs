import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// V2 realignment Phase 3D.2: the governed flag API (ActorEngine.updateActorFlags / unsetActorFlag) is the single gate for actor flag writes (A-02).
// It always ran a full recalcAll(actor) after the write, which makes a mechanical reroute of bookkeeping flag writes (encounter-use markers, state
// notes) a behavior change: one extra derived recalculation per write. `options.recalc === false` lets such callers use the gate with exactly the
// old semantics; the default (recalc) is unchanged for every existing caller.
// Real ActorEngine imported by file path (same technique as tests/ti4c0-g06-rollback-verification.test.mjs). Level: L1, offline.

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
// F-ACT-002: ActorEngine.moveEmbeddedDocuments deleted from the source BEFORE creating on the target, so a failed create lost the item.
// It now creates first, deletes second, and rolls the created copies back if the source delete fails: a move is all-or-nothing.
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { SWSELogger } = await import('/systems/foundryvtt-swse/scripts/core/logger.js');
for (const l of ['log', 'info', 'warn', 'error', 'debug']) if (SWSELogger[l]) SWSELogger[l] = () => {};
ActorEngine.recalcAll = async () => {};
function world({ failCreate = false, failDelete = false, failRollback = false } = {}) {
  const log = [];
  const mk = (name, initial) => {
    const items = new Map(initial.map((o) => [o._id, o]));
    return {
      name, items, id: name,
      getEmbeddedCollection: () => ({ get: (id) => (items.has(id) ? { toObject: () => structuredClone(items.get(id)) } : undefined) }),
      async deleteEmbeddedDocuments(_n, ids) { log.push([name, 'delete', ids]); if (name === 'source' && failDelete) throw new Error('delete refused'); if (name === 'target' && failRollback) throw new Error('rollback refused'); for (const id of ids) items.delete(id); return ids; },
      async createEmbeddedDocuments(_n, data) { log.push([name, 'create', data.map((d) => d.name)]); if (failCreate) throw new Error('create refused'); return data.map((d, i) => { const _id = `new${items.size + i}`; items.set(_id, { ...d, _id }); return { id: _id, ...d }; }); }
    };
  };
  return { log, source: mk('source', [{ _id: 's1', name: 'Blaster', type: 'weapon' }]), target: mk('target', []) };
}
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

// 1. success: the item ends up on the target only, created BEFORE it is deleted from the source
{ const w = world(); const created = await ActorEngine.moveEmbeddedDocuments(w.source, w.target, 'Item', ['s1']);
  assert.equal(created.length, 1); assert.equal(w.source.items.size, 0); assert.equal(w.target.items.size, 1);
  assert.deepEqual(w.log.map((e) => `${e[0]}:${e[1]}`), ['target:create', 'source:delete'], 'create first, delete second'); ok('success moves the item, creating before deleting'); }
// 2. the target create fails: the item is STILL on the source (the old order lost it) and nothing was deleted
{ const w = world({ failCreate: true });
  await assert.rejects(() => ActorEngine.moveEmbeddedDocuments(w.source, w.target, 'Item', ['s1']), /create refused/);
  assert.equal(w.source.items.size, 1, 'the item was not lost'); assert.equal(w.target.items.size, 0); assert(!w.log.some((e) => e[1] === 'delete'), 'nothing was deleted'); ok('failed create loses nothing'); }
// 3. the source delete fails after the create: the created copy is rolled back, so the item is not duplicated
{ const w = world({ failDelete: true });
  await assert.rejects(() => ActorEngine.moveEmbeddedDocuments(w.source, w.target, 'Item', ['s1']), /delete refused/);
  assert.equal(w.source.items.size, 1); assert.equal(w.target.items.size, 0, 'the copy on the target was rolled back'); ok('failed delete rolls the copy back (no duplication)'); }
// 4. both the delete and the rollback fail: the error says so (a duplicate may exist and needs a GM)
{ const w = world({ failDelete: true, failRollback: true });
  await assert.rejects(() => ActorEngine.moveEmbeddedDocuments(w.source, w.target, 'Item', ['s1']), /rollback failed|duplicate/i);
  ok('a failed rollback is reported, not hidden'); }
// 5. validation is unchanged
await assert.rejects(() => ActorEngine.moveEmbeddedDocuments(w0().source, w0().target, 'Item', ['missing']), /not found/); ok('unknown id still rejected');
function w0() { return world(); }
console.log('actor-engine move embedded atomic: ok');
