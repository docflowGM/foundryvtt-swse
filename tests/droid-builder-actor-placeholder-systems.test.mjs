import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';

// FC-051: a new droid actor carries schema placeholder slots (locomotion
// { name:'', speed:0 }, processor { name:'', slotKey }) with no component
// identity. They must never override the chassis baseline, or the builder's
// quote is permanently BLOCKED and Droid Systems cannot be completed.
// Executes the production DroidBuilderStep; only the Foundry browser globals
// its import graph touches are stubbed (offline harness, not FOUNDRY_TESTED).
registerFoundryPathLoader();
class AppV2 {}
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { createElement: () => ({}), addEventListener() {} };
globalThis.foundry = {
  applications: {
    api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: B => class extends B {}, DialogV2: class {} },
    ux: {}, handlebars: { loadTemplates: async () => {}, renderTemplate: async () => '' }
  },
  utils: { deepClone: x => JSON.parse(JSON.stringify(x)), mergeObject: (a, b) => Object.assign(a, b) }
};
globalThis.Hooks = { on() {}, once() {}, call() {}, callAll() {} };
globalThis.game = { settings: { get: () => undefined, register() {} }, i18n: { localize: k => k }, user: {}, modules: new Map() };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };

const { DroidBuilderStep } = await import('../scripts/apps/progression-framework/steps/droid-builder-step.js');

const TEMPLATE_DROID_SYSTEMS = () => ({
  buildHistory: [], degree: '', size: '', stateMode: 'NEW',
  locomotion: { name: '', speed: 0 },
  processor: { name: '', active: true, slotKey: 'primaryProcessor' },
  armor: { name: '', rating: 0 },
  processors: [], appendages: [], accessories: [], sensors: [], weapons: []
});

async function enter(droidSystems, droidSize = 'medium') {
  const step = new DroidBuilderStep({ stepId: 'droid-builder', id: 'droid-builder', label: 'Droid Systems' });
  const shell = {
    progressionSession: { subtype: 'droid', draftSelections: {} },
    actor: { type: 'droid', system: { isDroid: true, droidSystems, droidSize, droidDegree: '' } }
  };
  await step.onStepEnter(shell);
  return step;
}

test('actor template placeholder locomotion/processor do not block Droid Systems', async () => {
  const step = await enter(TEMPLATE_DROID_SYSTEMS());
  assert.deepEqual(step.getBlockingIssues(), []);
  assert.equal(step.getSelection().isComplete, true);
  const sys = step._droidState.droidSystems;
  assert.equal(sys.locomotion.id, 'walking');
  assert.equal(sys.processor.id, 'heuristic');
  assert.equal(sys.locomotion.quoteStatus, 'OK');
});

test('a real installed component on the actor is still preserved', async () => {
  const systems = TEMPLATE_DROID_SYSTEMS();
  systems.locomotion = { id: 'wheeled', name: 'Wheeled', speed: 8 };
  const step = await enter(systems);
  assert.equal(step._droidState.droidSystems.locomotion.id, 'wheeled');
});

test('a source-unresolved size still fails closed (no Medium fallback in the quote)', async () => {
  // Published speeds for walking are not printed for fine; the quote must stay blocked.
  const step = await enter(null, 'fine');
  assert.ok(step.getBlockingIssues().some(i => /Unresolved component quote/.test(i)));
});
