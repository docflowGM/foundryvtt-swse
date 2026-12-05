// ECG-009 failure-first SPECIFICATION (general architectural workstream; not a rolling-suite file until the contract lands).
// Zero Range (Legacy Era Campaign Guide p.37): "When firing a ranged weapon at a target within or adjacent to your fighting space, gain +1 on
// the attack roll and +1 die of damage on a hit." Owner review (2026-12-05): Point-Blank Range is NOT sufficient; the gate is the target
// being within or adjacent to the attacker's fighting space.
// Gap (context contract): no producer puts an adjacency fact into the ATTACK_OPTION context. attacks.js ACCEPTS rollOptions.adjacent /
// rollOptions.distance === 'adjacent' (weapon conditional damage, passive defense), and combat-roll-math reads context.adjacent for weapon
// conditionalDamage, but the attack dialog never asks and no token-geometry producer computes it; CombatOptionResolver has no gate that
// reads it (no range band named "adjacent"/"same-space" is ever produced, so Zero Range's requiresRangeBand passes at Point-Blank).
// Required contract (owner approval needed, protected change): (1) a producer of "target within or adjacent to the attacker's fighting
// space" for the attack context (player/GM-stated and/or positional — the two kept distinguishable), and (2) a resolver gate reading it.
// This spec uses the field attacks.js already accepts (adjacent: true); the general workstream owns the final name and how "within your
// fighting space" is represented. When it lands, the feat workstream re-declares Zero Range against the new gate and this spec moves into
// the rolling suite. Expected today: FAILS at "Point-Blank Range without adjacency => no Zero Range bonus".
// Guard: tests/feat-ecg009-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const roll = (names, weapon, opts, extra = {}) => {
  const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6;
  const ctx = { combatOptions: Object.fromEntries(opts.map((o) => [o, true])), attackOptions: Object.fromEntries(opts.map((o) => [o, true])), ...extra };
  const atk = P.math.resolveAttackBonus(a, weapon, null, ctx);
  return { atk: Number(atk?.total ?? atk), dmg: P.math.buildDamageFormula(P.math.resolveDamageComposition(a, weapon, ctx)) };
};
const R = P.ranged();
const pb = { rangeBand: 'point-blank' };
const base = roll([], R, [], pb);
assert.equal(base.dmg, '3d6 + 3', 'fixture: blaster pistol 3d6 + half heroic 3');
assert.deepEqual(roll(['Zero Range'], R, ['zeroRange'], pb), base, 'Point-Blank Range without adjacency => no Zero Range bonus');
assert.deepEqual(roll(['Zero Range'], R, ['zeroRange'], { ...pb, adjacent: false }), base, 'stated not adjacent => no bonus');
assert.deepEqual(roll(['Zero Range'], R, ['zeroRange'], { ...pb, adjacent: true }), { atk: base.atk + 1, dmg: '3d6 + 1d6 + 3' }, 'target adjacent => +1 attack, +1 die');
// Heavy / vehicle exclusions are already asserted with canonical weapons (E-Web) in tests/feat-b2a-attack-options.test.mjs.
console.log('ECG-009 spec OK');
