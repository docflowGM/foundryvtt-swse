// Phase 5C Amendment 02 Part 1: damage-die reroll executor (Assured Attack, Rebellion Era Campaign Guide p.28). Failure-first: before this module no
// damage path executed `damageRerolls`. Uses stub dice terms shaped like Foundry's DiceTerm/Roll surface; live Foundry confirmation is a separate gate.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
const { collectDamageDieRerollDeclarations, rerollDamageDice, weaponDiceCountOf } = await import('/systems/foundryvtt-swse/scripts/engine/feats/damage-die-reroll.js');

const rule = { id: 'assured-attack', type: 'DAMAGE_DIE_REROLL', trigger: 'successfulAttack', target: 'lowestDie', outcome: 'keepSecond' };
const actorWith = (...rules) => ({ items: [{ type: 'feat', name: 'Assured Attack', id: 'f1', system: { abilityMeta: { damageRerolls: rules } } }] });
const die = (faces, values) => ({ faces, results: values.map((result) => ({ result, active: true })), _total: values.reduce((a, b) => a + b, 0) });
// Roll stub: total = sum of dice terms + flat bonus, re-evaluable like Roll#_evaluateTotal.
const mkRoll = (terms, flat = 0, mult = 1) => { const r = { terms, flat, mult, _evaluateTotal() { return this.terms.reduce((a, t) => a + (t._total ?? t.total ?? 0), 0) * this.mult + this.flat; } }; r._total = r._evaluateTotal(); return r; };
let rolled = []; const roller = (v) => async (faces) => { rolled.push(faces); return v; };

// declarations: only the printed lowestDie selection is read; other types/targets/triggers are ignored
assert.equal(collectDamageDieRerollDeclarations(actorWith(rule)).length, 1);
assert.equal(collectDamageDieRerollDeclarations(actorWith({ ...rule, target: 'highestDie' })).length, 0);
assert.equal(collectDamageDieRerollDeclarations(actorWith({ ...rule, type: 'SOMETHING' })).length, 0);
assert.equal(collectDamageDieRerollDeclarations({ items: [] }).length, 0);

// (a) 3d6 rolling 1,4,6: the 1 is rerolled and the reroll is kept even when it is not better (here also a 1 -> stays 1; then a 5)
let roll = mkRoll([die(6, [1, 4, 6])], 3);
let r = await rerollDamageDice(roll, { declarations: collectDamageDieRerollDeclarations(actorWith(rule)), weaponDiceCount: 3, rollDie: roller(1) });
assert.equal(r.applied, true); assert.deepEqual(rolled, [6]);
assert.equal(roll.total ?? roll._total, 1 + 4 + 6 + 3, 'the reroll is kept even though it is no better');
roll = mkRoll([die(6, [2, 4, 6])], 0);
await rerollDamageDice(roll, { declarations: [rule], weaponDiceCount: 3, rollDie: roller(5) });
assert.equal(roll._total, 5 + 4 + 6); assert.deepEqual(roll.terms[0].results.map((x) => x.result), [5, 4, 6]);
assert.equal(roll.swseDamageDiceOriginal.original, 2, 'the original die is preserved');
const worse = mkRoll([die(8, [7, 8])], 0);
await rerollDamageDice(worse, { declarations: [rule], weaponDiceCount: 2, rollDie: roller(1) });
assert.equal(worse._total, 1 + 8, 'keepSecond: a worse reroll is kept');

// (b) a single weapon die is not rerolled
rolled = []; roll = mkRoll([die(10, [3])]);
assert.equal((await rerollDamageDice(roll, { declarations: [rule], weaponDiceCount: 1, rollDie: roller(9) })).reason, 'not-multiple-weapon-dice');
assert.deepEqual(rolled, []); assert.equal(roll._total, 3);

// (c) not a successful attack: nothing happens
roll = mkRoll([die(6, [1, 5])]);
assert.equal((await rerollDamageDice(roll, { declarations: [rule], weaponDiceCount: 2, rollDie: roller(6), context: { hit: false } })).reason, 'attack-not-successful');
assert.equal(roll._total, 6);

// (d) applied once per roll
roll = mkRoll([die(6, [1, 5])]);
await rerollDamageDice(roll, { declarations: [rule], weaponDiceCount: 2, rollDie: roller(4) });
rolled = [];
assert.equal((await rerollDamageDice(roll, { declarations: [rule], weaponDiceCount: 2, rollDie: roller(6) })).reason, 'already-applied');
assert.deepEqual(rolled, []); assert.equal(roll._total, 9);

// (e)/(f) only weapon dice are eligible: rider/talent dice after the weapon dice are never chosen; multiplier and bonuses recompute from the replaced die only
roll = mkRoll([die(6, [5, 4]), die(6, [1])], 2, 2); // weapon 2d6 = 5,4; a talent die of 1 must NOT be the "lowest"
await rerollDamageDice(roll, { declarations: [rule], weaponDiceCount: 2, rollDie: roller(6) });
assert.deepEqual(roll.terms[1].results.map((x) => x.result), [1], 'talent/rider dice are never rerolled');
assert.deepEqual(roll.terms[0].results.map((x) => x.result), [5, 6], 'the lowest WEAPON die (4) was replaced');
assert.equal(roll._total, (6 + 5 + 1) * 2 + 2);

// inactive (already value-rerolled) results are skipped; nested parenthetical terms are walked in order
const inner = mkRoll([{ faces: 6, results: [{ result: 2, active: false }, { result: 3, active: true }, { result: 6, active: true }], _total: 9 }]);
const outer = mkRoll([{ roll: inner, _total: inner._total }], 1);
await rerollDamageDice(outer, { declarations: [rule], weaponDiceCount: 2, rollDie: roller(2) });
assert.equal(inner._total, 2 + 6); assert.equal(outer._total, 8 + 1, 'nested totals recompute bottom-up');

// unsupported outcomes are not guessed
roll = mkRoll([die(6, [1, 5])]);
assert.equal((await rerollDamageDice(roll, { declarations: [{ ...rule, outcome: 'keepBetter' }], weaponDiceCount: 2, rollDie: roller(6) })).reason, 'unsupported-outcome');
assert.equal(roll._total, 6, 'nothing changes');

// weapon dice count: stepped base dice plus extra weapon dice
assert.equal(weaponDiceCountOf({ dice: { base: '2d6', extraWeaponDice: 1, dieStepIncreases: 0 } }), 3);
assert.equal(weaponDiceCountOf({ dice: { base: '1d8', extraWeaponDice: 0 } }), 1);
console.log('damage-die-reroll-executor OK');
