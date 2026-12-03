import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');

// PKG-E2: _getFeatModifiers = base feat modifiers + ordered, id-idempotent contributors (replaces the defense-feat monkey-patch).
const actor = { items: [] };
assert.deepEqual(ModifierEngine._getFeatModifiers(actor), ModifierEngine._getBaseFeatModifiers(actor));
const saved = ModifierEngine._featModifierContributors;
ModifierEngine._featModifierContributors = [];
assert.equal(ModifierEngine.registerFeatModifierContributor('a', () => [{ id: 'a' }]), true);
assert.equal(ModifierEngine.registerFeatModifierContributor('b', () => null), true);
assert.equal(ModifierEngine.registerFeatModifierContributor('c', () => [{ id: 'c' }]), true);
assert.equal(ModifierEngine.registerFeatModifierContributor('a', () => [{ id: 'dup' }]), false);
assert.equal(ModifierEngine.registerFeatModifierContributor('', () => []), false);
assert.deepEqual(ModifierEngine._getFeatModifiers(actor).map(m => m.id), ['a', 'c'], 'base first, then contributors in registration order; null tolerated');
ModifierEngine._featModifierContributors = saved;

const src = fs.readFileSync(new URL('../scripts/engine/feats/defense-feat-runtime-patches.js', import.meta.url), 'utf8');
assert.ok(!/ModifierEngine\._getFeatModifiers\s*=/.test(src), 'no monkey-patch');
assert.ok(/registerFeatModifierContributor\('defense-feats'/.test(src));
console.log('modifier-engine-feat-contributors: ok');
