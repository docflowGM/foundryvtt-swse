/**
 * FC-087: custom skills could not be rolled because game.swse.utils.math.halfLevel was never defined.
 * Runs production rollCustomSkill + production helpers + the production init hook. Offline only; not FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, swse: {} } });
const initHooks = [];
globalThis.Hooks = { once: (n, fn) => { if (n === 'init') initHooks.push(fn); }, on() {}, callAll() {}, call() {} };
const helpers = {};
globalThis.Handlebars = { helpers, registerHelper: (n, fn) => { helpers[n] = fn; } };
globalThis.ui ??= { notifications: { warn() {}, error() {}, info() {} } };

const S = '/systems/foundryvtt-swse/scripts/';
const { RollCore } = await import(`${S}engine/roll/roll-core.js`);
const { rollCustomSkill } = await import(`${S}rolls/custom-skill-roller.js`);
const { registerCustomSkillsHelpers } = await import(`${S}sheets/v2/custom-skills-helpers.js`);
await import(`${S}utils/skill-use-filter.js`);

const actor = (level) => ({ name: 'T', system: { level, abilities: { int: { mod: 2, value: 14 } }, customSkills: [{ id: 'c1', label: 'Lore', ability: 'int', trained: true, focused: true, miscMod: 1 }] } });
let captured;
const orig = RollCore.execute;
RollCore.execute = async (a) => { captured = a; return { success: false, error: 'stub' }; };

test('init defines utils.math.halfLevel without clobbering existing utils', () => {
  const sentinel = { keep: true };
  game.swse.utils = { Other: sentinel, math: { custom: 1 } };
  for (const fn of initHooks) fn();
  assert.equal(game.swse.utils.math.halfLevel(5), 2);
  assert.equal(game.swse.utils.math.custom, 1);
  assert.equal(game.swse.utils.Other, sentinel);
  assert.ok(game.swse.utils.SkillUseFilter);
});

test('rollCustomSkill passes baseBonus including half level', async () => {
  for (const [lvl, half] of [[6, 3], [7, 3], [1, 0]]) {
    await rollCustomSkill(actor(lvl), 'c1');
    assert.equal(captured.baseBonus, 2 + 5 + 5 + half + 1, `level ${lvl}`);
    assert.equal(captured.domain, 'customSkill.c1');
  }
});

test('helpers compute with odd/undefined levels and no game.swse.utils.math dependency', () => {
  const saved = game.swse.utils.math; delete game.swse.utils.math;
  registerCustomSkillsHelpers();
  assert.equal(helpers.halfLevel(7), 3);
  assert.equal(helpers.halfLevel(undefined), 0);
  assert.equal(helpers.customSkillTotal(actor(7), actor(7).system.customSkills[0]), 2 + 10 + 3 + 1);
  assert.equal(helpers.customSkillTotal(actor(undefined), actor(7).system.customSkills[0]), 13);
  game.swse.utils.math = saved; RollCore.execute = orig;
});
