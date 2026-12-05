import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, once() {} };
const { SuggestionEngineCoordinator: C } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/SuggestionEngineCoordinator.js');
const { BuildIntent } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/BuildIntent.js');
// F-MEN-011: the build-intent cache is bounded (LRU) instead of growing with every pending-selection change.
let computed = 0; const realAnalyze = BuildIntent.analyze; BuildIntent.analyze = async (actor, pending) => { computed += 1; return { n: computed, pending }; };
try {
  C._buildIntentCache.clear();
  const actor = { id: 'a1', name: 'A', system: {}, items: [] };
  const limit = C.BUILD_INTENT_CACHE_LIMIT; assert.ok(limit >= 8 && limit <= 256, 'a finite limit');
  for (let i = 0; i < limit + 20; i += 1) await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat ' + i] });
  assert.equal(C._buildIntentCache.size, limit, 'the cache stops at its limit');
  const before = computed; await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat ' + (limit + 19)] }); assert.equal(computed, before, 'the most recent entry is still cached');
  await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat 0'] }); assert.equal(computed, before + 1, 'the oldest entry was evicted and recomputed');
  // A hit refreshes recency: re-reading an old entry keeps it while newer ones are evicted.
  C._buildIntentCache.clear(); computed = 0;
  for (let i = 0; i < limit; i += 1) await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat ' + i] });
  await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat 0'] }); // refresh the oldest
  await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat new'] }); // evicts the least recently used (pick 1), not pick 0
  const c0 = computed; await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat 0'] }); assert.equal(computed, c0, 'the refreshed entry survived');
  await C.analyzeBuildIntent(actor, { selectedFeats: ['Feat 1'] }); assert.equal(computed, c0 + 1, 'the least recently used entry was the one evicted');
  C.clearBuildIntentCache('a1'); assert.equal(C._buildIntentCache.size, 0, 'per-actor clearing still works');
} finally { BuildIntent.analyze = realAnalyze; C._buildIntentCache.clear(); }
console.log('suggestion-build-intent-cache-bound OK');
