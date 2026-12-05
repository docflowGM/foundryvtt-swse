import assert from 'node:assert/strict';
import { countLegacy, scanLegacyFlagRefs } from '../tools/architecture-census/flag-namespace.mjs';
import { readFileSync } from 'node:fs';
// D-4 / AD-014: foundryvtt-swse is the only SWSE flag namespace. The scanner recognises the retired `swse` scope in every accepted spelling...
assert.ok(countLegacy("actor.flags.swse.x; item?.flags?.swse?.y") >= 2);
assert.ok(countLegacy("update({ 'flags.swse.k': 1 })") >= 1);
assert.ok(countLegacy("actor.getFlag('swse', 'k'); actor.setFlag('swse', 'k', 1)") >= 2);
assert.ok(countLegacy("const d = { flags: { swse: { a: 1 } } };") >= 1);
assert.ok(countLegacy("const FLAG_SCOPE = 'swse';") >= 1);
// ...does not flag the canonical scope or unrelated 'swse' strings...
assert.equal(countLegacy("actor.flags['foundryvtt-swse'].x; 'flags.foundryvtt-swse.k'; getFlag('foundryvtt-swse', 'k'); classes: ['swse', 'dialog']"), 0);
// ...and the repository has none left (the ratchet limit is 0 and may not rise).
const found = scanLegacyFlagRefs(new URL('..', import.meta.url).pathname);
assert.deepEqual(found, {}, `legacy flag scope references remain: ${Object.keys(found).join(', ')}`);
// The Document.prototype bridge and the actor-base scope remap are gone.
assert.doesNotMatch(readFileSync('index.js', 'utf8'), /installSwseFlagScopeCompatibility/);
assert.doesNotMatch(readFileSync('scripts/actors/base/swse-actor-base.js', 'utf8'), /scope === 'swse'/);
console.log('flag-namespace-canonical OK');
