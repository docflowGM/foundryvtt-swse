import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// Connection integrity (structural): Mentor barrel, Archetype affinity export and the reflective dialog import must LINK.
// No behavior is asserted for the modules themselves.
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
const SYS = '/systems/foundryvtt-swse/';

test('mentor barrel links and re-exports exactly the live intensity API (no phantom names)', async () => {
  const barrel = await import(`${SYS}scripts/engine/mentor/index.js`);
  const atoms = await import(`${SYS}scripts/engine/mentor/mentor-intensity-atoms.js`);
  for (const n of ['INTENSITY_ATOMS', 'INTENSITY_ATOM_LIST', 'INTENSITY_LEVELS', 'INTENSITY_SCALE', 'getIntensityLevel', 'getIntensityScale', 'isValidIntensityAtom']) assert.equal(barrel[n], atoms[n], n);
  for (const n of ['calculateIntensity', 'isValidAtom', 'filterValidFactors', 'INTENSITY_LEVEL_LIST']) assert.equal(n in barrel, false, `${n} never existed`);
  assert.equal(typeof barrel.formatReasoning, 'function');
});
test('the non-operational decision logger is not re-exported by the barrel and stays flagged', () => {
  const src = fs.readFileSync('scripts/engine/mentor/index.js', 'utf8');
  assert.doesNotMatch(src, /export\s*\{[^}]*\}\s*from\s*["'][^"']*mentor-decision-logger/);
  assert.match(fs.readFileSync('scripts/engine/mentor/mentor-decision-logger.js', 'utf8'), /NON-OPERATIONAL/);
});
test('ArchetypeAffinityEngine exports flattenArchetypes for ArchetypeSuggestionIntegration', async () => {
  const m = await import(`${SYS}scripts/engine/suggestion/ArchetypeAffinityEngine.js`);
  assert.equal(typeof m.flattenArchetypes, 'function');
  assert.deepEqual(m.flattenArchetypes({ classes: {} }), {});
});
test('ArchetypeSuggestionIntegration (the actual importer of flattenArchetypes) links', async () => {
  const m = await import(`${SYS}scripts/engine/suggestion/ArchetypeSuggestionIntegration.js`);
  assert.ok(Object.keys(m).length > 0, 'module namespace is populated, so all of its named imports resolved');
});
test('MentorReflectiveDialog links (default import of SWSEFormApplicationV2)', async () => {
  const m = await import(`${SYS}scripts/mentor/mentor-reflective-dialog.js`);
  assert.equal(typeof m.MentorReflectiveDialog, 'function');
});
