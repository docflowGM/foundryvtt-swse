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
// OWNER APPROVED (Phase 5C batch 2a review, 2026-12-05): extra damage = heroicLevel - floor(heroicLevel/2) (replaces half with full; never
// added on top of the full level); heroic level from the canonical heroic-level authority (nonheroic levels never count); "has not yet
// acted" from authoritative combat-turn state (round + turn order), never from initiative values or a caller-supplied flag; exclusions
// preserved (no contribution where getHalfLevelDamageBonus contributes none, e.g. vehicle weapons). Expansion rows below follow that ruling.
// Guard: tests/feat-ecg007-spec-is-failure-first.test.mjs.
import assert from 'node:assert/strict';
import * as P from '../helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game ??= {};
// Authoritative combat-turn state: Foundry Combat round / turn / turns (turn order). Initiative VALUES are deliberately contradictory in
// one row (a delayed combatant listed after the current one despite a higher initiative) so an initiative-based reading fails.
const TARGET = { id: 'target', name: 'Target', type: 'character', system: {}, items: [], flags: {} };
const combatant = (id, actor, initiative) => ({ id, actorId: actor.id, actor, initiative });
const combat = (round, turn, order) => ({ id: 'c', started: true, round, turn, turns: order, combatants: order });
const withCombat = (c, fn) => { const prev = globalThis.game.combat; globalThis.game.combat = c; try { return fn(); } finally { globalThis.game.combat = prev; } };
const classes = (heroic, nonheroic = 0) => [{ id: 'c1', type: 'class', name: 'Soldier', system: { level: heroic } }, ...(nonheroic ? [{ id: 'c2', type: 'class', name: 'Nonheroic', system: { level: nonheroic, isNonheroic: true } }] : [])];
const attacker = (feats, heroic, nonheroic = 0) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) }); a.id = 'attacker';
  for (const c of classes(heroic, nonheroic)) a.items.push(c);
  return a;
};
const dmg = (a, weapon, c) => withCombat(c, () => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, weapon, { target: TARGET, targetActor: TARGET })));
const notActed = (a) => combat(1, 0, [combatant('ca', a, 20), combatant('ct', TARGET, 10)]);
const acted = (a) => combat(1, 1, [combatant('ct', TARGET, 20), combatant('ca', a, 10)]);
const vehicle = P.ranged({ name: 'Vehicle Blaster', vehicleWeapon: true });

// Fixtures (pass today): half HEROIC level is in base damage; nonheroic levels do not count; vehicle weapons get no half level.
assert.equal(dmg(attacker([], 6), P.melee(), notActed(attacker([], 6))), '2d6 + 5', 'fixture: heroic 6 => 2d6 + Str 2 + half heroic 3');
assert.equal(dmg(attacker([], 5, 4), P.melee(), notActed(attacker([], 5, 4))), '2d6 + 4', 'fixture: heroic 5 + nonheroic 4 => half heroic 2 only');
const vBase = dmg(attacker([], 6), vehicle, notActed(attacker([], 6)));
assert.equal(vBase, '3d6', 'fixture: vehicle weapon gets no half heroic level');

// The contract.
{ const a = attacker(['Advantageous Attack'], 6); assert.equal(dmg(a, P.melee(), notActed(a)), '2d6 + 8', 'heroic 6, target has not acted => +3 damage (full 6 instead of half 3)'); }
{ const a = attacker(['Advantageous Attack'], 5); assert.equal(dmg(a, P.melee(), notActed(a)), '2d6 + 7', 'heroic 5 => +3 (full 5 instead of half 2)'); }
{ const a = attacker(['Advantageous Attack'], 1); assert.equal(dmg(a, P.melee(), notActed(a)), '2d6 + 3', 'heroic 1 => +1 (full 1 instead of half 0)'); }
{ const a = attacker(['Advantageous Attack'], 5, 4); assert.equal(dmg(a, P.melee(), notActed(a)), '2d6 + 7', 'heroic 5 + nonheroic 4 => +3 (heroic only; never total level 9)'); }
// Target-turn eligibility from combat-turn state.
{ const a = attacker(['Advantageous Attack'], 6); assert.equal(dmg(a, P.melee(), acted(a)), '2d6 + 5', 'target already took its turn this round => no bonus'); }
{ const a = attacker(['Advantageous Attack'], 6); assert.equal(dmg(a, P.melee(), combat(2, 0, [combatant('ca', a, 20), combatant('ct', TARGET, 10)])), '2d6 + 5', 'round 2: every combatant has had a turn => no bonus'); }
{ const a = attacker(['Advantageous Attack'], 6); assert.equal(dmg(a, P.melee(), combat(1, 0, [combatant('ca', a, 10), combatant('ct', TARGET, 30)])), '2d6 + 8', 'turn order, not initiative value: target listed after the current turn has not acted'); }
{ const a = attacker(['Advantageous Attack'], 6); assert.equal(withCombat(acted(a), () => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, P.melee(), { target: TARGET, targetActor: TARGET, targetHasNotActed: true }))), '2d6 + 5', 'a caller-supplied "not acted" flag cannot override combat-turn state'); }
// Exclusions.
{ const a = attacker(['Advantageous Attack'], 6); assert.equal(dmg(a, vehicle, notActed(a)), vBase, 'vehicle weapon: no contribution (same gate as half-level damage)'); }
// No attack-roll bonus.
{ const a = attacker(['Advantageous Attack'], 6); const b = attacker([], 6);
  assert.equal(withCombat(notActed(a), () => P.math.resolveAttackBonus(a, P.melee(), TARGET, {}).total ?? 0), withCombat(notActed(b), () => P.math.resolveAttackBonus(b, P.melee(), TARGET, {}).total ?? 0), 'no attack-roll bonus'); }
console.log('ECG-007 spec OK');
