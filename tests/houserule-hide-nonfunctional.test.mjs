import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// Owner decision 2026-12-30: hide house-rule settings with no reachable reader (manifest 'unwired'); keep registration and saved values.
const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
const { hideNonfunctionalHouseruleSettings } = await import('../scripts/houserules/houserule-settings.js');
const { GMHouseRulesSurfaceService: S } = await import('../scripts/ui/shell/gm/GMHouseRulesSurfaceService.js');
const unwired = HOUSERULE_MANIFEST.filter(e => e.status === 'unwired').map(e => e.key);
const live = HOUSERULE_MANIFEST.filter(e => e.status === 'wired').map(e => e.key);
assert.ok(unwired.length >= 75);

// Foundry settings sheet: only the config flag is cleared; the registration (and its saved value) stays.
const map = new Map([...unwired, ...live, 'flankingEnabled'].map(k => [`foundryvtt-swse.${k}`, { key: k, config: true, default: 1 }]));
const hidden = hideNonfunctionalHouseruleSettings({ settings: map });
assert.deepEqual([...hidden].sort(), [...unwired].sort());
for (const k of unwired) { const r = map.get(`foundryvtt-swse.${k}`); assert.equal(r.config, false); assert.equal(r.default, 1); }
for (const k of [...live, 'flankingEnabled']) assert.equal(map.get(`foundryvtt-swse.${k}`).config, true, `${k} stays visible`);
assert.deepEqual(hideNonfunctionalHouseruleSettings({ settings: map }), [], 'idempotent');
assert.deepEqual(hideNonfunctionalHouseruleSettings(null), []);

// GM House Rules surface: no unwired control is offered; working ones stay.
const shown = new Set(S.getCategoryIds().flatMap(c => S.getRulesForCategory(c).map(r => r.key)));
for (const k of unwired) assert.ok(!shown.has(k), `${k} must not be offered`);
assert.ok(live.some(k => shown.has(k)), 'working settings remain on the surface');
for (const k of ['recoveryEnabled', 'recoveryRequiresFullRest', 'statusEffectsEnabled']) {
  const e = HOUSERULE_MANIFEST.find(x => x.key === k);
  assert.equal(e.status, 'partial'); assert.match(e.description, /^Partly working/);
}
console.log('houserule-hide-nonfunctional OK');

// FLANK-3 (2026-12-30): the two undefined flanking variants are no longer selectable; the published +2 bonus choice remains; no runtime code changed.
import { readFileSync } from 'node:fs';
const flank = HOUSERULE_MANIFEST.find(e => e.key === 'flankingBonus');
assert.deepEqual(Object.keys(flank.choices), ['plusTwo', 'plusThree']);
assert.equal(flank.default, 'plusTwo');
const reg = readFileSync(new URL('../scripts/houserules/houserule-settings.js', import.meta.url), 'utf8');
const regBlock = reg.slice(reg.indexOf("register('flankingBonus'"), reg.indexOf("register('flankingRequiresConsciousness'"));
assert.ok(!/halfDamageReduction:|acBonus:/.test(regBlock), 'registration no longer offers the retired choices');
assert.ok(!/<option value="(halfDamageReduction|acBonus)"/.test(readFileSync(new URL('../templates/apps/houserules/combat.hbs', import.meta.url), 'utf8')));
console.log('flanking choices retired OK');
