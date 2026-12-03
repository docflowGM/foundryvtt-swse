import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { runMatrix } from './helpers/follower-talent-repeatability-matrix.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
// PKG-E1 (F-PRG-001): the runtime patch of TalentRegistry._normalizeEntry / TalentStep._isTalentAlreadyTakenElsewhere is folded into the classes (a named registry
// decorator + the step's own follower-talent branch). The golden fixture was recorded from the PATCHED behavior of the removed code (10 talent names x entries, and 150
// duplicate-check cases over owned/pending counts incl. the max-count warning); the folded code must reproduce it exactly.
const { TalentStep } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/steps/talent-step.js');
const { TalentRegistry } = await import('/systems/foundryvtt-swse/scripts/registries/talent-registry.js');
const { FOLLOWER_TALENT_CONFIG } = await import('/systems/foundryvtt-swse/scripts/engine/crew/follower-talent-config.js');
const hooks = await import('/systems/foundryvtt-swse/scripts/infrastructure/hooks/follower-hooks.js');
hooks.initializeFollowerHooks();
hooks.initializeFollowerHooks(); // registering twice must stay idempotent
const out = JSON.parse(JSON.stringify(await runMatrix({ TalentRegistry, TalentStep, FOLLOWER_TALENT_CONFIG })));
const golden = JSON.parse(fs.readFileSync(new URL('./fixtures/follower-talent-repeatability-golden.json', import.meta.url), 'utf8'));
assert.deepEqual(out.decorated, golden.decorated, 'registry decoration matches the patched behavior');
assert.deepEqual(out.duplicate, golden.duplicate, 'duplicate/max-count check matches the patched behavior');
assert.equal(TalentRegistry._entryDecorators.length, 1, 'decorator registered once');
assert.ok(out.duplicate.some((d) => d.warned), 'fixture exercises the max-count warning');
const patch = fs.readFileSync(new URL('../scripts/patches/progression-choice-language-hotfix.js', import.meta.url), 'utf8');
assert.ok(!/TalentStep|_normalizeEntry/.test(patch), 'the talent patch code is gone from the patch module');
console.log('follower-talent-repeatability-fold: ok');
