// P5C-RATCHET-AMEND-14 review follow-up: the manual route must not fabricate an action-economy debit for the two cards whose printed cost is not
// one action of their actionType (Droid Shield Mastery = two swift actions; Turn and Burn = move OR reaction + Force Point). Exercises the REAL sheet
// methods _executeManualCombatWorkflow / _deriveCombatActionEconomyType / _announceManualCombatAction with a stubbed economy delegate and chat.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {} };
globalThis.foundry.applications.sheets ??= { ActorSheetV2: class {}, ItemSheetV2: class {}, JournalSheet: class {} };
globalThis.CONFIG = globalThis.CONFIG ?? { SWSE: {}, statusEffects: [], Actor: {}, Item: {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {} };

const { SWSEV2CharacterLikeSheet } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-like-sheet.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
const { registerDroidCombatActionAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/droid-combat-action-adapter.js');

registerDroidCombatActionAdapter();
const cards = CombatActionsMapper._ensureCoreManualCombatActions([]);
const posts = [];
SWSEChat.postHTML = async (p) => { posts.push(p); return {}; };

async function run(key) {
  const card = cards.find((a) => a?.system?.key === key);
  assert.ok(card, `${key}: card present`);
  const spends = [];
  const sheet = Object.create(SWSEV2CharacterLikeSheet.prototype);
  sheet.actor = { id: 'a1', name: 'D-1', items: [] };
  sheet._applyActionEconomy = async (type, meta) => { spends.push([type, meta.actionName]); return true; };
  posts.length = 0;
  const action = { ...card.system, id: key, name: card.name, sourceName: 'Droid Feat', sourceType: 'feat' };
  await sheet._executeManualCombatWorkflow({ action, actionId: key });
  return { spends, posts: [...posts] };
}

// No fabricated debit for the two compound-cost cards; the card states exactly what the player must spend.
const shield = await run('droid-shield-mastery');
assert.deepEqual(shield.spends, [], 'Droid Shield Mastery: no automatic swift debit (the printed cost is two swift actions)');
assert.match(shield.posts[0].content, /two swift actions/);
assert.match(shield.posts[0].content, /nothing is deducted automatically/);

const turn = await run('turn-and-burn');
assert.deepEqual(turn.spends, [], 'Turn and Burn: no automatic move debit (move OR reaction + Force Point)');
assert.match(turn.posts[0].content, /move action/);
assert.match(turn.posts[0].content, /reaction that also costs 1 Force Point/);

// The other three cards keep their ordinary single-action debit, unchanged.
const expected = { 'aiming-accuracy': 'full-round', 'sensor-link': null, 'distracting-droid': null };
for (const key of Object.keys(expected)) {
  const r = await run(key);
  assert.equal(r.spends.length, 1, `${key}: exactly one ordinary economy debit`);
  assert.equal(r.posts.length, 1, `${key}: one manual chat card`);
  if (expected[key]) assert.equal(r.spends[0][0], expected[key], `${key}: debit type is the card's printed action type`);
}
console.log('droid-action-card-economy: OK');
