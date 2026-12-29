import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
const { SWSERollEngine } = await import('../scripts/engine/rolls/swse-roll-engine.js');
// FC-093: a roll with no target number must not claim success or failure.
const roll = { total: 14 };
for (const dc of [undefined, null, '', '  ', 'abc']) {
  assert.equal(SWSERollEngine._buildOutcome({ roll, context: { dc }, category: 'skill' }), null, `dc=${JSON.stringify(dc)} yields no verdict`);
}
assert.equal(SWSERollEngine._buildOutcome({ roll, context: {}, category: 'skill' }), null);
// A real DC (including 0 as a number) still produces a verdict
assert.equal(SWSERollEngine._buildOutcome({ roll, context: { dc: 15 }, category: 'skill' }).label, 'Failure');
assert.equal(SWSERollEngine._buildOutcome({ roll, context: { dc: '12' }, category: 'skill' }).label, 'Success');
assert.equal(SWSERollEngine._buildOutcome({ roll, context: { dc: 0 }, category: 'skill' }).label, 'Success');
console.log('roll-outcome-no-dc-semantics: ok');
