import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } }; registerFoundryPathLoader(); installFoundryShimGlobals();
const api = { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.foundry = { ...(globalThis.foundry ?? {}), applications: { ...(globalThis.foundry?.applications ?? {}), api, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, apps: {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
const { SWSERollEngine } = await import('../scripts/engine/rolls/swse-roll-engine.js');
// Custom (Dice Console) rolls are categorised from their roll type, never from the free-text label the player typed.
const roll = { total: 12, formula: '1d20', dice: [], terms: [] };
for (const label of ['Sneak attack', 'Force lightning', 'Initiative bonus', 'Damage test', 'Custom Roll']) {
  assert.equal(SWSERollEngine._categorizeResult(roll, { rollType: 'custom-roll', label }), 'roll', `custom roll labelled "${label}" keeps the neutral roll shell`);
}
// real categories are unchanged
assert.equal(SWSERollEngine._categorizeResult(roll, { rollType: 'skill' }), 'skill');
assert.equal(SWSERollEngine._categorizeResult(roll, { label: 'Longsword Attack' }), 'attack');

// keep/drop dice: dropped dice stay visible (struck through), kept dice are listed as before
const dice4 = { type: 'dice', faces: 6, results: [{ result: 6, active: true }, { result: 5, active: true }, { result: 4, active: true }, { result: 1, active: false }] };
const parts = SWSERollEngine._buildParts({ roll, context: {}, breakdown: [dice4], d20: null, category: 'roll' });
assert.deepEqual(parts.find((p) => p.kind === 'dice'), { kind: 'dice', label: 'd6 →', value: '6 · 5 · 4' });
assert.deepEqual(parts.find((p) => p.kind === 'dropped'), { kind: 'dropped', label: 'Dropped', value: '1' });
const none = SWSERollEngine._buildParts({ roll, context: {}, breakdown: [{ ...dice4, results: dice4.results.slice(0, 3) }], d20: null, category: 'roll' });
assert.equal(none.find((p) => p.kind === 'dropped'), undefined, 'no dropped part when nothing was dropped');
const d20pair = { type: 'dice', faces: 20, results: [{ result: 17, active: true }, { result: 3, active: false }] };
assert.equal(SWSERollEngine._buildParts({ roll, context: {}, breakdown: [d20pair], d20: { result: 17, isNat20: false, isNat1: false }, category: 'roll' }).find((p) => p.kind === 'dropped').value, '3');
// the dropped part is styled distinctly
assert.match(fs.readFileSync('styles/system/chat-card-v2.css', 'utf8'), /part--dropped/);
console.log('custom-roll-card-presentation OK');
