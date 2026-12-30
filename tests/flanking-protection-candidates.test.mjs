import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// AMEND-45 preparation: Watch Your Back holder candidates come only from current encounter participants, are deduplicated
// (linked actor once, unlinked token by its own identity), reach only an authenticated GM, and never enumerate the world.
registerFoundryPathLoader();
installFoundryShimGlobals();
const { collectWatchYourBackCandidates, defaultCandidateSources } = await import('/systems/foundryvtt-swse/scripts/ui/combat/flanking-protection-candidates.js');
const { RuleCollector } = await import('/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-collector.js');
const { RULES } = await import('/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-enum.js');
let step = 0; const ok = (l) => { step += 1; console.log(`  [${step}] ${l} OK`); };

function actor(id, hasWyb) {
  const a = { id, name: id, type: 'character', flags: {}, system: {} };
  const rc = new RuleCollector();
  if (hasWyb) rc.add({ type: RULES.NEGATE_ENEMY_FLANKING_BENEFITS });
  rc.finalize(a);
  return a;
}
const gm = { isGM: true }; const player = { isGM: false };
const holder = actor('Holder', true); const plain = actor('Plain', false); const unrelated = actor('Unrelated', true);
const tok = (id, a, link) => ({ id, uuid: `Scene.s.Token.${id}`, actorLink: link, actor: a });

assert.equal(typeof RULES.NEGATE_ENEMY_FLANKING_BENEFITS, 'string'); ok('the Watch Your Back rule exists in the rule enum');

let list = collectWatchYourBackCandidates({ user: gm, defenderActor: plain, combatParticipants: [{ actor: holder }] });
assert.deepEqual(list.map((c) => [c.label, c.source]), [['Holder', 'combat']]); ok('a combat participant holding the rule is a candidate; a non-holder defender is not');

list = collectWatchYourBackCandidates({ user: gm, defenderActor: holder });
assert.deepEqual(list.map((c) => c.source), ['defender']); ok('the defender holding the rule is a candidate');

list = collectWatchYourBackCandidates({ user: gm, defenderActor: plain, combatParticipants: [], sceneParticipants: [] });
assert.deepEqual(list, []); assert.ok(!list.some((c) => c.actor === unrelated)); ok('a world actor that is not a participant never appears (no world enumeration)');

list = collectWatchYourBackCandidates({ user: gm, defenderActor: plain, declaredParticipants: [{ actor: holder }] });
assert.deepEqual(list.map((c) => c.source), ['declared']); ok('a GM-declared tokenless participant appears');

const t1 = tok('t1', holder, true); const t2 = tok('t2', holder, true);
list = collectWatchYourBackCandidates({ user: gm, combatParticipants: [{ actor: holder, token: t1 }], sceneParticipants: [{ actor: holder, token: t2 }] });
assert.equal(list.length, 1); ok('two tokens of one linked actor appear once');

const synth1 = actor('Holder', true); const synth2 = actor('Holder', true);
list = collectWatchYourBackCandidates({ user: gm, sceneParticipants: [{ actor: synth1, token: tok('u1', synth1, false) }, { actor: synth2, token: tok('u2', synth2, false) }, { actor: holder, token: tok('t3', holder, true) }] });
assert.equal(list.length, 3); assert.equal(new Set(list.map((c) => c.key)).size, 3); ok('unlinked tokens keep their own identity, distinct from each other and from the base actor');

assert.deepEqual(collectWatchYourBackCandidates({ user: player, defenderActor: holder, combatParticipants: [{ actor: holder }] }), []); ok('a player receives no candidates');
assert.deepEqual(collectWatchYourBackCandidates({ user: null, defenderActor: holder }), []); ok('no authenticated user yields no candidates');

let touchedWorld = false;
globalThis.game = { combat: { combatants: [{ actor: holder, token: null }] }, actors: new Proxy([], { get() { touchedWorld = true; return undefined; } }), user: gm };
globalThis.canvas = { scene: { tokens: [{ actor: plain, document: tok('t9', plain, true) }] } };
const src = defaultCandidateSources();
assert.equal(touchedWorld, false); assert.equal(src.combatParticipants.length, 1); assert.equal(src.sceneParticipants.length, 1); ok('production sources read the combat and scene only, never game.actors');
console.log('flanking-protection-candidates.test.mjs: all assertions passed');
