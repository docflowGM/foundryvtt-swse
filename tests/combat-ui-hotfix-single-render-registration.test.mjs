import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.HTMLElement ??= class {}; globalThis.Element ??= class {}; globalThis.Node ??= class {};
const registrations = [];
globalThis.Hooks = { on: (name, fn) => registrations.push({ name, fn }), once: () => {}, callAll: () => {} };
globalThis.document = { addEventListener: () => {}, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, body: { appendChild() {} } };
// F-CMB-011: each combat-UI render repair is registered exactly once (on renderApplicationV2); the class-specific duplicates made them run twice per render.
const { registerCombatUiBehaviorHotfixes } = await import('../scripts/patches/combat-ui-behavior-hotfix.js');
registerCombatUiBehaviorHotfixes();
const byFn = new Map();
for (const r of registrations) byFn.set(r.fn.name, [...(byFn.get(r.fn.name) ?? []), r.name]);
assert.deepEqual(byFn.get('repairCombatTabWeaponDisplay'), ['renderApplicationV2']);
assert.deepEqual(byFn.get('scrubHiddenDefensesInRollDialog'), ['renderApplicationV2']);
// the guards exit cheaply for an app with no combat tab / no target grid
const bare = { actor: null }; const html = { querySelector: () => null, querySelectorAll: () => [] };
for (const r of registrations) { if (r.fn.name === 'repairCombatTabWeaponDisplay' || r.fn.name === 'scrubHiddenDefensesInRollDialog') r.fn(bare, html); }
console.log('combat-ui-hotfix-single-render-registration OK');
