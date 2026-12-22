// Ability checks open the canonical pre-roll modifier dialog (live shakedown: the sheet called SWSERoll.rollAbility without showDialog, so
// all six checks rolled immediately). The dialog uses the established ability palette (--swse-ability-* in secondary-surfaces.css);
// Cancel performs no roll, chat post or resource spend; the dialog's modifiers reach RollCore exactly once. Real rollAbility path.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ foundry: { applications: { api: { ApplicationV2: class { render() { return this; } }, HandlebarsApplicationMixin: (B) => class extends (B ?? Object) {}, DialogV2: class {} } } } });
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.window = globalThis.window ?? { addEventListener() {}, removeEventListener() {}, __SWSE_CONTRACT_INITIALIZED__: false };
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = globalThis.document ?? { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {}, classList: { add() {}, remove() {} } }), readyState: 'complete', addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: { appendChild() {}, classList: { add() {}, remove() {}, contains: () => false } }, head: { appendChild() {} }, documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {} } } };
globalThis.HTMLElement = globalThis.HTMLElement ?? class HTMLElement {};
globalThis.Hooks = globalThis.Hooks ?? { on() {}, once() {}, callAll() {}, call() { return true; } };
for (const l of ['log', 'info', 'debug']) console[l] = () => {};

const { buildRollConfigModel } = await import('/systems/foundryvtt-swse/scripts/rolls/roll-config.js');
const { SWSEDialogV2 } = await import('/systems/foundryvtt-swse/scripts/apps/dialogs/swse-dialog-v2.js');
const { RollCore } = await import('/systems/foundryvtt-swse/scripts/engine/roll/roll-core.js');
const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');

const actor = { id: 'a1', name: 'Yarek', items: [], getRollData: () => ({}),
  system: { level: 1, attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 14 }])),
    derived: { attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { mod: 2, total: 14 }])) } } };

test('the dialog accent for each ability is the established palette (Argent, Teal, Rust, Magenta, Purple, Blue)', async () => {
  const palette = { str: '214,209,191', dex: '0,212,204', con: '229,116,63', int: '239,115,231', wis: '171,145,255', cha: '49,189,255' };
  for (const [k, rgb] of Object.entries(palette)) {
    const model = await buildRollConfigModel({ rollType: 'ability', abilityKey: k, actor, title: k });
    assert.equal(model.accentRgb, rgb, k);
  }
  const css = fs.readFileSync(new URL('../styles/system/secondary-surfaces.css', import.meta.url), 'utf8');
  for (const v of ['oklch(0.86 0.025 96)', 'oklch(0.78 0.145 190)', 'oklch(0.68 0.155 44)', 'oklch(0.74 0.205 330)', 'oklch(0.73 0.165 292)', 'oklch(0.76 0.155 238)'])
    assert.ok(css.includes(v), `palette source still ${v}`);
});

const run = async (choose) => {
  const calls = [];
  const origRender = SWSEDialogV2.prototype.render, origExec = RollCore.execute;
  SWSEDialogV2.prototype.render = function () { queueMicrotask(() => choose(this.data)); return this; };
  RollCore.execute = async (req) => { calls.push(req); return { success: false, error: 'stub' }; };
  try { return { result: await SWSERoll.rollAbility(actor, 'dex', { showDialog: true }), calls }; }
  finally { SWSEDialogV2.prototype.render = origRender; RollCore.execute = origExec; }
};

test('Cancel performs no roll (RollCore never called)', async () => {
  const { result, calls } = await run((data) => data.buttons.cancel.callback());
  assert.equal(result, null);
  assert.equal(calls.length, 0);
});

test('Roll passes the dialog modifiers to RollCore once', async () => {
  const fields = { customModifier: '3', rollMode: 'gmroll' };
  globalThis.FormData = class { get(k) { return fields[k] ?? null; } *entries() { yield* Object.entries(fields); } };
  const form = {};
  const root = Object.assign(new globalThis.HTMLElement(), { querySelector: (sel) => (sel === 'form' ? form : null), querySelectorAll: () => [] });
  const { calls } = await run((data) => data.buttons.roll.callback(root));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].domain, 'ability.dex');
  assert.equal(calls[0].context.customModifier, 3);
  assert.equal(calls[0].baseBonus, 2 + 3);
});

test('every ability button on the unified actor sheet and the vehicle sheet requests the dialog', () => {
  for (const f of ['scripts/sheets/v2/character-like-sheet.js', 'scripts/sheets/v2/vehicle-actor-sheet.js']) {
    const src = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    const calls = src.match(/SWSERoll\.rollAbility\([^;]*\);/g) || [];
    assert.ok(calls.length >= 1, f);
    for (const c of calls) assert.match(c, /showDialog: true/, `${f}: ${c}`);
  }
});
