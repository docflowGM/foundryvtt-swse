import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// P0-A: a mandatory General Feat step must not be bypassable by overlapping Next requests, slow hydration, or a failed catalog lookup.
globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {} }; globalThis.document = globalThis.document || { readyState: 'complete', addEventListener() {}, createElement() { return {}; } }; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.foundry.applications.handlebars ??= { renderTemplate: async () => '' };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const warnings = [];
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
const { FeatStep } = await import('../scripts/apps/progression-framework/steps/feat-step.js');
const { FeatRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-registry.js');
const { ProgressionShell } = await import('../scripts/apps/progression-framework/shell/progression-shell.js');

const FEATS = Array.from({ length: 90 }, (_, i) => ({ id: `f${i}`, name: `Feat ${i}`, type: 'feat', system: {} }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeStep({ legal = FEATS, delay = 0, fail = false, registry = FEATS } = {}) {
  const step = new FeatStep({ stepId: 'general-feat', slotType: 'heroic' }, {});
  step._loadMapping = async () => null;
  step._getLegalFeats = async () => { if (delay) await sleep(delay); if (fail) throw new Error('lookup failed'); return legal; };
  step._getSuggestedFeats = async () => [];
  step._refreshGroupedFeats = () => {};
  step._ensureActiveCategory = () => {};
  step._ensureDefaultFocusedFeat = () => {};
  step._getRequiredFeatCount = () => 1;
  step._getCommittedFeatsForSlot = () => [];
  FeatRegistry.isBuilt = true;
  FeatRegistry.list = () => registry;
  const shell = { actor: { id: 'a', name: 'T' }, mode: 'chargen', progressionSession: { draftSelections: {}, mode: 'chargen' }, mentor: {}, requestRender: async () => {} };
  return { step, shell };
}

test('Soldier-sized pool: 90 legal feats, nothing selected -> Next is blocked', async () => {
  const { step, shell } = makeStep();
  await step.onStepEnter(shell);
  assert.equal(step.getHydrationState().state, 'ready');
  assert.equal(step._legalFeats.length, 90);
  assert.equal(step.getBlockingIssues().length, 1, 'a required general feat cannot be skipped');
});

test('slow hydration: the step is blocked (not skippable) while loading, then enforces the selection once ready', async () => {
  const { step, shell } = makeStep({ delay: 40 });
  const entering = step.onStepEnter(shell);
  await sleep(5);
  assert.equal(step.getHydrationState().state, 'loading');
  assert.ok(step.getBlockingIssues().length > 0, 'loading is a block, never "no choices"');
  await entering;
  assert.equal(step.getHydrationState().state, 'ready');
  assert.equal(step.getBlockingIssues().length, 1);
});

test('failed lookup is FAILED, not zero legal feats, and is not waived', async () => {
  const { step, shell } = makeStep({ fail: true });
  await step.onStepEnter(shell);
  assert.equal(step.getHydrationState().state, 'failed');
  assert.equal(step._noChoicesAvailable, false);
  assert.ok(step.getBlockingIssues().length > 0);
});

test('empty catalog is FAILED (not skippable); retry after the catalog loads recovers', async () => {
  const { step, shell } = makeStep({ registry: [] });
  await step.onStepEnter(shell);
  assert.equal(step.getHydrationState().state, 'failed');
  assert.ok(step.getBlockingIssues().length > 0);
  FeatRegistry.list = () => FEATS;
  await step.retryHydration(shell);
  assert.equal(step.getHydrationState().state, 'ready');
  assert.equal(step._legalFeats.length, 90);
});

test('READY with zero legal feats is still not a waiver for a required chargen general feat', async () => {
  const { step, shell } = makeStep({ legal: [] });
  await step.onStepEnter(shell);
  assert.equal(step.getHydrationState().state, 'ready');
  assert.ok(step.getBlockingIssues().length > 0);
});

test('a superseded (stale) onStepEnter cannot overwrite newer step state', async () => {
  const { step, shell } = makeStep({ delay: 30 });
  const first = step.onStepEnter(shell);
  step._getLegalFeats = async () => FEATS.slice(0, 3);
  const second = step.onStepEnter(shell);
  await Promise.all([first, second]);
  assert.equal(step._legalFeats.length, 3);
  assert.equal(step.getHydrationState().state, 'ready');
});

test('shell single-flight: overlapping Next requests run the transition once and never skip a mandatory step', async () => {
  const calls = [];
  const fake = Object.create(ProgressionShell.prototype);
  Object.assign(fake, { isProcessing: false, _navigationInFlight: null, _stepHydrating: false });
  fake._cancelAutoAdvance = () => {};
  fake._onNextStepImpl = async () => { calls.push('impl'); await sleep(20); };
  await Promise.all([fake._onNextStep({}, {}), fake._onNextStep({}, {}), fake._onNextStep({}, {})]);
  assert.deepEqual(calls, ['impl'], 'duplicate Next requests are rejected, not queued');
  assert.equal(fake._navigationInFlight, null, 'the lock is released afterwards');
  fake._stepHydrating = true;
  await fake._onNextStep({}, {});
  assert.deepEqual(calls, ['impl'], 'Next is refused while the destination step is hydrating');
});

test('shell refuses Next when the current step reports non-ready hydration', async () => {
  const { step, shell } = makeStep({ delay: 40 });
  const entering = step.onStepEnter(shell);
  const fake = Object.create(ProgressionShell.prototype);
  Object.assign(fake, { isProcessing: false, _navigationInFlight: null, _stepHydrating: false, currentStepIndex: 0,
    steps: [{ stepId: 'general-feat' }, { stepId: 'class-talent' }], stepPlugins: new Map([['general-feat', step]]) });
  fake._cancelAutoAdvance = () => {};
  fake._activateStep = async () => { throw new Error('must not advance'); };
  warnings.length = 0;
  await fake._onNextStep({}, {});
  assert.ok(warnings.length >= 1);
  await entering;
});

test('legal General Feat choices render before slow recommendations finish', async () => {
  const { step, shell } = makeStep();
  let resolveSuggestions;
  step._getSuggestedFeats = () => new Promise(resolve => { resolveSuggestions = resolve; });
  step._refreshGroupedFeats = () => {
    step._groupedFeats = { general: { label: 'General', feats: [...step._legalFeats], isSuggested: false } };
  };
  // Exercise the production category resolver (makeStep stubs this by default).
  step._ensureActiveCategory = FeatStep.prototype._ensureActiveCategory;
  await step.onStepEnter(shell);
  assert.equal(step.getHydrationState().state, 'ready', 'legal-pool hydration must finish without waiting for suggestions');
  assert.equal(step._legalFeats.length, 90);
  assert.equal(step._groupedFeats.general.feats.length, 90, 'all selectable feats are already available in the category browser');
  assert.equal(step._activeCategory, 'general');
  assert.equal(step._suggestedFeats.length, 0, 'slow advisory data does not block the legal pool');
  assert.equal(step.getBlockingIssues().length, 1, 'mandatory selection still blocks Next until a feat is chosen');
  resolveSuggestions([{ id: 'f0', name: 'Feat 0' }]);
  await sleep(0);
  assert.equal(step._suggestedFeats.length, 1);
  assert.equal(step._groupedFeats.general.feats.length, 90);
  assert.equal(step.getHydrationState().state, 'ready');
});

test('late recommendations from a prior feat entry cannot overwrite the current entry', async () => {
  const { step, shell } = makeStep();
  let resolveOld;
  let calls = 0;
  step._getSuggestedFeats = () => ++calls === 1
    ? new Promise(resolve => { resolveOld = resolve; })
    : Promise.resolve([{ id: 'current', name: 'Current' }]);
  await step.onStepEnter(shell);
  await step.onStepEnter(shell);
  await sleep(0);
  assert.deepEqual(step._suggestedFeats.map(f => f.id), ['current']);
  resolveOld([{ id: 'stale', name: 'Stale' }]);
  await sleep(0);
  assert.deepEqual(step._suggestedFeats.map(f => f.id), ['current'], 'stale advisory result ignored');
});

test('recommendation failure cannot turn a ready required feat step into a failed or skipped step', async () => {
  const { step, shell } = makeStep();
  step._getSuggestedFeats = async () => { throw new Error('recommendations down'); };
  await step.onStepEnter(shell);
  await sleep(0);
  assert.equal(step.getHydrationState().state, 'ready');
  assert.equal(step._legalFeats.length, 90);
  assert.equal(step.getBlockingIssues().length, 1);
});
