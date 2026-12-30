import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';

// D5/D6 droid size + locomotion (owner decisions). Executes production DroidBuilderStep.
// (harness copied from the FC-051 test) FC-051: a new droid actor carries schema placeholder slots (locomotion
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


const newActor = (system = {}) => ({ type: 'droid', system: { isDroid: true, droidSystems: { stateMode: 'NEW', locomotion: { name: '', speed: 0 }, processor: { name: '' } }, ...system } });
async function enter(actor, session = {}) {
  const step = new DroidBuilderStep({ stepId: 'droid-builder', id: 'droid-builder', label: 'Droid Systems' });
  const shell = { progressionSession: { subtype: 'droid', draftSelections: {}, ...session }, actor };
  await step.onStepEnter(shell);
  return { step, shell };
}
const loco = step => step._droidState.droidSystems.locomotion;

test('D5: a new player-created droid starts Medium + walking (speed 6), as an editable selection', async () => {
  const { step } = await enter(newActor());
  assert.equal(step._droidState.droidSize, 'medium');
  assert.equal(step._droidState.sizeSource, 'new-droid-starting-selection');
  assert.equal(loco(step).id, 'walking');
  assert.equal(loco(step).speed, 6);
  assert.deepEqual(step.getBlockingIssues(), []);
});

test('D5: the Small option is preserved (tracked, speed 4, +2 Dex -2 Str)', async () => {
  const { step, shell } = await enter(newActor());
  const swap = step.setDroidSize('small', shell);
  assert.equal(swap, true);
  const mods = step.getStepData ? (await step.getStepData({ shell })).builderVm : null;
  assert.equal(step._droidState.droidSize, 'small');
  const { DROID_SIZE_PACKAGES } = await import('../scripts/engine/progression/droids/droid-trait-rules.js');
  assert.deepEqual(DROID_SIZE_PACKAGES.small.abilityMods, { str: -2, dex: 2 });
  assert.equal(DROID_SIZE_PACKAGES.small.defaultLocomotion, 'tracked');
  assert.equal(DROID_SIZE_PACKAGES.small.baseSpeed, 4);
});

test('D5: Small chosen at the start gets its own published default (tracked, 4)', async () => {
  const { step } = await enter(newActor(), { draftSelections: { droid: { droidSize: 'small' } }, droidContext: { size: 'small' } });
  assert.equal(step._droidState.droidSize, 'small');
  assert.equal(step._droidState.sizeSource, 'recorded');
  assert.equal(loco(step).id, 'tracked');
  assert.equal(loco(step).speed, 4);
});

test('D5: an existing/finalized droid with no recorded size is NOT defaulted to Medium', async () => {
  const actor = newActor({ droidSystems: { stateMode: 'FINALIZED', locomotion: { id: 'wheeled' }, processor: { id: 'heuristic' } } });
  const { step } = await enter(actor);
  assert.equal(step._droidState.droidSize, '');
  assert.equal(step._droidState.sizeSource, 'unresolved');
  assert.ok(step.getBlockingIssues().some(i => /size unresolved/i.test(i)));
  assert.equal(step.getSelection().isComplete, false);
});

test('D5: a stock/standard-model droid without a published size stays unresolved', async () => {
  const { step } = await enter(newActor(), { droidContext: { creationMode: 'standard-model' } });
  assert.equal(step._droidState.droidSize, '');
  assert.equal(loco(step), null);
  assert.ok(step.getBlockingIssues().some(i => /size unresolved/i.test(i)));
});

test('D5: an unresolved size stays unresolved until the player chooses one', async () => {
  const { step, shell } = await enter(newActor({ droidSystems: { stateMode: 'PENDING' } }));
  assert.equal(step._droidState.droidSize, '');
  assert.equal(step.setDroidSize('', shell), false);
  assert.equal(step._droidState.droidSize, '');
});

test('D6: a size change KEEPS the chosen locomotion and reprices it (no silent swap)', async () => {
  const { step, shell } = await enter(newActor());
  assert.equal(step.purchaseSystem('locomotion', 'wheeled'), true);
  assert.equal(loco(step).speed, 8);
  const mediumCost = loco(step).cost;
  assert.equal(mediumCost, 320);
  step.setDroidSize('large', shell);
  assert.equal(loco(step).id, 'wheeled');
  assert.equal(loco(step).speed, 10);
  assert.equal(loco(step).cost, 1000);
  step.setDroidSize('small', shell);
  assert.equal(loco(step).id, 'wheeled');
  assert.equal(loco(step).speed, 6);
  assert.equal(loco(step).cost, 360);
  assert.equal(step._droidState.droidCredits.spent, 360);
});

test('D6: default walking is kept (not swapped to the new size default) when size changes to Small, and is repriced', async () => {
  const { step, shell } = await enter(newActor());
  step.setDroidSize('small', shell);
  assert.equal(loco(step).id, 'walking');
  assert.equal(loco(step).speed, 4);
  assert.equal(loco(step).cost, 320);       // no longer the free Small default (tracked); canonical price
  assert.equal(loco(step).isGranted, false);
});

test('D6: an over-budget combination after a size change blocks finalization with a reason', async () => {
  const { step, shell } = await enter(newActor());
  step.purchaseSystem('locomotion', 'wheeled');
  step.setDroidSize('colossal', shell);
  assert.equal(loco(step).id, 'wheeled');
  const issues = step.getBlockingIssues();
  assert.ok(issues.some(i => /Over budget/.test(i)), issues.join('|'));
  assert.equal(step.getSelection().isComplete, false);
});

test('D6: a locomotion that cannot be priced at the new size is kept, blocked, and explained', async () => {
  const { step, shell } = await enter(newActor());
  step._droidState.droidSystems.locomotion = { ...loco(step), quoteStatus: 'BLOCKED', quoteBlockingReason: 'No published price at this size' };
  const issues = step._validateDroidBuild().issues;
  assert.ok(issues.some(i => /cannot be validated\/priced at size medium/.test(i) && /kept/.test(i)), issues.join('|'));
  assert.equal(loco(step).id, 'walking');
});

test('presentation: unresolved size is labelled, never Medium', async () => {
  const { DroidBuilderViewModelAdapter } = await import('../scripts/apps/progression-framework/steps/droid-builder-view-model.js');
  const actor = newActor({ droidSystems: { stateMode: 'FINALIZED', locomotion: { id: 'wheeled' } } });
  const { step } = await enter(actor);
  const vm = DroidBuilderViewModelAdapter.build({ droidState: step._droidState, readiness: step._validateDroidBuild() });
  assert.equal(JSON.stringify(vm).includes('"sizeLabel":"Medium"'), false);
  assert.ok(JSON.stringify(vm).includes('Size Unresolved'));
});
