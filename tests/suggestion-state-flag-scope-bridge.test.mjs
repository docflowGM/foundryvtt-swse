import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// F-MEN-003: SuggestionStateService addresses actor flags with the legacy 'swse' scope. The actor base class bridges that scope to the
// canonical 'foundryvtt-swse' namespace on every flag operation, so state is stored canonically; this guards that bridge.
const base = readFileSync('scripts/actors/base/swse-actor-base.js', 'utf8');
assert.match(base, /getFlag\(scope, key\) \{\s*if \(scope === 'swse'\) \{\s*const val = super\.getFlag\('foundryvtt-swse', key\);\s*if \(val !== undefined\) \{return val;\}\s*return this\.flags\?\.swse\?\.\[key\];/, 'reads: canonical first, legacy fallback');
assert.match(base, /async setFlag\(scope, key, value\) \{\s*if \(scope === 'swse'\) \{scope = 'foundryvtt-swse';\}/, 'writes land in the canonical namespace');
assert.match(base, /async unsetFlag\(scope, key\) \{\s*if \(scope === 'swse'\) \{scope = 'foundryvtt-swse';\}/, 'unset targets the canonical namespace');
const svc = readFileSync('scripts/engine/suggestion/SuggestionStateService.js', 'utf8');
assert.match(svc, /const NS = 'swse';/); assert.doesNotMatch(svc, /\.(setFlag|unsetFlag)\(/, 'the service never writes flags directly; ActorEngine.updateActorFlags -> actor.setFlag (bridged)');
assert.match(svc, /ActorEngine\.updateActorFlags\(actor, NS,/);
console.log('suggestion state flag scope bridge: ok');
