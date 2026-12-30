import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// AMEND-37 slice 1: flanking is resolved per attack by CombatOptionResolver.resolveFlankingState and consumed once by
// resolveAttackBonus. A declaration contributes only when an authenticated GM user confirms it; a player's declaration
// yields no bonus (no WP-41 confirmation path exists) and never blocks the attack; protection, ranged and vehicle attacks
// withhold it; the published +2 does not depend on the house-rule setting.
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

const { resolveAttackBonus } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js');
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const { RuleCollector } = await import('/systems/foundryvtt-swse/scripts/engine/execution/rules/rule-collector.js');
const { PublishedRulePassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/published-rule-passive-adapter.js');
const { createModifier, ModifierType, ModifierSource } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');
const { deriveAttackModalState, contextControlsHtml } = await import('/systems/foundryvtt-swse/scripts/rolls/roll-config.js');

let step = 0;
const ok = (label) => { step += 1; console.log(`  [${step}] ${label} OK`); };
const items = (l) => { const a = [...l]; a.get = (id) => a.find((i) => i.id === id); return a; };
const block = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
function actorOf(name, flags = {}, bab = 0) {
  const a = { id: name, name, type: 'character', flags, system: { bab, attributes: { str: block(2), dex: block(0), con: block(0), int: block(0), wis: block(0), cha: block(0) }, abilities: {} }, items: items([]), effects: [], getFlag() { return undefined; } };
  const rc = new RuleCollector(); PublishedRulePassiveAdapter.registerFromActor(a, rc); rc.finalize(a); return a;
}
const flanking = () => createModifier({ source: ModifierSource.CONDITION, sourceId: 'flanking', sourceName: 'Flanking', target: 'global.attack', type: ModifierType.FLANKING, value: 2 });
const melee = { id: 'w', name: 'Vibro Axe', type: 'weapon', system: { weaponCategory: 'melee', proficiency: 'simple', damage: '2d6', proficient: true } };
const attacker = actorOf('Attacker', {}, 5);
const plain = actorOf('Plain');
const protectedDefender = actorOf('Protected', { 'foundryvtt-swse': { publishedRules: [{ type: 'CANNOT_BE_FLANKED', trait: 'Defensive Awareness' }] } });
const as = (isGM) => { game.user.isGM = isGM; };
const roll = (target, extra = {}) => resolveAttackBonus(attacker, melee, null, { attackType: 'melee', targetActor: target, situationalContributions: [flanking()], ...extra });
const none = resolveAttackBonus(attacker, melee, null, { attackType: 'melee', targetActor: plain }).total;

as(true);
let r = roll(plain);
assert.equal(r.total, none + 2); assert.equal(r.flags.flanking.state, 'CONFIRMED'); assert.equal(r.flags.flanking.source, 'gm-confirmed');
ok('an authenticated GM user declaring flanking is confirmed: +2 and source gm-confirmed');

as(false);
r = roll(plain);
assert.equal(r.total, none, 'no +2 for a player declaration');
assert.equal(r.flags.flanking.state, 'AWAITING_GM_UNAVAILABLE'); assert.equal(r.flags.flanking.source, 'player-declared');
assert.match(JSON.stringify(r.typedModifierLedger), /GM confirmation/);
ok('a player declaration yields no +2, is recorded as player-declared, and the attack still resolves normally');

as(true);
r = roll(protectedDefender);
assert.equal(r.total, none); assert.equal(r.flags.flanking.state, 'PREVENTED');
ok('GM confirmation does not override a cannot-be-flanked defender');

r = resolveAttackBonus(attacker, melee, null, { attackType: 'ranged', targetActor: plain, situationalContributions: [flanking()] });
assert.equal(r.flags.flanking.state, 'INELIGIBLE'); assert.equal(r.total, none);
ok('a ranged attack never takes the flanking bonus');

assert.equal(CombatOptionResolver.resolveFlankingState({ declared: true, attackType: 'melee', domain: 'vehicle', user: { isGM: true } }).state, 'INELIGIBLE');
ok('a vehicle or starship attack is ineligible even for a GM');

assert.equal(CombatOptionResolver.resolveFlankingState({ declared: false, attackType: 'melee', user: { isGM: true } }).state, 'NOT_DECLARED');
assert.equal(roll(plain, { situationalContributions: [] }).flags.flanking, undefined);
ok('no declaration, no flanking state and no change to the attack');

// Per attack: two attacks in a sequence resolve independently (different targets).
as(true);
const a1 = roll(plain), a2 = roll(protectedDefender);
assert.equal(a1.total - a2.total, 2);
ok('each attack resolves its own state (protected and unprotected target in one sequence)');

// The published +2 does not depend on the optional house-rule setting.
const settings = game.settings; 
for (const v of [true, false]) { game.settings.get = (m, k) => (k === 'flankingEnabled' ? v : undefined); assert.equal(roll(plain).total, none + 2); }
ok('the published +2 is the same with the flanking house rule on or off');

// Preview text only; the engine decides.
as(false);
const player = deriveAttackModalState(attacker, melee, { attackType: 'melee', target: plain });
assert.equal(player.contexts.flankingState, 'AWAITING_GM_UNAVAILABLE');
assert.match(contextControlsHtml(player.contexts, attacker, {}), /needs GM confirmation/);
as(true);
const gm = deriveAttackModalState(attacker, melee, { attackType: 'melee', target: plain });
assert.equal(gm.contexts.flankingState, 'CONFIRMED');
as(false);
ok('the dialog preview tells a player their declaration needs GM confirmation and tells a GM it counts as confirmed');
console.log('flanking-declaration-confirmation.test.mjs: all assertions passed');
