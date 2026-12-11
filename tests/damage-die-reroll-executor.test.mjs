// Phase 5C Amendment 02 Part 1: damage-die reroll executor (Assured Attack, Rebellion Era Campaign Guide p.28), owner review of PR #1199 applied:
// the reroll is OPTIONAL (explicit choice), every die of the damage roll is eligible, the executor is a protected-domain file, and it fails closed.
// Uses stub dice terms shaped like Foundry's DiceTerm/Roll surface; live Foundry v13 Roll confirmation is a separate acceptance gate (register row).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
const { collectDamageDieRerollDeclarations, rerollDamageDice } = await import('/systems/foundryvtt-swse/scripts/engine/combat/damage-die-reroll.js');

const rule = { id: 'assured-attack', type: 'DAMAGE_DIE_REROLL', trigger: 'successfulAttack', target: 'lowestDie', outcome: 'keepSecond', sourceName: 'Assured Attack' };
const actorWith = (...rules) => ({ items: [{ type: 'feat', name: 'Assured Attack', id: 'f1', system: { abilityMeta: { damageRerolls: rules } } }] });
const die = (faces, values) => ({ faces, results: values.map((result) => ({ result, active: true })), _total: values.reduce((a, b) => a + b, 0) });
const mkRoll = (terms, flat = 0, mult = 1) => { const r = { terms, flat, mult, _evaluateTotal() { return this.terms.reduce((a, t) => a + (t._total ?? t.total ?? 0), 0) * this.mult + this.flat; } }; r._total = r._evaluateTotal(); return r; };
let rolled = []; const roller = (v) => async (faces) => { rolled.push(faces); return v; };
let asked = []; const yes = async (info) => { asked.push(info); return true; }; const no = async (info) => { asked.push(info); return false; };

// declarations: only the printed lowestDie selection is read
assert.equal(collectDamageDieRerollDeclarations(actorWith(rule)).length, 1);
assert.equal(collectDamageDieRerollDeclarations(actorWith({ ...rule, target: 'highestDie' })).length, 0);
assert.equal(collectDamageDieRerollDeclarations(actorWith({ ...rule, type: 'SOMETHING' })).length, 0);
assert.equal(collectDamageDieRerollDeclarations({ items: [] }).length, 0);

// OPTIONAL: owning the feat never rerolls by itself. Decline, cancel (false/undefined/non-boolean), a throwing prompt and no prompt at all all keep the original.
for (const choose of [no, async () => undefined, async () => 'yes', async () => { throw new Error('closed'); }, undefined]) {
  rolled = []; const roll = mkRoll([die(6, [1, 4, 6])], 3);
  const r = await rerollDamageDice(roll, { declarations: [rule], choose, rollDie: roller(6) });
  assert.equal(r.applied, false); assert.deepEqual(rolled, [], 'nothing is rolled without an explicit choice');
  assert.equal(roll._total, 14); assert.equal(roll.swseDamageDiceOriginal, undefined);
}
// a declined roll is decided: asking again does not prompt or reroll (idempotence)
{ const roll = mkRoll([die(6, [1, 4])]); asked = []; await rerollDamageDice(roll, { declarations: [rule], choose: no, rollDie: roller(6) });
  asked = []; const again = await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(6) });
  assert.equal(again.reason, 'already-decided'); assert.equal(asked.length, 0); assert.equal(roll._total, 5); }

// chosen: the prompt receives the dice and the lowest; the lowest die is rerolled and the second result is kept even when worse
rolled = []; asked = []; let roll = mkRoll([die(6, [1, 4, 6])], 3);
let r = await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(1) });
assert.equal(r.applied, true); assert.deepEqual(rolled, [6]);
assert.deepEqual(asked[0].dice, [1, 4, 6]); assert.equal(asked[0].lowest, 1); assert.equal(asked[0].source, 'Assured Attack');
assert.equal(roll._total, 1 + 4 + 6 + 3, 'the reroll is kept even though it is no better');
roll = mkRoll([die(6, [2, 4, 6])]);
await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(5) });
assert.equal(roll._total, 15); assert.deepEqual(roll.terms[0].results.map((x) => x.result), [5, 4, 6]);
assert.deepEqual({ o: roll.swseDamageDiceOriginal.original, n: roll.swseDamageDiceOriginal.replacement, before: roll.swseDamageDiceOriginal.totalBefore }, { o: 2, n: 5, before: 12 }, 'both results are preserved');
const worse = mkRoll([die(8, [7, 8])]);
await rerollDamageDice(worse, { declarations: [rule], choose: yes, rollDie: roller(1) });
assert.equal(worse._total, 9, 'keepSecond: a worse reroll is kept');
// once per roll even after a reroll
rolled = []; assert.equal((await rerollDamageDice(worse, { declarations: [rule], choose: yes, rollDie: roller(8) })).reason, 'already-decided'); assert.deepEqual(rolled, []);

