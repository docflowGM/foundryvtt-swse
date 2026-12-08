import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
registerFoundryPathLoader();
// F-MEN-008: the suggestion analyzers share ONE normalizeTextTokens (BuildThemes) instead of five identical private copies.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
for (const f of ['SuggestionEngine', 'PrestigeAffinityEngine', 'OpportunityCostAnalyzer', 'BuildCoherenceAnalyzer', 'SynergyEvaluator']) {
  const src = read(`scripts/engine/suggestion/${f}.js`);
  assert.doesNotMatch(src, /function normalizeTextTokens\s*\(/, `${f} must not keep its own copy`);
  assert.match(src, /import \{ normalizeTextTokens \} from "\/systems\/foundryvtt-swse\/scripts\/engine\/suggestion\/BuildThemes\.js"/, `${f} imports the shared helper`);
}
const { normalizeTextTokens: n } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/BuildThemes.js');
assert.deepEqual(n(null), []); assert.deepEqual(n(' a '), ['a']); assert.deepEqual(n(['x', { name: 'Y' }, new Set(['z'])]), ['x', 'Y', 'z']);
assert.deepEqual(n({ label: 'L', name: 'N' }), ['N'], 'name wins over label'); assert.deepEqual(n({ a: 1, b: ['c'] }), ['1', 'c']); assert.deepEqual(n(''), []);
console.log('suggestion-normalize-text-tokens-single-owner OK');
