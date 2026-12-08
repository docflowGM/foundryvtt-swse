import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
// F-DAT-001: the prerequisite evaluator reads BAB through the canonical reader (derived first). It used to take the MAX over twelve candidate paths, so a
// stale higher mirror (e.g. system.bab) beat the derived value and a prerequisite could pass on a number nothing derived.
const { PrerequisiteChecker } = await import('../scripts/data/prerequisite-checker.js');
const need6 = { type: 'bab', value: 6 };
const stale = { id: 'A', name: 'Stale', type: 'character', items: [], system: { bab: 9, derived: { bab: 4 }, level: 4 } };
assert.equal(PrerequisiteChecker._checkBABLegacy(need6, stale, {}).met, false, 'derived BAB 4 decides, not the stale mirror 9');
const ok = { id: 'B', name: 'Ok', type: 'character', items: [], system: { bab: 2, derived: { bab: 7 }, level: 7 } };
assert.equal(PrerequisiteChecker._checkBABLegacy(need6, ok, {}).met, true, 'derived BAB 7 satisfies it even if a legacy mirror lags');
const legacyOnly = { id: 'C', name: 'Legacy', type: 'character', items: [], system: { bab: 8, level: 8 } };
assert.equal(PrerequisiteChecker._checkBABLegacy(need6, legacyOnly, {}).met, true, 'with no derived data the legacy mirror is still honoured');
console.log('prerequisite-bab-canonical-reader OK');
