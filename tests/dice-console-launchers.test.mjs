/** Every Dice Console launcher opens the same console: canvas tool, docked chat, popped-out chat, /dice, bare /r and /roll. Offline only. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.window ??= globalThis;
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};
class AppV2 {
  static DEFAULT_OPTIONS = {};
  rendered = false; fronted = 0;
  constructor() { AppV2.made.push(this); }
  render() { return AppV2.gate.then(() => { this.rendered = true; return this; }); }
  bringToFront() { this.fronted += 1; }
  async close() { this.rendered = false; }
}
AppV2.made = []; AppV2.gate = Promise.resolve();
globalThis.foundry.applications = { api: { ApplicationV2: AppV2, DialogV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, apps: {}, ux: {}, handlebars: {} };
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.game = Object.assign(globalThis.game ?? {}, { user: { id: 'player', isGM: false } });

// Just enough DOM for one button.
class El {
  constructor(tag = 'div') { this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.className = ''; this.id = ''; this.on = {}; }
  setAttribute(k, v) { this.attrs[k] = v; } append(...c) { this.children.push(...c); } prepend(...c) { this.children.unshift(...c); }
  addEventListener(t, f) { (this.on[t] ??= []).push(f); }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelector(sel) {
    const one = (s) => { const last = s.trim().split(' ').at(-1); return this.all().find((e) => (last[0] === '#' ? e.id === last.slice(1) : e.className.split(' ').includes(last.slice(1)))) ?? null; };
    return sel.split(',').map(one).find(Boolean) ?? null;
  }
}
const documentClicks = [];
const page = new El();
globalThis.document = { createElement: (t) => new El(t), querySelector: (s) => page.querySelector(s), addEventListener: (t, f) => { if (t === 'click') documentClicks.push(f); } };

const S = '/systems/foundryvtt-swse/scripts/';
const { HooksRegistry } = await import(`${S}infrastructure/hooks/hooks-registry.js`);
const hooks = {}; HooksRegistry.register = (name, fn) => { (hooks[name] ??= []).push(fn); };
const { CustomRollDialog } = await import(`${S}apps/custom-roll/custom-roll-dialog.js`);
const { registerCustomRollSidebarControl } = await import(`${S}infrastructure/hooks/custom-roll-sidebar-control.js`);
const { registerSWSECanvasTools } = await import(`${S}scene-controls/swse-canvas-tools.js`);
const { sceneControlRegistry } = await import(`${S}scene-controls/api.js`);
const { parseCommandLine } = await import(`${S}commands/command-parser.js`);
registerCustomRollSidebarControl(); registerSWSECanvasTools();

const consoles = () => AppV2.made.filter((a) => a instanceof CustomRollDialog);
const settle = () => new Promise((r) => setTimeout(r, 5));
const reset = async () => { for (const c of consoles()) await c.close(); AppV2.made.length = 0; };

test('the canvas tool is one always-visible button, also for a player, and keeps native tools', () => {
  const controls = { tokens: { name: 'tokens', tools: { select: { name: 'select', order: 1 } } } };
  sceneControlRegistry.applyToControls(controls); sceneControlRegistry.applyToControls(controls);
  const { tools } = controls.tokens;
  assert.equal(tools['swse-dice-console'].title, 'Dice Console');
  assert.equal(tools['swse-dice-console'].visible, true);
  assert.equal(tools['swse-dice-console'].button, true);
  assert.equal('enabled' in tools['swse-dice-console'], false);
  assert.ok(tools.select);
  assert.equal(Object.keys(tools).filter((k) => k.includes('dice')).length, 1);
});

test('clicking the canvas tool opens the console once, however often and fast it is clicked', async () => {
  await reset();
  let release; AppV2.gate = new Promise((r) => { release = r; });
  const button = new El('button'); button.dataset.tool = 'swse-dice-console'; button.closest = () => button;
  let stopped = 0;
  const click = () => documentClicks.forEach((f) => f({ target: button, preventDefault() {}, stopPropagation() { stopped += 1; } }));
  click(); click();
  assert.equal(consoles().length, 1);
  release(); await settle(); click();
  assert.equal(consoles().length, 1);
  assert.equal(consoles()[0].fronted, 1);
  assert.equal(stopped, 3, 'the native tool selection does not also run');
  AppV2.gate = Promise.resolve();
});

test('a console that fails to render can be opened again', async () => {
  await reset();
  AppV2.gate = Promise.reject(new Error('template')); CustomRollDialog.open(); await settle();
  AppV2.gate = Promise.resolve(); CustomRollDialog.open(); await settle();
  assert.equal(consoles().length, 2);
  assert.equal(consoles()[1].rendered, true);
});

test('the docked chat gets one button that survives re-renders and opens the same console', async () => {
  await reset();
  const chat = new El(); const controls = new El(); controls.id = 'chat-controls'; chat.append(controls); page.append(chat);
  for (let i = 0; i < 5; i += 1) hooks.renderChatLog.forEach((f) => f({}, chat));
  const buttons = page.all().filter((e) => e.className.includes('swse-dice-console-launcher'));
  assert.equal(buttons.length, 1);
  assert.equal(buttons[0].attrs['aria-label'], 'Dice Console');
  assert.equal(buttons[0].on.click.length, 1);
  buttons[0].on.click[0]({ preventDefault() {} });
  const first = CustomRollDialog.open();
  assert.equal(consoles().length, 1);
  assert.equal(consoles()[0], first);
  assert.doesNotThrow(() => hooks.renderChatLog.forEach((f) => f({}, undefined)));
});

test('a popped-out chat keeps its header control', () => {
  const controls = []; const app = { constructor: { name: 'ChatLog' } };
  hooks.getHeaderControlsApplicationV2.forEach((f) => { f(app, controls); f(app, controls); });
  assert.equal(controls.length, 1);
});

test('a formula rolls with no character; Initiative, Skill and Ability need one the user owns', async () => {
  const { CustomRollEngine } = await import(`${S}engine/roll/custom-roll-engine.js`);
  const { launchMechanicalRoll } = await import(`${S}apps/custom-roll/mechanical-launch.js`);
  const { RollEngine } = await import(`${S}engine/roll-engine.js`);
  const { SWSEChat } = await import(`${S}chat/swse-chat.js`);
  globalThis.canvas = { tokens: { controlled: [] } }; globalThis.game.user.character = null;
  globalThis.ChatMessage = { applyRollMode: (data) => data, getSpeaker: () => ({}), getWhisperRecipients: () => [] };
  let cards = 0;
  RollEngine.safeRoll = async (formula) => ({ formula, total: 12, dice: [], terms: [] });
  SWSEChat.postRoll = async () => { cards += 1; return { id: 'card' }; };
  const out = await CustomRollEngine.execute({ rollSource: 'die', die: '1d20', modifier: 2, rollMode: 'publicroll', label: 'Luck' });
  assert.equal(out.roll.total, 12);
  assert.equal(cards, 1, 'one card per roll');
  let ran = 0; const rollers = { initiative: async () => { ran += 1; return {}; } };
  const launch = (actor) => launchMechanicalRoll({ kind: 'initiative', actor, user: globalThis.game.user, rollers });
  assert.equal((await launch(null)).status, 'no-actor');
  assert.equal((await launch({ name: 'Vader', testUserPermission: () => false })).status, 'denied');
  assert.equal(ran, 0);
  assert.equal((await launch({ name: 'Mine', testUserPermission: () => true })).status, 'ok');
  assert.equal(ran, 1);
});

test('only a bare /r or /roll is handed over', () => {
  globalThis.document = undefined; // the parser's DOM-free path
  for (const text of ['/dice', '/r', '/roll', '/Roll  ', '<p>/roll</p>']) assert.deepEqual(parseCommandLine(text), { ok: true, launcher: 'dice-console' }, text);
  for (const text of ['/r 1d20', '/roll 2d6+3', '/roll # note', '/gmroll', '/gmroll 1d20', '/blindroll 1d20', '/selfroll 1d20', '/publicroll 1d20']) assert.equal(parseCommandLine(text).code, 'NOT_SWSE', text);
});
