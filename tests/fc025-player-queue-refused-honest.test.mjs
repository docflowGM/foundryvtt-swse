import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-025: an ordinary player cannot write the world-scoped GM approval queues. Production entry points must say so plainly,
// queue nothing, spend nothing, and never throw uncaught. Offline: game.settings.set refuses like Foundry does for a default player.
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
const notes = [];
installFoundryShimGlobals({ game: { user: { isGM: false, id: 'p1', name: 'Player' }, users: [], actors: { get: () => null },
  settings: { settings: { has: () => true }, get: () => [], set: async () => { throw new Error('User Player lacks permission to create Setting'); } } },
  ui: { notifications: { info: m => notes.push(['info', m]), warn: m => notes.push(['warn', m]), error: m => notes.push(['error', m]) } } });
console.warn = () => {};
let hookFired = false; globalThis.Hooks = { callAll: () => { hookFired = true; }, on() {}, once() {} };

const { ResaleService } = await import('/systems/foundryvtt-swse/scripts/engine/store/resale-service.js');
const { guardGmQueueWrite, GM_REQUEST_NOT_DELIVERED } = await import('/systems/foundryvtt-swse/scripts/engine/requests/gm-queue-write.js');
const actor = { id: 'a1', name: 'Hero', items: { get: () => ({ name: 'Old Blaster', type: 'weapon' }) } };

{ // resale: the enqueue is refused; the result says so, the player is told once, no GM hook fires
  const r = await ResaleService.requestItemSale({ actor, itemId: 'i1', quantity: 1, quote: { ok: false, reasons: ['NO_CANONICAL_SOURCE'] } });
  assert.deepEqual([r.success, r.error], [false, 'gm-unreachable']);
  assert.match(r.message, /could not reach the GM/); assert.match(r.message, /Nothing was spent or changed/); assert.match(r.message, /ask your GM/);
  assert.equal(notes.filter(([k]) => k === 'error').length, 1);
  assert.equal(hookFired, false, 'no swseStoreSaleRequested for a request nobody received');
}
{ // the guard itself: success passes through silently
  notes.length = 0;
  assert.deepEqual(await guardGmQueueWrite(async () => {}, 'request'), { ok: true });
  assert.equal(notes.length, 0);
  const bad = await guardGmQueueWrite(async () => { throw new Error('x'); }, 'request', { notify: false });
  assert.deepEqual([bad.ok, bad.error], [false, GM_REQUEST_NOT_DELIVERED]); assert.equal(notes.length, 0, 'notify:false leaves telling the player to the caller');
}
console.log('fc025-player-queue-refused-honest: ok');

globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: B => class extends B {}, DialogV2: class {} };
globalThis.foundry.utils ??= {};
globalThis.foundry.utils.deepClone ??= v => JSON.parse(JSON.stringify(v));
globalThis.foundry.utils.randomID ??= () => Math.random().toString(36).slice(2, 10);
// store checkout: the approval-request submit that checkout() calls for approval-gated cart lines
{
  const { submitStoreItemApprovalRequest } = await import('/systems/foundryvtt-swse/scripts/apps/store/store-checkout.js');
  notes.length = 0; hookFired = false;
  const r = await submitStoreItemApprovalRequest(actor, [{ name: 'Heavy Repeater', finalCost: 5000, cost: 5000 }]);
  assert.equal(r.success, false);
  assert.match(r.error, /could not reach the GM/); assert.match(r.error, /Nothing was spent or changed/); assert.match(r.error, /ask your GM/);
  assert.equal(hookFired, false, 'no swseStoreApprovalRequested for a request nobody received');
  assert.equal(notes.length, 0, 'the caller shows r.error once; the guard stays quiet here so the player is not told twice');
}
console.log('fc025 store-checkout approval: ok');
