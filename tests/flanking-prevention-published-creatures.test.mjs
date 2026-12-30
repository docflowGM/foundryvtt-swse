import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// AMEND-38: a defender with a published CANNOT_BE_FLANKED protection withholds the flanking benefit.
// Real records: the Wanderer Scout Surveyor droid and Watch-Beast (packs), and Uncanny Dodge II (talents pack).
// Nothing here matches an actor name; the rule is read through the canonical RuleCollector/ResolutionContext snapshot.

registerFoundryPathLoader();
installFoundryShimGlobals();
const { installReadinessEnvironment } = await import('./helpers/ready-weapon-fixture.mjs');
await installReadinessEnvironment();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {} };
globalThis.window = globalThis.window ?? globalThis;
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };

const { resolveAttackBonus, getFlankingPrevention } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js');
const { RuleCollector } = await import('/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-collector.js');
const { AbilityExecutionCoordinator } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/ability-execution-coordinator.js');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { PublishedRulePassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/published-rule-passive-adapter.js');
const { createModifier, ModifierType, ModifierSource } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');
const { deriveAttackModalState, contextControlsHtml } = await import('/systems/foundryvtt-swse/scripts/rolls/roll-config.js');

const readPack = (name) => fs.readFileSync(new URL(`../packs/${name}.db`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const byName = (rows, n) => rows.find((r) => r.name === n) ?? assert.fail(`missing record ${n}`);

const wanderer = byName(readPack('droids'), 'Wanderer_Scout_Surveyor_Droid');
const watchBeast = byName(readPack('beasts'), 'Watch-Beast');
const uncannyII = byName(readPack('talents'), 'Uncanny Dodge II');
const ordinaryBeast = readPack('beasts').find((r) => r.name !== 'Watch-Beast');

game.user.isGM = true; // flanking contributes only when an authenticated GM user confirms it (AMEND-37); prevention is tested on top of that
let step = 0;
const ok = (label) => { step += 1; console.log(`  [${step}] ${label} OK`); };

function items(list) { const a = [...list]; a.get = (id) => a.find((i) => i.id === id); return a; }
function actorOf(name, { flags = {}, abilityItems = [], bab = 0, str = 0 } = {}) {
  const block = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
  const actor = { id: name, name, type: 'character', flags, system: { bab, attributes: { str: block(str), dex: block(0), con: block(0), int: block(0), wis: block(0), cha: block(0) }, abilities: {} }, items: items([]), effects: [], getFlag() { return undefined; } };
  const rc = new RuleCollector();
  PublishedRulePassiveAdapter.registerFromActor(actor, rc);
  for (const ability of abilityItems) PassiveAdapter.register(actor, ability, rc);
  rc.finalize(actor);
  return actor;
}
const flanking = () => createModifier({ source: ModifierSource.CONDITION, sourceId: 'flanking', sourceName: 'Flanking', target: 'global.attack', type: ModifierType.FLANKING, value: 2 });
const weapon = { id: 'w', name: 'Vibro Axe', type: 'weapon', system: { weaponCategory: 'melee', proficiency: 'simple', damage: '2d6', proficient: true } };
const attacker = actorOf('Attacker', { bab: 5, str: 2 });
const attack = (target) => resolveAttackBonus(attacker, weapon, null, { attackType: 'melee', targetActor: target, situationalContributions: [flanking()] });

const wandererActor = actorOf('Stock droid', { flags: wanderer.flags });
const beastActor = actorOf('Stock beast', { flags: watchBeast.flags });
const uncannyActor = actorOf('Dodger', { abilityItems: [{ id: 'ud2', name: uncannyII.name, type: 'talent', system: { executionModel: 'PASSIVE', subType: 'RULE', abilityMeta: uncannyII.system.abilityMeta } }] });
const npcWatchBeast = byName(readPack('npc'), 'Watch-Beast');
const durgeNpc = byName(readPack('npc'), 'Durge');
const durgeHeroic = byName(readPack('heroic'), 'Durge');
const plain = actorOf('Plain', { flags: ordinaryBeast.flags });

const base = attack(plain).total;
assert.equal(base, 5 + 2 + 2, 'baseline: BAB 5 + STR 2 + flanking 2 against a defender with no protection');
ok('baseline: an unprotected defender yields the published +2 flanking bonus');

for (const [label, target] of [['npc-pack Watch-Beast', actorOf('npc beast', { flags: npcWatchBeast.flags })], ['npc-pack Durge (Uncanny Dodge II on his statblock)', actorOf('Durge', { flags: durgeNpc.flags })], ['heroic-pack Durge', actorOf('Durge h', { flags: durgeHeroic.flags })], ['Wanderer Scout Surveyor droid (published record)', wandererActor], ['Watch-Beast (published record)', beastActor], ['Uncanny Dodge II (talent record)', uncannyActor]]) {
  assert.equal(getFlankingPrevention(target).prevented, true, `${label}: prevention reads the canonical rule snapshot`);
  const r = attack(target);
  assert.equal(r.total, base - 2, `${label}: flanking bonus withheld`);
  const row = r.typedModifierLedger.find((e) => /flanking/i.test(JSON.stringify(e)));
  assert.ok(row && /cannot be flanked/i.test(JSON.stringify(row)), `${label}: ledger records the withheld flanking contribution and why`);
}
ok('Wanderer droid, Watch-Beast and Uncanny Dodge II each withhold the flanking bonus and record it in the attack ledger');

assert.equal(getFlankingPrevention(plain).prevented, false);
assert.equal(attack(null).total, base, 'no target resolvable: nothing is withheld (no guessing)');
ok('no protection and no target leave the published +2 untouched');

// Non-flanking contributions are unaffected by the prevention.
const charge = createModifier({ source: ModifierSource.CONDITION, sourceId: 'charge', sourceName: 'Charge', target: 'global.attack', type: ModifierType.COMPETENCE, value: 2 });
const withCharge = resolveAttackBonus(attacker, weapon, null, { attackType: 'melee', targetActor: beastActor, situationalContributions: [flanking(), charge] });
assert.equal(withCharge.total, base, 'Charge (+2 competence) still applies; only flanking is withheld');
ok('only the flanking contribution is withheld; other situational bonuses still apply');

// The adapter is data-driven: unknown or parameterised rule types are ignored, never guessed.
const odd = actorOf('Odd', { flags: { 'foundryvtt-swse': { publishedRules: [{ type: 'NOT_A_RULE' }, { type: 'TREAT_SKILL_AS_TRAINED' }, null, 'x'] } } });
assert.equal(getFlankingPrevention(odd).prevented, false);
assert.ok(!odd._ruleSet.has('NOT_A_RULE'));
ok('unknown, parameterised and malformed published-rule entries are ignored');

// Only the owner-approved rule is accepted from published data: every other type is ignored, however valid it is elsewhere.
const { PUBLISHED_RULE_ALLOWLIST } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/published-rule-passive-adapter.js');
assert.deepEqual([...PUBLISHED_RULE_ALLOWLIST], ['CANNOT_BE_FLANKED']);
const sneaky = actorOf('Sneaky', { flags: { 'foundryvtt-swse': { publishedRules: [{ type: 'IGNORE_COVER' }, { type: 'DARKVISION' }, { type: 'IGNORE_TOTAL_CONCEALMENT' }, { type: 'CANNOT_BE_SURPRISED' }, { type: 'CANNOT_BE_FLANKED' }] } } });
assert.deepEqual([...sneaky._ruleSet], ['CANNOT_BE_FLANKED'], 'only CANNOT_BE_FLANKED survives; every other rule type is ignored');
ok('the adapter accepts only the allowlisted rule from published data');

// The same records through the coordinator's OWN registration path (not the adapter called directly), including the npc and heroic copies.
function viaCoordinator(record) {
  const block = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
  const a = { id: record._id, name: record.name, type: 'npc', flags: record.flags, system: { bab: 0, attributes: { str: block(0), dex: block(0), con: block(0), int: block(0), wis: block(0), cha: block(0) }, abilities: {} }, items: items([]), effects: [], getFlag() { return undefined; } };
  AbilityExecutionCoordinator.registerActorAbilities(a);
  return a;
}
for (const [label, rec] of [['beasts.db Watch-Beast', watchBeast], ['npc.db Watch-Beast', npcWatchBeast], ['npc.db Durge', durgeNpc], ['heroic.db Durge', durgeHeroic], ['droids.db Wanderer', wanderer]]) {
  const viaReg = viaCoordinator(rec);
  assert.equal(getFlankingPrevention(viaReg).prevented, true, `${label}: coordinator registration reaches the canonical rule snapshot`);
  assert.equal(attack(viaReg).total, base - 2, `${label}: flanking withheld in real attack resolution`);
}
const ordinaryViaReg = viaCoordinator(ordinaryBeast);
assert.equal(getFlankingPrevention(ordinaryViaReg).prevented, false);
ok('beasts, npc, heroic and droid records reach the rule snapshot through AbilityExecutionCoordinator.registerActorAbilities');

// A change to the published rules invalidates the coordinator's registration cache.
const cached = viaCoordinator(ordinaryBeast);
cached.flags = { 'foundryvtt-swse': { publishedRules: [{ type: 'CANNOT_BE_FLANKED' }] } };
AbilityExecutionCoordinator.registerActorAbilities(cached);
assert.equal(getFlankingPrevention(cached).prevented, true);
ok('editing publishedRules re-registers instead of reusing a stale registration');

// Preview: the dialog says why, and adds no number.
const state = deriveAttackModalState(attacker, weapon, { attackType: 'melee', target: beastActor });
assert.equal(state.contexts.flanking, true);
assert.equal(state.contexts.flankingState, 'PREVENTED');
assert.match(contextControlsHtml(state.contexts, attacker, {}), /cannot be flanked/i);
const plainState = deriveAttackModalState(attacker, weapon, { attackType: 'melee', target: plain });
assert.notEqual(plainState.contexts.flankingState, 'PREVENTED');
assert.doesNotMatch(contextControlsHtml(plainState.contexts, attacker, {}), /cannot be flanked/i);
ok('pre-roll preview names the protection for a protected target and is unchanged for others');

console.log('flanking-prevention-published-creatures.test.mjs: all assertions passed');
