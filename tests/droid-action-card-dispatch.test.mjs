// P5C-RATCHET-AMEND-14 acceptance: the five corrected droid cards DISPATCH to the manual workflow handler through the real
// CombatWorkflowRegistry.execute, not to a handler for their descriptive resolutionMode (none is registered), and stay usable.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {};
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };

const { CombatActionsMapper } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-actions-mapper.js');
const { registerDroidCombatActionAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/droid-combat-action-adapter.js');
const { CombatWorkflowRegistry } = await import('/systems/foundryvtt-swse/scripts/engine/combat/workflow/combat-workflow-registry.js');

registerDroidCombatActionAdapter();
const injected = CombatActionsMapper._ensureCoreManualCombatActions([]);
const KEYS = ['aiming-accuracy', 'turn-and-burn', 'sensor-link', 'distracting-droid', 'droid-shield-mastery'];

for (const key of KEYS) {
  const card = injected.find((a) => a?.system?.key === key);
  assert.ok(card, `${key}: card injected by the adapter`);
  const sys = card.system;
  assert.equal(sys.manualResolution, true, `${key}: manual`);
  assert.equal(sys.automationBoundary, 'guided', `${key}: guided`);
  assert.notEqual(sys.resolutionMode, 'manual', `${key}: resolutionMode stays descriptive (the dispatch must come from manualResolution)`);

  const reg = new CombatWorkflowRegistry();
  const calls = [];
  const handlers = { manual: async (payload) => { calls.push(['manual', payload.action?.key ?? payload.actionId]); return { announced: true }; } };
  handlers[sys.resolutionMode] = undefined; // the descriptive mode has no handler, as in production
  const result = await reg.execute({ actor: { id: 'a1', items: [] }, actionId: key, actionData: { ...sys, key }, handlers });
  assert.equal(calls.length, 1, `${key}: exactly one handler call`);
  assert.equal(calls[0][0], 'manual', `${key}: dispatched to the manual handler`);
  assert.equal(result.success, true, `${key}: successful dispatch (no "No combat workflow handler")`);
  assert.equal(result.mode, 'manual', `${key}: result records the manual mode`);
}

// Control: the pre-amendment shape (manualResolution false + descriptive mode, no handler) fails to dispatch.
{
  const reg = new CombatWorkflowRegistry();
  const r = await reg.execute({ actor: { id: 'a1', items: [] }, actionId: 'x', actionData: { key: 'x', executable: true, manualResolution: false, resolutionMode: 'sensorBroadcast' }, handlers: { manual: async () => ({}) } });
  assert.equal(r.success, false, 'control: an unmapped descriptive mode without manualResolution fails to dispatch');
  assert.match(String(r.reason), /No combat workflow handler for sensorBroadcast/);
}
console.log('droid-action-card-dispatch: OK');
