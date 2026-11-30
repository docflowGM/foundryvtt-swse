import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// F-TAL-001: owned-item state (Force Adept weapon attune/empower, readiness) goes through ActorEngine.updateOwnedItems; an unowned item is updated directly.
const { fakeActorEngineCallLog } = await import('./helpers/foundry-shim/fakes/actor-engine.fake.mjs');
const { updateOwnedItemState } = await import('/systems/foundryvtt-swse/scripts/engine/talent/owned-item-state.js');
const embedded = [];
const actor = { id: 'A1', items: [], updateEmbeddedDocuments: async (n, u) => { embedded.push([n, u]); return u; } };
const owned = { id: 'W1', actor, update: async () => { throw new Error('owned items must not be updated directly'); } };
fakeActorEngineCallLog.length = 0;
await updateOwnedItemState(owned, { 'flags.foundryvtt-swse.forceItem': { attuned: { attackBonus: 1 } } });
assert.deepEqual(embedded, [['Item', [{ _id: 'W1', 'flags.foundryvtt-swse.forceItem': { attuned: { attackBonus: 1 } } }]]]);
assert.equal(fakeActorEngineCallLog.at(-1).method, 'updateOwnedItems');
let direct = null;
await updateOwnedItemState({ id: 'W2', update: async (u) => { direct = u; } }, { 'system.discarded': false });
assert.deepEqual(direct, { 'system.discarded': false }, 'unowned item: direct update');
console.log('talent-owned-item-state-governed OK');
