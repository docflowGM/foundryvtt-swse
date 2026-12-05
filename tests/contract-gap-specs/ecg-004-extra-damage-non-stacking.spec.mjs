// ECG-004 failure-first SPECIFICATION (general architectural workstream; not a rolling-suite file until the resolver change lands).
// Owner ruling AUD-RQ-FEA-005 (2026-12-05): printed non-stacking clauses apply to EXTRA DAMAGE. Within a non-stacking group (Rapid Shot /
// Deadeye / Burst Fire; Rapid Strike / Mighty Swing) only the greatest applicable extra-weapon-dice contribution applies to one attack.
// Attack penalties, ammunition, aim, action costs and weapon-mode eligibility are NOT waived and the feats are NOT made mutually exclusive.
// Whether Rapid Shot and Burst Fire may be declared together (different ammunition behavior) is NOT asserted here: only the damage
// outcome when both are applied. Implement through CombatOptionResolver (approved contract extension), never feat-specific arithmetic.
// Expected today: FAILS at "Rapid Shot + Deadeye => +1 die" (+2 dice applied). Guard: tests/feat-ecg004-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/core-attack-option-runtime-patches.js')).registerCoreAttackOptionRuntimePatches();
(await import('/systems/foundryvtt-swse/scripts/engine/feats/combat-feat-damage-runtime-patches.js')).registerCombatFeatDamageRuntimePatches();

const roll = (names, weapon, opts, extra = {}) => {
  const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6;
  a.system.abilities = { str: { value: 14, mod: 2 }, dex: { value: 14, mod: 2 } }; // avoid the Str/Dex<13 printed penalty clauses
  const ctx = { combatOptions: Object.fromEntries(opts.map((o) => [o, true])), attackOptions: Object.fromEntries(opts.map((o) => [o, true])), ...extra };
  const atk = P.math.resolveAttackBonus(a, weapon, null, ctx);
  return { atk: Number(atk?.total ?? atk), dmg: P.math.buildDamageFormula(P.math.resolveDamageComposition(a, weapon, ctx)) };
};
const R = P.ranged(); const M = P.melee();
const aim = { aim: true }; const auto = { autofire: true, attackMode: 'autofire' };
const rsAlone = roll(['Rapid Shot'], R, ['rapidShot']);

assert.equal(roll(['Rapid Shot', 'Deadeye'], R, ['rapidShot', 'deadeye'], aim).dmg, '3d6 + 1d6 + 3', 'Rapid Shot + Deadeye => +1 die (not +2)');
assert.equal(roll(['Rapid Shot', 'Deadeye'], R, ['rapidShot', 'deadeye'], aim).atk, rsAlone.atk, 'Rapid Shot penalty still applies with Deadeye');
assert.equal(roll(['Rapid Shot', 'Burst Fire'], R, ['rapidShot', 'burstFire'], auto).dmg, '3d6 + 2d6 + 3', 'Rapid Shot + Burst Fire => +2 dice (greatest; not +3)');
assert.equal(roll(['Deadeye', 'Burst Fire'], R, ['deadeye', 'burstFire'], { ...aim, ...auto }).dmg, '3d6 + 2d6 + 3', 'Deadeye + Burst Fire => +2 dice');
assert.equal(roll(['Rapid Strike', 'Mighty Swing'], M, ['rapidStrike', 'mightySwing']).dmg, '2d6 + 1d6 + 5', 'Rapid Strike + Mighty Swing => +1 die (not +2)');
assert.equal(roll(['Rapid Strike', 'Mighty Swing'], M, ['rapidStrike', 'mightySwing']).atk, roll(['Rapid Strike'], M, ['rapidStrike']).atk, 'Rapid Strike penalty still applies');
// Singles unchanged.
assert.equal(rsAlone.dmg, '3d6 + 1d6 + 3');
assert.equal(roll(['Deadeye'], R, ['deadeye'], aim).dmg, '3d6 + 1d6 + 3');
assert.equal(roll(['Burst Fire'], R, ['burstFire'], auto).dmg, '3d6 + 2d6 + 3');
assert.equal(roll(['Mighty Swing'], M, ['mightySwing']).dmg, '2d6 + 1d6 + 5');
assert.equal(roll(['Rapid Strike'], M, ['rapidStrike']).dmg, '2d6 + 1d6 + 5');
// Not in a non-stacking group: unaffected (Deadeye aim-gated die with no other group member).
assert.equal(roll(['Deadeye'], R, ['deadeye']).dmg, '3d6 + 3', 'eligibility gates unchanged (Deadeye needs aim)');
// Zero Range (Legacy Era Campaign Guide p.37), added per owner review 2026-12-05. Exact printed relationship, from Zero Range's own text:
// "Does not stack with the extra damage from Burst Fire or Rapid Shot." Only those two pairings are asserted (Rapid Shot / Burst Fire print
// nothing about Zero Range; Zero Range + Deadeye is not printed and is not asserted). Attack modifiers are not waived. Heavy / vehicle /
// starship exclusions are preserved and asserted elsewhere (feat-b2a-attack-options). Adjacency gating is ECG-009 (stated here as context).
const zr = { rangeBand: 'point-blank', adjacent: true };
assert.equal(roll(['Zero Range', 'Rapid Shot'], R, ['zeroRange', 'rapidShot'], zr).dmg, '3d6 + 1d6 + 3', 'Zero Range + Rapid Shot => +1 die (not +2)');
assert.equal(roll(['Zero Range', 'Rapid Shot'], R, ['zeroRange', 'rapidShot'], zr).atk, roll([], R, [], zr).atk + 1 - 2, 'Zero Range +1 and Rapid Shot -2 both still apply');
assert.equal(roll(['Zero Range', 'Burst Fire'], R, ['zeroRange', 'burstFire'], { ...zr, ...auto }).dmg, '3d6 + 2d6 + 3', 'Zero Range + Burst Fire => +2 dice (greatest; not +3)');
assert.equal(roll(['Zero Range'], R, ['zeroRange'], zr).dmg, '3d6 + 1d6 + 3', 'Zero Range alone unchanged');
console.log('ECG-004 extra-damage non-stacking specification satisfied');
