import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
// F-FRC-004 / F-TAL-012: one governed Dark Side Score writer; DSPEngine owns the arithmetic.
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { increaseDarkSideScore } = await import('/systems/foundryvtt-swse/scripts/engine/darkside/dark-side-score-writer.js');
const calls = []; const saved = ActorEngine.updateActor;
ActorEngine.updateActor = async (actor, updates, options) => { calls.push({ updates, options }); return actor; };
const actor = (value, log) => ({ name: 'T', system: { darkSide: { value }, ...(log ? { dspLog: log } : {}) }, _source: { system: { darkSide: { value } } } });
try {
  let r = await increaseDarkSideScore(actor(3), 2, 'test reason', { guardKey: 'k' });
  assert.deepEqual(r, { before: 3, after: 5, delta: 2 });
  assert.equal(calls[0].updates['system.darkSide.value'], 5);
  const entry = calls[0].updates['system.dspLog'].at(-1);
  assert.equal(entry.reason, 'test reason'); assert.equal(entry.delta, 2); assert.equal(entry.before, 3); assert.equal(entry.after, 5); assert.equal(typeof entry.round, 'number'); assert.equal(typeof entry.timestamp, 'number');
  assert.deepEqual(calls[0].options, { meta: { guardKey: 'k' } }, 'the guard key is passed through');
  // an existing log is preserved (appended, never replaced)
  calls.length = 0; await increaseDarkSideScore(actor(1, [{ reason: 'old' }]), 1, 'new');
  assert.deepEqual(calls[0].updates['system.dspLog'].map((e) => e.reason), ['old', 'new']); assert.deepEqual(calls[0].options, {});
  // zero / negative / invalid amounts and a missing actor are no-ops (no write)
  calls.length = 0;
  for (const bad of [0, -2, 'x', NaN]) assert.deepEqual(await increaseDarkSideScore(actor(4), bad, 'r'), { before: 0, after: 0, delta: 0 });
  assert.deepEqual(await increaseDarkSideScore(null, 1, 'r'), { before: 0, after: 0, delta: 0 });
  assert.equal(calls.length, 0, 'no ActorEngine write for a no-op');
} finally { ActorEngine.updateActor = saved; }
// the talent modules use the shared writer; no private copies remain; arithmetic goes through DSPEngine.getNextValue
const sith = readFileSync('scripts/engine/talent/sith-talent-actions.js', 'utf8'); const adept = readFileSync('scripts/engine/talent/force-adept-talent-actions.js', 'utf8');
for (const src of [sith, adept]) { assert.match(src, /dark-side-score-writer\.js/); assert.doesNotMatch(src, /async function increaseDarkSideScore/); assert.doesNotMatch(src, /'system\.darkSide\.value':/); }
assert.match(readFileSync('scripts/engine/poison/poison-engine.js', 'utf8'), /DSPEngine\.getNextValue\(targetActor, darkSideIncrease\)/);
assert.match(readFileSync('scripts/engine/force/alchemy/force-alchemy-mechanics-service.js', 'utf8'), /DSPEngine\.getNextValue\(actor, dspCost\)/);
console.log('dark side score writer: ok');
