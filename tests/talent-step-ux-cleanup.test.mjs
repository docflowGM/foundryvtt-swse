// Talent step UX (owner shakedown): no redundant LEGAL badges, no decorative theme-label text, one canonical rules text, a
// "[Mentor]'s Take" from existing authored commentary, and List-view-only expandable chains of locked dependents.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; window.addEventListener ??= () => {}; window.removeEventListener ??= () => {};
globalThis.document ??= { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), addEventListener() {}, body: { appendChild() {} }, head: { appendChild() {} } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } }; globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
const { buildTalentDependencyChains } = await import('../scripts/apps/progression-framework/steps/talent-step.js');
const read = (p) => fs.readFileSync(new URL(`../templates/apps/progression-framework/${p}`, import.meta.url), 'utf8');

test('chains: locked dependents nest under their available ancestor once; cycles and depth are bounded; nothing becomes selectable', () => {
  const node = (dependents) => ({ dependents });
  const graph = { nodes: new Map([['a', node(['b', 'c'])], ['b', node(['d'])], ['c', node(['d'])], ['d', node(['b'])], ['x', node([])], ['z', node([])]]) };
  const available = [{ id: 'a', name: 'A' }, { id: 'x', name: 'X' }];
  const locked = [{ id: 'b', name: 'B', lockReason: 'needs A' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }, { id: 'z', name: 'Z' }];
  const { byParent, attached } = buildTalentDependencyChains(available, locked, graph);
  const a = byParent.get('a');
  assert.deepEqual(a.map((n) => n.id), ['b', 'c']);
  assert.deepEqual(a[0].children.map((n) => n.id), ['d'], 'B -> D nested');
  assert.deepEqual(a[1].children, [], 'D already shown once (no duplicate under C)');
  assert.deepEqual(byParent.get('x'), []);
  assert.deepEqual([...attached].sort(), ['b', 'c', 'd']); assert.ok(!attached.has('z'), 'no verified parent: stays in Locked / Future');
  assert.ok(a.every((n) => !('isSelectable' in n)), 'chain nodes are inspect-only');
});

test('templates: no LEGAL badge on available cards or details; no theme signal text; single Talent Details; Mentor take; list-only chains', () => {
  const graph = read('steps/talent-tree-graph.hbs'); const details = read('details-panel/talent-details.hbs');
  assert.doesNotMatch(graph, /talent-choice-badge--available/); assert.doesNotMatch(details, /available-badge/);
  assert.doesNotMatch(graph, /\{\{visualSignal\}\}|\{\{visualMotion\}\}/);
  assert.match(details, /Talent Details/); assert.doesNotMatch(details, /SWSE\.Progression\.Common\.Benefit/);
  assert.match(details, /\{\{mentorTake\.name\}\}'s Take/);
  assert.match(graph, /\{\{#if chain\.length\}\}[\s\S]*talentChainNodes/);
  const lang = JSON.parse(fs.readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8'));
  assert.equal(lang.SWSE.Progression.Talent.Stage.LegalActivations, 'Available Talents');
  const src = fs.readFileSync(new URL('../scripts/apps/progression-framework/steps/talent-step.js', import.meta.url), 'utf8');
  assert.match(src, /const listChains = this\._viewMode === 'list'/, 'chains are built for List view only');
});
