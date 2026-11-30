import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };
const { SWSEActorBase } = await import('../scripts/actors/base/swse-actor-base.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
// (The test harness substitutes a fake ActorEngine for the absolute path; the method imports it the same way, so a recording stub observes it.)
// F-ACT-010: regainForcePoints goes through the typed Force Point ledger (ActorEngine.gainForcePoints), never a raw system.forcePoints.value update.
const calls = []; const real = { gain: ActorEngine.gainForcePoints, update: ActorEngine.updateActor };
ActorEngine.gainForcePoints = async (actor, amount) => { calls.push(['gain', amount]); return { gained: amount }; };
ActorEngine.updateActor = async (actor, patch) => { calls.push(['update', patch]); };
const regain = (fp, amount) => SWSEActorBase.prototype.regainForcePoints.call({ system: { forcePoints: fp }, name: 'T' }, amount);
try {
  let r = await regain({ value: 1, max: 5 }, null);
  assert.deepEqual(r, { success: true, newValue: 5, regained: 4 }); assert.deepEqual(calls.splice(0), [['gain', 4]], 'full recovery is a typed gain of the missing points');
  r = await regain({ value: 4, max: 5 }, 3);
  assert.deepEqual(r, { success: true, newValue: 5, regained: 1 }); assert.deepEqual(calls.splice(0), [['gain', 1]], 'a gain is clamped to the pool');
  r = await regain({ value: 5, max: 5 }, null);
  assert.equal(r.regained, 0); assert.deepEqual(calls.splice(0), [], 'nothing to regain: no write at all');
  r = await regain({ value: 0, max: 0 }, null);
  assert.equal(r.regained, 0); assert.deepEqual(calls.splice(0), [], 'no Force Point pool: no write');
  assert.equal((await SWSEActorBase.prototype.regainForcePoints.call({ system: {} }, null)).success, false);
} finally { ActorEngine.gainForcePoints = real.gain; ActorEngine.updateActor = real.update; }
console.log('actor-regain-force-points-ledger OK');
