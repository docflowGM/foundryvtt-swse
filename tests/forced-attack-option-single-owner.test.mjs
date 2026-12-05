import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
// F-PAT-006: applyForcedAttackOption has ONE implementation (the combat-feature handler); the combat UI hotfix imports it instead of carrying a clone.
const { applyForcedAttackOption } = await import('../scripts/engine/combat/features/combat-feature-handlers.js');
const out = applyForcedAttackOption(
  { combatOptions: { rapidShot: false, keep: 'yes' }, attackOptions: {}, rollNote: 'base' },
  { combatOptions: { rapidShot: true, keep: 'no' }, attackOptions: { mode: 'x' }, attackMode: 'full', actionId: 'a1', label: 'Rapid', note: 'forced' });
assert.equal(out.combatOptions.rapidShot, true, 'a meaningless (false) option is overridden by the forced one');
assert.equal(out.combatOptions.keep, 'yes', 'a meaningful existing option is kept');
assert.equal(out.attackOptions.mode, 'x');
assert.equal(out.attackMode, 'full'); assert.equal(out.actionId, 'a1'); assert.equal(out.actionName, 'Rapid'); assert.equal(out.rollNote, 'base | forced');
const hotfix = readFileSync(new URL('../scripts/patches/combat-ui-behavior-hotfix.js', import.meta.url), 'utf8');
assert.doesNotMatch(hotfix, /function applyForcedAttackOption|function hasMeaningfulOptionValue/, 'no local clone remains in the hotfix');
assert.match(hotfix, /import \{ applyForcedAttackOption \} from .*combat-feature-handlers\.js/);
console.log('forced-attack-option-single-owner OK');
