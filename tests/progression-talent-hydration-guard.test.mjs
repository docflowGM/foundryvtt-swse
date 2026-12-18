import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
globalThis.document ??= { readyState: 'complete', addEventListener() {}, createElement() { return {}; } };
globalThis.HTMLElement ??= class {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.foundry ??= {};
globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= {
  ApplicationV2: class {},
  HandlebarsApplicationMixin: (Base) => class extends Base {},
};
globalThis.ui ??= { notifications: { warn() {}, error() {}, info() {} } };
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() {} };

const { TalentStep } = await import('../scripts/apps/progression-framework/steps/talent-step.js');
const { TalentTreeDB } = await import('../scripts/data/talent-tree-db.js');
const { TalentRegistry } = await import('../scripts/registries/talent-registry.js');

function shell() {
  const renders = [];
  return {
    actor: { id: 'test-actor', name: 'Soldier', system: {} },
    mentor: {},
    progressionSession: { mode: 'chargen', draftSelections: { talents: [] } },
    renders,
    requestRender(options) { renders.push(options); },
  };
}

function stepWithCatalog(available) {
  const step = new TalentStep({ stepId: 'class-talent', slotType: 'class' });
  step._getAvailableTrees = async () => available;
  step._loadTreeDescriptionFallbacks = async () => ({});
  step._getFastSuggestedTrees = () => [];
  return step;
}

test('TalentStep exposes explicit blocked idle/failed states and recovers via Retry', async () => {
  const beforeBuilt = TalentTreeDB.isBuilt;
  const beforeTrees = TalentTreeDB.trees;
  const beforeInitialized = TalentRegistry.isInitialized;
  try {
    TalentTreeDB.isBuilt = true;
    TalentTreeDB.trees = new Map([['test-tree', { id: 'test-tree', name: 'Test Tree' }]]);
    TalentRegistry.isInitialized = () => true;
    const step = stepWithCatalog([]);
    const context = shell();

    assert.equal(step.getHydrationState().state, 'idle');
    assert.ok(step.getBlockingIssues().length > 0, 'idle is not a valid empty tree catalog');
    await step.onStepEnter(context);
    assert.equal(step.getHydrationState().state, 'failed');
    assert.ok(step.getBlockingIssues().length > 0, 'failed catalog blocks Next');
    assert.match(step._getTreeBrowserData({ shell: context }).hydrationError, /retry/i);

    step._getAvailableTrees = async () => [{ id: 'test-tree', name: 'Test Tree' }];
    await step.retryHydration(context);
    assert.equal(step.getHydrationState().state, 'ready');
    assert.equal(step._allTrees.length, 1);
    assert.ok(context.renders.some(r => r.reason === 'talent-retry-hydration'));
  } finally {
    TalentTreeDB.isBuilt = beforeBuilt;
    TalentTreeDB.trees = beforeTrees;
    TalentRegistry.isInitialized = beforeInitialized;
  }
});

test('Concurrent tree entry is single flight; empty member result never becomes a graph', async () => {
  const step = stepWithCatalog([]);
  const context = shell();
  const tree = { id: 'test-tree', name: 'Test Tree', talentIds: ['talent-one'] };
  step._hydration = { state: 'ready', reason: null, message: '' };
  step._getTree = () => tree;
  let fetches = 0;
  let resolveLoad;
  step._getTalentsForTreeCached = async () => {
    fetches++;
    return new Promise(resolve => { resolveLoad = resolve; });
  };
  const first = step._enterTree('test-tree', context);
  const duplicate = step._enterTree('test-tree', context);
  await duplicate;
  assert.equal(fetches, 1, 'duplicate tree enter did not start another fetch');
  assert.equal(step.getHydrationState().state, 'loading', 'Next stays blocked during graph hydration');
  assert.ok(step.getBlockingIssues().length > 0);
  resolveLoad([]);
  await first;
  assert.equal(step._stage, 'browser');
  assert.equal(step._graphData, null);
  assert.equal(step._failedTreeId, 'test-tree');
  assert.match(step._graphError, /retry/i);
  assert.ok(context.renders.length > 0);
});

test('Tree browser retries are wired to the existing delegated action handler', () => {
  const src = fs.readFileSync(new URL('../scripts/apps/progression-framework/steps/talent-step.js', import.meta.url), 'utf8');
  const template = fs.readFileSync(new URL('../templates/apps/progression-framework/steps/talent-tree-browser.hbs', import.meta.url), 'utf8');
  assert.match(src, /action === 'retry-talent-hydration'/);
  assert.match(src, /action === 'retry-talent-tree'/);
  assert.match(template, /data-action="retry-talent-hydration"/);
  assert.match(template, /data-action="retry-talent-tree"/);
  assert.doesNotMatch(src, /treeEnters\.forEach\(/, 'the shell delegated click action must not be wired twice');
  assert.doesNotMatch(src, /exitBtn\.addEventListener\('click'/, 'exit-tree is already delegated');
  assert.doesNotMatch(src, /querySelectorAll\('\[data-action="set-talent-view"\]'\)/,
    'planner view controls must not register redundant delegated click handlers');
  assert.doesNotMatch(src, /querySelectorAll\('\[data-action="fit-talent-tree"\]'\)/,
    'Fit must not register a second click handler');
  assert.doesNotMatch(src, /querySelectorAll\('\[data-action="center-talent-node"\]'\)/,
    'Center must not register a second click handler');
});
