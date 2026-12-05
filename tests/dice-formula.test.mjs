import assert from 'node:assert/strict';
import { validateDiceFormula, normalizeExplodingAlias, buildGuidedFormula, describeFormula, MAX_FORMULA_LENGTH } from '../scripts/engine/roll/dice-formula.js';
// The native parser is Foundry-only; offline we inject a stand-in that accepts whatever our whitelist lets through. Native acceptance of each owner
// example is a live-Foundry acceptance item (Roll.validate), recorded in docs/audits/command-system-architecture.md.
const Roll = { validate: (f) => !/^\s*$/.test(f) && !/[+\-*/]\s*$/.test(f) };
const ok = (f) => validateDiceFormula(f, { Roll });
// owner examples pass pre-validation unchanged
for (const f of ['3d6kh2', '4d6dl', '2d20kh', '2d20kl', '3d4x', '4d10r1', '2d8+1d6+5', '{4d6,2d8}kh', '1d20 + 5', '4d6cs>=5']) assert.equal(ok(f).ok, true, f);
// exclamation alias is narrow
assert.equal(normalizeExplodingAlias('3d4!'), '3d4x');
assert.equal(normalizeExplodingAlias('2d6! + 1d8!'), '2d6x + 1d8x');
assert.equal(normalizeExplodingAlias('1d20!=5'), '1d20!=5', 'comparison is not rewritten');
assert.equal(ok('3d4!').formula, '3d4x'); assert.equal(ok('3d4!').aliased, true); assert.equal(ok('3d4x').aliased, false);
// safety limits and whitelist
assert.equal(ok('').ok, false);
assert.equal(ok('x'.repeat(MAX_FORMULA_LENGTH + 1)).ok, false);
assert.equal(ok('1d20 + @abilities.str.mod').ok, false, 'no data references');
assert.equal(ok('1d20; process.exit()').ok, false, 'no script characters');
assert.equal(ok('1d20 + Math.max(1,2)').ok, false);
assert.equal(ok('101d6').ok, false); assert.equal(ok('100d6 + 100d6 + 1d6').ok, false); assert.equal(ok('1d1001').ok, false); assert.equal(ok('1d0').ok, false);
assert.equal(ok('1d20 +').ok, false, 'native parser rejection is surfaced');
assert.equal(validateDiceFormula('1d20', { Roll: null }).ok, false, 'no parser, no roll');
assert.equal(validateDiceFormula('1d20', { Roll: { validate() { throw new Error('boom'); } } }).ok, false);
// guided builder emits native syntax
assert.equal(buildGuidedFormula({ quantity: 3, die: 6, keep: { mode: 'highest', count: 2 } }), '3d6kh2');
assert.equal(buildGuidedFormula({ quantity: 4, die: 6, drop: { mode: 'lowest' } }), '4d6dl');
assert.equal(buildGuidedFormula({ quantity: 2, die: 20, keep: { mode: 'highest' } }), '2d20kh');
assert.equal(buildGuidedFormula({ quantity: 2, die: 20, keep: { mode: 'lowest' } }), '2d20kl');
assert.equal(buildGuidedFormula({ quantity: 3, die: 4, explode: true }), '3d4x');
assert.equal(buildGuidedFormula({ quantity: 4, die: 10, rerollOnce: 1 }), '4d10r1');
assert.equal(buildGuidedFormula({ quantity: 2, die: 8, rerollRepeat: 2, modifier: 3 }), '2d8rr2 + 3');
assert.equal(buildGuidedFormula({ quantity: 1, die: 20, modifier: -2 }), '1d20 - 2');
assert.equal(buildGuidedFormula({ quantity: 5, die: 10, successAtLeast: 8 }), '5d10cs>=8');
assert.throws(() => buildGuidedFormula({ die: 7 }), /Choose d4/); assert.throws(() => buildGuidedFormula({ quantity: 0 }), /at least 1/);
assert.throws(() => buildGuidedFormula({ keep: { mode: 'highest' }, drop: { mode: 'lowest' } }), /either keep or drop/);
assert.throws(() => buildGuidedFormula({ keep: { mode: 'middle' } }), /highest or lowest/);
for (const f of [buildGuidedFormula({ quantity: 3, die: 6, keep: { mode: 'highest', count: 2 }, modifier: 1 })]) assert.equal(ok(f).ok, true);
// display-only breakdown
assert.deepEqual(describeFormula('3d6kh2 + 1d8x + 5').map((p) => [p.quantity, p.faces, p.modifiers]), [[3, 6, 'kh2'], [1, 8, 'x']]);
console.log('dice-formula OK');
