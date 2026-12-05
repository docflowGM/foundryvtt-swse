// ECG-007 failure-first SPECIFICATION (general architectural workstream; not a rolling-suite file until the contract lands).
// Advantageous Attack (The Force Unleashed Campaign Guide): "When you make a successful attack against an enemy who has not yet acted in
// combat, you add your full Heroic Level to damage rolls. Normal: Typically you add only one-half your Heroic Level to damage rolls."
// The ATTACK_OPTION contract cannot express this. Its damage formulas use actorLevel() (total character level, not heroic level) and offer
// only floor(level/2) or the full level as an ADDITIONAL amount, so "full heroic level instead of half" has no declaration. Required
// contract (owner approval needed): an option formula that adds heroicLevel - floor(heroicLevel/2), computed from the same heroic-level
// authority the damage path uses (scripts/actors/derived/level-split.js getHeroicLevel / getHalfHeroicLevel), gated like weapon half-level
// damage (no contribution where getHalfLevelDamageBonus contributes none, e.g. vehicle weapons).
// When it lands, the feat workstream re-declares Advantageous Attack (Phase 5C batch 2 removed its invented +heroic-level ATTACK bonus) and
// this spec moves into the rolling suite. Expected today: FAILS at "heroic 6, target has not acted => +3 damage".
// Guard: tests/feat-ecg007-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const roll = (feats, heroic, ctx = {}) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) }); a.system.level = heroic; a.system.heroicLevel = heroic;
  return P.math.buildDamageFormula(P.math.resolveDamageComposition(a, P.melee(), ctx));
};
// Base melee damage at heroic 6 = 2d6 + Str 2 + half heroic 3.
assert.equal(roll([], 6), '2d6 + 5', 'fixture: half heroic level already in base damage');
assert.equal(roll(['Advantageous Attack'], 6, { targetHasNotActed: true }), '2d6 + 8', 'heroic 6, target has not acted => +3 damage (full 6 instead of half 3)');
assert.equal(roll(['Advantageous Attack'], 5, { targetHasNotActed: true }), '2d6 + 7', 'heroic 5 => +3 (full 5 instead of half 2)');
assert.equal(roll(['Advantageous Attack'], 6), '2d6 + 5', 'no bonus when the target has acted');
assert.equal(P.math.resolveAttackBonus(P.makeActor({ feats: [P.packFeat('Advantageous Attack')] }), P.melee(), null, { targetHasNotActed: true }).total ?? 0,
  P.math.resolveAttackBonus(P.makeActor({}), P.melee(), null, { targetHasNotActed: true }).total ?? 0, 'no attack-roll bonus');
console.log('ECG-007 spec OK');
