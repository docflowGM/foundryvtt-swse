import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.game = globalThis.game ?? { combat: null, user: { isGM: true, id: 'u' } };
// F-FRC-007: the Force-talent actions live in force-talent-actions.js and are installed on ForceExecutor, so every existing call site is unchanged.
const { ForceExecutor } = await import('../scripts/engine/force/force-executor.js');
const { ForceTalentActions } = await import('../scripts/engine/force/force-talent-actions.js');
const names = Object.getOwnPropertyNames(ForceTalentActions).filter(n => !['length', 'name', 'prototype'].includes(n));
assert.ok(names.length >= 12, `the extracted class carries the talent actions (${names.length})`);
for (const n of ['getForceFlowState', 'handleForceFlowNaturalOne', 'activateAversion', 'promptIllusion', 'executeIllusion', 'promptLink', 'activateLink', 'promptTelepathicLink', 'promptSuppressForce', 'executeSuppressForce', 'grantTelepathicInfluenceForcePoint']) {
  assert.ok(names.includes(n), `${n} extracted`);
  assert.equal(typeof ForceExecutor[n], 'function', `ForceExecutor.${n} still callable`);
  assert.equal(ForceExecutor[n], ForceTalentActions[n], `${n} is the extracted implementation`);
}
// `this` inside an installed method is ForceExecutor: Force Flow state reads the executor's own _encounterId/_getTalentFlag helpers
const actor = { id: 'A', name: 'A', getFlag: () => undefined, system: {}, items: [] };
const state = ForceExecutor.getForceFlowState(actor);
assert.equal(state.total, 0);
// the extracted module never imports the executor (one-way module graph)
assert.doesNotMatch(readFileSync(new URL('../scripts/engine/force/force-talent-actions.js', import.meta.url), 'utf8'), /^import .*force-executor\.js/m);
assert.doesNotMatch(readFileSync(new URL('../scripts/engine/force/force-executor.js', import.meta.url), 'utf8'), /static async promptIllusion|static async activateAversion/, 'the bodies no longer live in the executor');
console.log('force-talent-actions-extraction OK');
