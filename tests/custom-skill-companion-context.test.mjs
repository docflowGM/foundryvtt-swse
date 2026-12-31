/**
 * Custom skill rolls forward the sheet display context so the in-sheet result popup appears next to the chat card.
 * Offline only; not FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, swse: { utils: { math: { halfLevel: (l) => Math.floor(l / 2) } } } } });
globalThis.Hooks = { once() {}, on() {}, callAll() {}, call() {} };
globalThis.ui ??= { notifications: { warn() {}, error() {}, info() {} } };

const S = '/systems/foundryvtt-swse/scripts/';
const { RollCore } = await import(`${S}engine/roll/roll-core.js`);
const { SWSEChat } = await import(`${S}chat/swse-chat.js`);
const { rollCustomSkill } = await import(`${S}rolls/custom-skill-roller.js`);

const actor = { name: 'T', system: { level: 4, abilities: { int: { mod: 2, value: 14 } }, customSkills: [{ id: 'c1', label: 'Lore', ability: 'int' }] } };
const fakeRoll = { total: 12 };
RollCore.execute = async () => ({ success: true, roll: fakeRoll });
let posted;
SWSEChat.postRoll = async (p) => { posted = p; };

test('custom skill roll forwards the sheet context to the chat post', async () => {
  const button = {}; const sheet = {};
  await rollCustomSkill(actor, 'c1', { sourceElement: button, companionSource: button, sheet, showRollCompanion: true });
  assert.equal(posted.context.sourceElement, button);
  assert.equal(posted.context.companionSource, button);
  assert.equal(posted.context.sheet, sheet);
  assert.equal(posted.context.showRollCompanion, true);
  assert.equal(posted.context.type, 'customSkill');
});

test('a roll with no sheet context still posts (macro callers)', async () => {
  await rollCustomSkill(actor, 'c1');
  assert.equal(posted.context.sheet, null);
  assert.equal(posted.roll, fakeRoll);
});
