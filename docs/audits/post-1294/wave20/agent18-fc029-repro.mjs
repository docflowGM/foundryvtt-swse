// Offline repro for FC-029 (executed from repo root: node docs/audits/post-1294/wave20/agent18-fc029-repro.mjs).
// Static/offline evidence only. Shows resolveForceLightning reports success when the target write is refused.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../../../../tests/helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../../../../tests/helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
const errors = [];
globalThis.ui = { notifications: { warn() {}, info() {}, error: (m) => errors.push(m) } };
globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = 21; return this; } };
const { resolveForceLightning } = await import('../../../../scripts/engine/force/phase6-force-direct-damage.js');
const refusedTarget = {
  id: 'npc', name: 'NPC', system: { hp: { value: 30 } }, effects: [],
  applyDamage: async () => { throw new Error('User lacks permission to update Actor'); }
};
const out = await resolveForceLightning({ caster: { id: 'pc', getRollData: () => ({}) }, power: { name: 'Force Lightning' }, checkTotal: 25, target: refusedTarget });
console.log(JSON.stringify({ success: out.success, application: out.application, uiErrors: errors }));
assert.equal(out.success, true, 'defect: reports success');
assert.equal(out.application, null, 'defect: no damage landed');
console.log('FC-029 repro confirmed: success:true with application:null (damage refused).');
