import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
// F-DAT-001 (level half): the prerequisite checker reads total level through the canonical level-split reader (class items) for committed actors; draft / mock actors
// that carry no class items keep the explicit system.level fallback. Characterization matrix: committed, committed-with-nonheroic, draft/mock, missing, stale mirror.
const { PrerequisiteChecker } = await import('../scripts/data/prerequisite-checker.js');
const { PRESTIGE_PREREQUISITES } = await import('../scripts/data/prestige-prerequisites.js');
const name = Object.keys(PRESTIGE_PREREQUISITES).find((k) => PRESTIGE_PREREQUISITES[k].minLevel);
assert.ok(name, 'a prestige class with a minimum level exists');
const cls = (level, nonheroic = false) => ({ type: 'class', name: 'X', system: { level, isNonheroic: nonheroic } });
const levelOf = (actor) => PrerequisiteChecker.checkPrestigeClassPrerequisites(actor, name).details.level.actual;
const mk = (items, level) => ({ id: 'a', name: 'A', type: 'character', items, system: { level, derived: {} } });

assert.equal(levelOf(mk([cls(3), cls(2)], 5)), 5, 'committed: class levels sum equals system.level');
assert.equal(levelOf(mk([cls(4), cls(2, true)], 6)), 6, 'nonheroic levels count toward total level');
assert.equal(levelOf(mk([], 4)), 4, 'draft/mock actor with no class items keeps the system.level fallback');
assert.equal(levelOf(mk([], undefined)), 1, 'missing level defaults to 1');
assert.equal(levelOf(mk([cls(3), cls(2)], 2)), 5, 'a stale system.level mirror never beats the class-item levels');
assert.equal(levelOf(mk([cls(6)], 9)), 6, 'a stale higher mirror cannot satisfy a level prerequisite');
console.log('prerequisite-level-reader OK');
