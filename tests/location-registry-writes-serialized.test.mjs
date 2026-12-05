import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = { callAll: () => {}, on: () => {}, once: () => {} };
// F-GAL-007: the location registry is ONE world-setting array. Concurrent mutators (upsert, delete, library import) each read the array, change it and
// write it back; before the shared queue, two overlapping calls both read the same array and the second write erased the first.
let stored = [];
globalThis.game = { user: { isGM: true, id: 'gm' }, settings: { settings: new Map(), get: () => JSON.parse(JSON.stringify(stored)), set: async (_ns, _k, v) => { await new Promise(r => setTimeout(r, 10)); stored = JSON.parse(JSON.stringify(v)); } } };
const { LocationRegistryService } = await import('../scripts/locations/location-registry-service.js');
await Promise.all([
  LocationRegistryService.upsertLocation({ id: 'alpha', name: 'Alpha' }),
  LocationRegistryService.upsertLocation({ id: 'beta', name: 'Beta' }),
  LocationRegistryService.upsertLocation({ id: 'gamma', name: 'Gamma' })
]);
assert.deepEqual(stored.map(r => r.id).sort(), ['alpha', 'beta', 'gamma'], 'three overlapping upserts all survive');
await Promise.all([
  LocationRegistryService.deleteLocation('alpha'),
  LocationRegistryService.upsertLocation({ id: 'delta', name: 'Delta' })
]);
assert.deepEqual(stored.map(r => r.id).sort(), ['beta', 'delta', 'gamma'], 'an overlapping delete and upsert both take effect');
// a rejected write never poisons the queue
const realSet = game.settings.set; let fail = true;
game.settings.set = async (...a) => { if (fail) { fail = false; throw new Error('boom'); } return realSet(...a); };
await assert.rejects(() => LocationRegistryService.upsertLocation({ id: 'bad', name: 'Bad' }), /boom/);
await LocationRegistryService.upsertLocation({ id: 'epsilon', name: 'Epsilon' });
assert.ok(stored.some(r => r.id === 'epsilon'), 'the queue continues after a failed write');
console.log('location-registry-writes-serialized OK');
