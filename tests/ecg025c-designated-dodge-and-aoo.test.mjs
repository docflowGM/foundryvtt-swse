import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// ECG-025 part C (P5C amendment): Dodge (+1 dodge vs the designated opponent), Mobility (+5 dodge vs an attack of opportunity provoked by
// movement), Slippery Maneuver (two designated opponents). Real DefenseCalculator, real attacks.js hit-determination defense, real shipped pack records.
registerFoundryPathLoader();
installFoundryShimGlobals();

const { resolveTargetContext, getTargetDefense } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
const D = await import('/systems/foundryvtt-swse/scripts/engine/combat/dodge-designation.js');

const pack = new Map(fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((f) => [f.name, f]));
const feat = (name) => ({ id: pack.get(name)._id, type: 'feat', name, system: structuredClone(pack.get(name).system) });
const actor = (id, names = [], flags = {}) => ({ id, uuid: `Actor.${id}`, name: id, type: 'character', flags: { 'foundryvtt-swse': flags },
  system: { size: 'medium', defenses: { reflex: { total: 15 }, fortitude: { total: 14 }, will: { total: 13 } } }, items: names.map(feat) });
const designation = (...ids) => ({ dodgeDesignations: { table: ids.map((i) => ({ targetId: `Actor.${i}`, source: 'player-declared' })) } });
const reflex = (target, opts = {}) => resolveTargetContext({ attackerActor: opts.attacker, ...opts }, target).defenseValue;

const foe = actor('foe'); const other = actor('other'); const third = actor('third');

// pack data: printed type is dodge
for (const n of ['Dodge', 'Mobility']) assert.equal(pack.get(n).system.abilityMeta.modifiers[0].type, 'dodge', `${n} modifier is dodge-typed`);

// Dodge: +1 only against the designated opponent
let me = actor('me', ['Dodge'], designation('foe'));
assert.equal(reflex(me, { attacker: foe }), 16, 'designated opponent: +1 dodge');
assert.equal(reflex(me, { attacker: other }), 15, 'any other attacker: no bonus');
assert.equal(reflex(me, {}), 15, 'no attacker named: fails closed');
assert.equal(reflex(actor('me2', ['Dodge']), { attacker: foe }), 15, 'no designation: no bonus');
assert.equal(reflex(actor('me3', [], designation('foe')), { attacker: foe }), 15, 'designation without owning Dodge does nothing');
assert.equal(reflex(me, { attacker: foe, deniedDexBonus: true }), 15, 'loses Dex bonus => loses dodge');
assert.equal(reflex(me, { attacker: foe, targetContext: { targetFlatFooted: true } }), 15 + 0, 'flat-footed context => loses dodge');
assert.equal(getTargetDefense(me, 'reflex', { attackerActor: foe }), 16, 'getTargetDefense agrees');
assert.equal(getTargetDefense(me, 'will', { attackerActor: foe }), 13, 'only Reflex is affected');
assert.equal(me.system.defenses.reflex.total, 15, 'stored Reflex untouched');

// Mobility: +5 only against a movement-provoked attack of opportunity (needs no designation)
me = actor('mob', ['Dodge', 'Mobility']);
assert.equal(reflex(me, { attacker: foe, attackOfOpportunity: true, movementProvoked: true }), 20, 'Mobility +5');
assert.equal(reflex(me, { attacker: foe, attackOfOpportunity: true }), 15, 'AoO not declared as movement-provoked: no bonus');
assert.equal(reflex(me, { attacker: foe, movementProvoked: true }), 15, 'movement flag without an AoO: no bonus');
assert.equal(reflex(me, { attacker: foe }), 15, 'ordinary attack: no bonus');
assert.equal(reflex(me, { attacker: foe, attackOfOpportunity: true, movementProvoked: true, deniedDexBonus: true }), 15, 'Dex denied: Mobility lost too');

// Dodge and Mobility stack (dodge bonuses stack): designated opponent's movement-provoked AoO = +6
me = actor('both', ['Dodge', 'Mobility'], designation('foe'));
assert.equal(reflex(me, { attacker: foe, attackOfOpportunity: true, movementProvoked: true }), 21, 'dodge +1 and +5 stack');
assert.equal(reflex(me, { attacker: other, attackOfOpportunity: true, movementProvoked: true }), 20, 'other attacker: Mobility only');

// no double application between resolveTargetContext calls (pure, repeatable)
assert.equal(reflex(me, { attacker: foe }), reflex(me, { attacker: foe }), 'idempotent');

