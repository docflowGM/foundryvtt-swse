import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// F-HRL-003: house-rule defaults are declared in three places (registration in houserule-settings.js, SETTINGS_DEFAULTS, and the manifest). Until they are
// generated from one source, this guard fails if any key's default differs between them.
const registered = new Map();
globalThis.game = { settings: { settings: new Map(), register: (ns, k, d) => { registered.set(k, d); globalThis.game.settings.settings.set(`${ns}.${k}`, d); } } };
const { registerHouseruleSettings } = await import('../scripts/houserules/houserule-settings.js');
registerHouseruleSettings();
const { SETTINGS_DEFAULTS } = await import('../scripts/utils/settings-defaults.js');
const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
const manifest = new Map(HOUSERULE_MANIFEST.map(e => [e.key, e]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const diffs = [];
let compared = 0;
for (const [key, def] of registered) {
  if (key in SETTINGS_DEFAULTS) { compared += 1; if (!same(SETTINGS_DEFAULTS[key], def.default)) diffs.push(`${key}: SETTINGS_DEFAULTS ${JSON.stringify(SETTINGS_DEFAULTS[key])} vs registered ${JSON.stringify(def.default)}`); }
  const m = manifest.get(key);
  if (m && 'default' in m) { compared += 1; if (!same(m.default, def.default)) diffs.push(`${key}: manifest ${JSON.stringify(m.default)} vs registered ${JSON.stringify(def.default)}`); }
}
for (const [key, m] of manifest) {
  if (key in SETTINGS_DEFAULTS && 'default' in m) { compared += 1; if (!same(SETTINGS_DEFAULTS[key], m.default)) diffs.push(`${key}: SETTINGS_DEFAULTS ${JSON.stringify(SETTINGS_DEFAULTS[key])} vs manifest ${JSON.stringify(m.default)}`); }
}
assert.ok(compared > 100, `the guard compared ${compared} default pairs (expected a large overlap)`);
assert.deepEqual(diffs, []);
console.log(`houserule-defaults-parity OK (${compared} comparisons)`);
