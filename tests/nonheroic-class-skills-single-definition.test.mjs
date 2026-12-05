import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.game = { ready: false, packs: new Map(), settings: { get: () => undefined, settings: new Map() } };
// F-CLS-001: the class-data-loader's Nonheroic fallback and the canonical Nonheroic model share ONE class-skill list (content pending SWSE-NPC-RD-002, unchanged).
const { createNonheroicClassModel, getNonheroicClassSkills } = await import('../scripts/engine/progression/utils/nonheroic-class-model.js');
const loader = await import('../scripts/engine/progression/utils/class-data-loader.js');
const canonical = createNonheroicClassModel().classSkills;
assert.deepEqual(getNonheroicClassSkills(), canonical, 'the shared getter returns the canonical list');
assert.ok(canonical.length > 0, 'the canonical list is not empty');
getNonheroicClassSkills().push('x');
assert.deepEqual(getNonheroicClassSkills(), canonical, 'callers get a copy, not the frozen source');
// the loader's own literal now carries that list (fallback built when the pack index is unavailable)
const src = (await import('node:fs')).readFileSync(new URL('../scripts/engine/progression/utils/class-data-loader.js', import.meta.url), 'utf8');
assert.doesNotMatch(src, /classSkills: \[\],/, 'no empty Nonheroic classSkills literal remains in the loader');
assert.equal((src.match(/classSkills: getNonheroicClassSkills\(\)/g) || []).length, 2);
console.log('nonheroic-class-skills-single-definition OK', loader ? '' : '');
