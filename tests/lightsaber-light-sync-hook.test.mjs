import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const handlers = []; globalThis.Hooks = { on: (name, fn) => handlers.push({ name, fn }), once() { throw new Error('no one-shot listeners'); }, callAll() {} };
globalThis.game = { ...(globalThis.game || {}), user: { id: 'me' } };
const { LightsaberLightSync } = await import('/systems/foundryvtt-swse/scripts/utils/lightsaber-light-sync.js');
// F-CUS-005: the token light is written only by the client that made the change, for a relevant lightsaber change, bound to the real update.
const synced = []; const real = LightsaberLightSync.syncActorTokenLight; LightsaberLightSync.syncActorTokenLight = async (actor, item) => { synced.push([actor.id, item.id]); };
try {
  LightsaberLightSync.registerAutoSyncHooks();
  assert.deepEqual(handlers.map((h) => h.name), ['updateItem'], 'one updateItem hook; no preUpdateItem + one-shot listener');
  const fire = handlers[0].fn;
  const actor = { id: 'a1' };
  const saber = { id: 's1', type: 'weapon', name: 'Blue Lightsaber', system: {}, isEmbedded: true, actor };
  fire(saber, { system: { active: true } }, {}, 'me');
  assert.deepEqual(synced.splice(0), [['a1', 's1']], 'own relevant change syncs');
  fire(saber, { system: { active: true } }, {}, 'someone-else'); assert.deepEqual(synced.splice(0), [], "another user's update does not write from this client");
  fire(saber, { system: { notes: 'x' } }, {}, 'me'); assert.deepEqual(synced.splice(0), [], 'irrelevant change');
  fire({ ...saber, name: 'Blaster', type: 'weapon' }, { system: { active: true } }, {}, 'me'); assert.deepEqual(synced.splice(0), [], 'not a lightsaber');
  fire({ ...saber, isEmbedded: false }, { system: { active: true } }, {}, 'me'); assert.deepEqual(synced.splice(0), [], 'world items are ignored');
  fire(saber, { flags: { 'foundryvtt-swse': { bladeColor: 'red' } } }, {}, 'me'); assert.equal(synced.splice(0).length, 1, 'flag changes also sync');
} finally { LightsaberLightSync.syncActorTokenLight = real; }
console.log('lightsaber-light-sync-hook OK');
