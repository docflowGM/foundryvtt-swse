import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-EQP-001: effects embedded on an OWNED item are created/updated/deleted through governed ActorEngine helpers that recalculate the owning actor.
// the shim maps the absolute specifier to a fake; load the REAL engine by file URL
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const log = [];
const recalcOriginal = ActorEngine.recalcAll;
ActorEngine.recalcAll = async (a) => { log.push(['recalc', a.id]); };
const item = {
  createEmbeddedDocuments: async (n, d, o) => { log.push(['create', n, d.length, o.source]); return d; },
  updateEmbeddedDocuments: async (n, d, o) => { log.push(['update', n, d.length, o.source]); return d; },
  deleteEmbeddedDocuments: async (n, ids, o) => { log.push(['delete', n, ids.join(','), o.source]); return ids; }
};
const actor = { id: 'A1' };
try {
  await ActorEngine.createOwnedItemEffects(actor, item, [{ name: 'e', changes: [] }], { source: 's1' });
  await ActorEngine.updateOwnedItemEffects(actor, item, [{ _id: 'x', disabled: true }], { source: 's2' });
  await ActorEngine.deleteOwnedItemEffects(actor, item, ['x', 'y'], { source: 's3' });
  assert.deepEqual(log, [['create', 'ActiveEffect', 1, 's1'], ['recalc', 'A1'], ['update', 'ActiveEffect', 1, 's2'], ['recalc', 'A1'], ['delete', 'ActiveEffect', 'x,y', 's3'], ['recalc', 'A1']]);
  await assert.rejects(() => ActorEngine.createOwnedItemEffects(null, item, []), /no actor/);
  await assert.rejects(() => ActorEngine.deleteOwnedItemEffects(actor, item, 'x'), /id array/);
  await assert.rejects(() => ActorEngine.createOwnedItemEffects(actor, {}, []), /owned item/);
} finally { ActorEngine.recalcAll = recalcOriginal; }
console.log('actor-engine-owned-item-effects OK');