// Slippery Maneuver: two opponents
assert.equal(D.dodgeDesignationCapacity(actor('a', ['Dodge'])), 1);
assert.equal(D.dodgeDesignationCapacity(actor('b', ['Dodge', 'Slippery Maneuver'])), 2);
assert.equal(D.dodgeDesignationCapacity(actor('c', ['Slippery Maneuver'])), 0);
me = actor('slip', ['Dodge', 'Slippery Maneuver'], designation('foe', 'other'));
assert.equal(reflex(me, { attacker: foe }), 16); assert.equal(reflex(me, { attacker: other }), 16); assert.equal(reflex(me, { attacker: third }), 15);
me = actor('nos', ['Dodge'], designation('foe', 'other'));
assert.equal(reflex(me, { attacker: other }), 15, 'records beyond capacity are ignored');
assert.equal(reflex(me, { attacker: foe }), 16);

// the static derived Reflex Defense never includes either bonus
const calc = await DefenseCalculator.calculate(actor('st', ['Dodge', 'Mobility'], designation('foe')), [], {}, {});
const plain = await DefenseCalculator.calculate(actor('pl', []), [], {}, {});
assert.equal(calc.reflex.total, plain.reflex.total, 'static Reflex unchanged by Dodge/Mobility');

// declaration validation + persistence through ActorEngine
const writes = [];
const deps = { actorEngine: { updateActorFlags: async (a, s, k, v) => writes.push([a.id, s, k, v]), unsetActorFlag: async (a, s, k) => writes.push([a.id, s, k, null]) } };
const d1 = actor('d1', ['Dodge']);
assert.equal(D.planDodgeDesignation({ defender: d1, opponents: [foe], source: 'verified' }).ok, false, 'source must be player-declared or gm-confirmed');
assert.equal(D.planDodgeDesignation({ defender: d1, opponents: [foe, other], source: 'gm-confirmed' }).ok, false, 'capacity 1');
assert.equal(D.planDodgeDesignation({ defender: d1, opponents: [d1], source: 'gm-confirmed' }).ok, false, 'not itself');
assert.equal(D.planDodgeDesignation({ defender: actor('x'), opponents: [foe], source: 'gm-confirmed' }).ok, false, 'needs Dodge');
await assert.rejects(D.designateDodgeOpponents({ defender: d1, opponents: [], source: 'player-declared', deps }));
assert.equal(writes.length, 0, 'nothing written on a rejected plan');
await D.designateDodgeOpponents({ defender: d1, opponents: [foe], source: 'player-declared', deps });
assert.deepEqual(writes[0][3].table.map((r) => r.targetId), ['Actor.foe']);
await D.designateDodgeOpponents({ defender: actor('d2', ['Dodge'], designation('foe')), opponents: [other], source: 'gm-confirmed', isGM: true, deps });
assert.deepEqual(writes[1][3].table.map((r) => r.targetId), ['Actor.other'], 'a new declaration replaces the old one');

console.log('ecg025c designated dodge and AoO: ok');

// Owner ruling AUD-RQ-FEA-018 (2026-12-11): own-turn designation, persists between turns until replaced or the encounter ends, fail closed off-turn.
{
  const foe2 = { id: 'foe2', name: 'Foe2', uuid: 'Actor.foe2' };
  const meD = actor('meD', ['Dodge'], {});
  const idOf = (a) => a.uuid ?? `Actor.${a.id}`;
  const combat = (currentActor) => ({ id: 'c1', started: true, combatant: { actor: currentActor } });
  const own = D.planDodgeDesignation({ defender: meD, opponents: [foe], source: 'player-declared', combat: combat(meD) });
  assert.equal(own.ok, true, 'own turn: accepted');
  const off = D.planDodgeDesignation({ defender: meD, opponents: [foe], source: 'player-declared', combat: combat(foe2) });
  assert.equal(off.ok, false, 'off-turn player declaration fails closed');
  assert.match(off.errors.join(';'), /own turn/);
  assert.equal(D.planDodgeDesignation({ defender: meD, opponents: [foe], source: 'gm-confirmed', combat: combat(foe2), isGM: true }).ok, true, 'GM-confirmed adjudication by a real GM is accepted off-turn');
  const fake = D.planDodgeDesignation({ defender: meD, opponents: [foe], source: 'gm-confirmed', combat: combat(foe2), isGM: false });
  assert.equal(fake.ok, false, 'a user-supplied gm-confirmed source without GM authority is rejected');
  assert.match(fake.errors.join(';'), /Only a GM/);
  assert.equal(D.planDodgeDesignation({ defender: meD, opponents: [foe], source: 'player-declared', combat: null }).ok, true, 'no combat tracker: table declaration accepted');
  // persists between turns: stored under the encounter id, still active when another actor is the current combatant
  const stored = actor('meS', ['Dodge'], { dodgeDesignations: { c1: [{ targetId: idOf(foe), source: 'player-declared' }] } });
  assert.equal(D.isDesignatedDodgeOpponent(stored, foe, combat(foe2)), true, 'designation persists on other actors\' turns');
  assert.equal(D.isDesignatedDodgeOpponent(stored, foe, { id: 'c2', started: true }), false, 'a different encounter does not inherit it');
}
console.log('ecg025c dodge timing ruling ok');

