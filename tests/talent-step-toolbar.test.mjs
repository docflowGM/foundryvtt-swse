// Talent step toolbar: one fixed bar holds the tree title and every tree control; only the step body below it scrolls.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; window.addEventListener ??= () => {}; window.removeEventListener ??= () => {};
globalThis.document ??= { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), addEventListener() {}, body: { appendChild() {} }, head: { appendChild() {} } };
globalThis.HTMLElement ??= class {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } }; globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
const file = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const lang = JSON.parse(file('lang/en.json'));
game.i18n = { localize: (key) => key.split('.').reduce((node, part) => node?.[part], lang) ?? key };
const { ClassTalentStep, GeneralTalentStep } = await import('../scripts/apps/progression-framework/steps/talent-step.js');
const T = 'templates/apps/progression-framework/';

const TREES = { a: { id: 'a', name: 'Inspiration' }, b: { id: 'b', name: 'Fortune' } };
const makeStep = (Step = ClassTalentStep) => {
  const step = new Step({ stepId: 'class-talent' });
  step._getTree = (id) => TREES[id] ?? null;
  return step;
};
const openTree = (step, id) => { step._stage = 'graph'; step._selectedTreeId = id; };
const makeShell = (scrollTop = 0) => {
  const body = { scrollTop, querySelector: () => null };
  const element = { querySelector: (sel) => (sel === '[data-prog-scroll-key="step-body"]' ? body : null), querySelectorAll: () => [] };
  const shell = { actor: null, element, renders: [], setFocusedItem() {}, requestRender(opts) { shell.renders.push(opts); } };
  return { shell, body, element };
};
const event = { preventDefault() {}, stopPropagation() {} };

test('tree browser: browsing title and search, no tree name and no tree controls', () => {
  const config = makeStep().getUtilityBarConfig();
  assert.equal(config.toolbar.title, 'Choose a Talent Tree');
  assert.equal(config.toolbar.context, 'Class Talent');
  assert.equal(config.toolbar.actions, undefined);
  assert.equal(config.search.enabled, true);
  assert.equal(makeStep(GeneralTalentStep).getUtilityBarConfig().toolbar.context, 'Heroic Talent');
});

test('inside a tree: name, sigil and all five controls; the name follows the selected tree', () => {
  const step = makeStep();
  openTree(step, 'a');
  const bar = step.getUtilityBarConfig().toolbar;
  assert.equal(bar.title, 'Inspiration');
  assert.ok(bar.sigil);
  assert.deepEqual(bar.actions.map((a) => [a.label, a.action, a.viewMode]), [
    ['Both', 'set-talent-view', 'both'], ['List', 'set-talent-view', 'list'], ['Map', 'set-talent-view', 'map'],
    ['Fit', 'fit-talent-tree', undefined], ['Back to Trees', 'exit-tree', undefined],
  ]);
  openTree(step, 'b');
  assert.equal(step.getUtilityBarConfig().toolbar.title, 'Fortune');
});

test('every toolbar action is handled; a view change marks the active button and keeps the scroll position', () => {
  const step = makeStep();
  openTree(step, 'a');
  for (const action of step.getUtilityBarConfig().toolbar.actions.slice(0, 4)) {
    const { shell, body } = makeShell(240);
    const target = { dataset: { action: action.action, viewMode: action.viewMode }, closest: () => null };
    assert.equal(step.handleAction(action.action, event, target, shell), true, action.label);
    assert.equal(body.scrollTop, 240, `${action.label} must not jump`);
    assert.ok(shell.renders.length && shell.renders.every((r) => r.regions.includes('utility')), 'the toolbar repaints');
    if (action.viewMode) assert.deepEqual(step.getUtilityBarConfig().toolbar.actions.filter((a) => a.active).map((a) => a.viewMode), [action.viewMode]);
  }
});

test('Back to Trees repaints the toolbar and returns to the tree list where the player left it', async () => {
  const step = makeStep();
  openTree(step, 'a');
  step._browserScrollTop = 310;
  const { shell, body, element } = makeShell(90);
  step.handleAction('exit-tree', event, { dataset: {}, closest: () => null }, shell);
  assert.equal(step._stage, 'browser');
  assert.deepEqual(shell.renders.at(-1).regions, ['work-surface', 'utility', 'details']);
  assert.equal(step.getUtilityBarConfig().toolbar.title, 'Choose a Talent Tree');
  await step.afterRender(shell, element);
  assert.equal(body.scrollTop, 310);
  body.scrollTop = 55;
  await step.afterRender(shell, element);
  assert.equal(body.scrollTop, 55, 'applied once; later repaints leave the position alone');
});

test('templates: the step banner yields to a toolbar only; no control is rendered twice', () => {
  const shell = file(`${T}progression-shell.hbs`);
  assert.match(shell, /\{\{#if stepContext\}\}\{\{#unless utilityBarConfig\.toolbar\}\}\s*<div class="prog-step-context-banner">/);
  const scroller = shell.indexOf('data-prog-scroll-key="step-body"');
  assert.ok(scroller > shell.indexOf('data-region="utility-bar"'), 'the toolbar region is outside and above the scroll body');
  for (const name of ['graph', 'browser']) assert.doesNotMatch(file(`${T}steps/talent-tree-${name}.hbs`), /set-talent-view|fit-talent-tree|exit-tree|selectedTreeName/);
  assert.match(file(`${T}steps/talent-tree-graph.hbs`), /center-talent-node/, 'Center stays with the map');
});

test('other steps keep a banner with real step numbers', () => {
  const src = file('scripts/apps/progression-framework/shell/progression-shell.js');
  assert.doesNotMatch(src, /Step {2}of/);
  assert.match(src, /`Step \$\{this\.currentStepIndex \+ 1\} of \$\{this\.steps\.length\}`/);
});

test('css: the step body is the only vertical scroller of the talent step', () => {
  const css = file('styles/progression-framework/steps/talent-step.css');
  const rule = (selector) => css.split(selector)[1]?.split('}')[0] ?? '';
  assert.match(rule('.progression-shell[data-step-id*="talent"] [data-region="work-surface"] {'), /overflow: hidden/);
  assert.match(rule('.progression-shell[data-step-id*="talent"] [data-prog-region-body="work-surface"] {'), /overflow-y: auto/);
  assert.equal(css.split('data-step-id*="talent"').length - 1, 2, 'no stacked per-step overflow overrides');
});
