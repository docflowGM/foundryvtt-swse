import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// F-MEN-003 / owner ruling D-4 (AD-014): the legacy 'swse' flag scope and its actor-base bridge are retired.
// SuggestionStateService addresses actor flags with the canonical 'foundryvtt-swse' scope directly, and no layer rewrites scopes.
const base = readFileSync('scripts/actors/base/swse-actor-base.js', 'utf8');
assert.doesNotMatch(base, /scope === 'swse'/, 'the actor base class no longer remaps the legacy scope');
assert.doesNotMatch(base, /\bgetFlag\(scope, key\)|\bsetFlag\(scope, key, value\)|\bunsetFlag\(scope, key\)/, 'no flag-method overrides remain on the actor base');
const flags = readFileSync('scripts/utils/flags/swse-flags.js', 'utf8');
assert.doesNotMatch(flags, /installSwseFlagScopeCompatibility|originalGetFlag|swseCompatibleGetFlag/, 'no Document.prototype scope bridge is installed');
const svc = readFileSync('scripts/engine/suggestion/SuggestionStateService.js', 'utf8');
assert.match(svc, /const NS = 'foundryvtt-swse';/);
assert.doesNotMatch(svc, /\.(setFlag|unsetFlag)\(/, 'the service never writes flags directly; it uses ActorEngine.updateActorFlags');
assert.match(svc, /ActorEngine\.updateActorFlags\(actor, NS,/);
console.log('suggestion state flag scope: ok');