// a single damage die in the whole roll is not rerolled; a miss does nothing and does not prompt
asked = []; roll = mkRoll([die(10, [3])]);
assert.equal((await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(9) })).reason, 'not-multiple-damage-dice'); assert.equal(asked.length, 0);
roll = mkRoll([die(6, [1, 5])]);
assert.equal((await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(6), context: { hit: false } })).reason, 'attack-not-successful');
assert.equal(asked.length, 0); assert.equal(roll._total, 6);

// ELIGIBILITY: all dice of the damage roll, not only weapon dice. A one-die weapon plus a talent die is "multiple damage dice"; the lowest die overall is chosen.
roll = mkRoll([die(8, [6]), die(6, [2])], 1, 1);
asked = []; r = await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(4) });
assert.equal(r.applied, true); assert.deepEqual(asked[0].dice, [6, 2]);
assert.deepEqual(roll.terms[1].results.map((x) => x.result), [4], 'the lowest die overall (a non-weapon die) was rerolled');
assert.equal(roll._total, 6 + 4 + 1);
// owner ruling AUD-RQ-FEA-017 example: 2d8 weapon damage plus 1d6 bonus damage; the d6 is lowest and the player may reroll the d6 (flat modifier is not a die)
roll = mkRoll([die(8, [7, 5]), die(6, [2])], 4);
asked = []; r = await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(3) });
assert.deepEqual(asked[0].dice, [7, 5, 2]); assert.equal(asked[0].faces, 6); assert.equal(roll._total, 7 + 5 + 3 + 4);
assert.deepEqual(roll.terms[0].results.map((x) => x.result), [7, 5], 'weapon dice untouched');
// multiplier and bonuses recompute from the replaced die only
roll = mkRoll([die(6, [5, 4]), die(6, [1])], 2, 2);
await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(6) });
assert.deepEqual(roll.terms.map((t) => t.results.map((x) => x.result)), [[5, 4], [6]]); assert.equal(roll._total, (5 + 4 + 6) * 2 + 2);
// inactive (already value-rerolled) results are skipped; nested parenthetical terms recompute bottom-up
const inner = mkRoll([{ faces: 6, results: [{ result: 2, active: false }, { result: 3, active: true }, { result: 6, active: true }], _total: 9 }]);
const outer = mkRoll([{ roll: inner, _total: inner._total }], 1);
await rerollDamageDice(outer, { declarations: [rule], choose: yes, rollDie: roller(2) });
assert.equal(inner._total, 2 + 6); assert.equal(outer._total, 8 + 1);

// FAIL CLOSED: a roll that cannot recompute its total is never altered; an unsupported outcome is neither asked nor rolled; a failed reroll stays undecided
asked = []; rolled = []; roll = { terms: [die(6, [1, 5])], _total: 6 };
assert.equal((await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: roller(6) })).reason, 'roll-api-unavailable');
assert.equal(roll.terms[0].results[0].result, 1); assert.equal(asked.length, 0);
roll = mkRoll([die(6, [1, 5])]);
assert.equal((await rerollDamageDice(roll, { declarations: [{ ...rule, outcome: 'keepBetter' }], choose: yes, rollDie: roller(6) })).reason, 'unsupported-outcome');
assert.equal(asked.length, 0); assert.deepEqual(rolled, []); assert.equal(roll._total, 6);
assert.equal((await rerollDamageDice(roll, { declarations: [rule], choose: yes, rollDie: async () => NaN })).reason, 'reroll-failed');
assert.equal(roll.swseDamageDieReroll, undefined, 'a failed reroll leaves the roll undecided'); assert.equal(roll._total, 6);

// ownership: the executor is a protected combat-domain file and damage.js calls it only through the optional-choice path
assert.ok(fs.existsSync('scripts/engine/combat/damage-die-reroll.js') && !fs.existsSync('scripts/engine/feats/damage-die-reroll.js'));
const damage = fs.readFileSync('scripts/combat/rolls/damage.js', 'utf8');
assert.match(damage, /choose: async/); assert.match(damage, /DialogPort\.confirm/); assert.match(damage, /defaultYes: false/);
console.log('damage-die-reroll-executor OK');
