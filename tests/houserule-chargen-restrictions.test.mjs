import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
// Wave 20 R5 (chargen restore group): bannedSpecies, droidPointBuyPool and enableFollowerBackgrounds had getters/readers nothing reached.
// Each is fully defined by its own text; each now has a consumer in the canonical progression shells.
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
const values = { bannedSpecies: 'Wookiee, zabrak', droidPointBuyPool: 20, enableFollowerBackgrounds: true, enableBackgrounds: true };
let isGM = false;
const game = { user: { id: 'u', get isGM() { return isGM; } },
  settings: { get: (ns, k) => values[k], set() {}, settings: new Map(Object.keys(values).map(k => [`foundryvtt-swse.${k}`, {}])) } };
installFoundryShimGlobals({ game });
const { ChargenRules } = await import('/systems/foundryvtt-swse/scripts/engine/chargen/ChargenRules.js');

// bannedSpecies
assert.equal(ChargenRules.isSpeciesBanned({ name: 'Wookiee' }), true);
assert.equal(ChargenRules.isSpeciesBanned({ name: ' ZABRAK ' }), true, 'case-insensitive, trimmed');
assert.equal(ChargenRules.isSpeciesBanned({ name: 'Human' }), false);
isGM = true; assert.equal(ChargenRules.isSpeciesBanned({ name: 'Wookiee' }), false, 'GMs may always select any species'); isGM = false;
values.bannedSpecies = ''; assert.equal(ChargenRules.isSpeciesBanned({ name: 'Wookiee' }), false, 'empty list bans nothing'); values.bannedSpecies = 'wookiee';
const all = [{ name: 'Wookiee' }, { name: 'Human' }];
assert.deepEqual(ChargenRules.filterSelectableSpecies(all).map(x => x.name), ['Human'], 'banned species is not offered to a player');
isGM = true; assert.deepEqual(ChargenRules.filterSelectableSpecies(all).map(x => x.name), ['Wookiee', 'Human'], 'GM sees every species'); isGM = false;
// Application-surface files cannot load under Node (known limit); the consumers are pinned by source contract.
const src = (f) => readFileSync(new URL(`../scripts/apps/progression-framework/${f}`, import.meta.url), 'utf8');
assert.match(src('steps/species-step.js'), /ChargenRules\.filterSelectableSpecies\(this\._allSpecies\)/, 'species step list goes through the banned filter (follower species step inherits _applyFilters)');

// enableFollowerBackgrounds
assert.equal(ChargenRules.followerBackgroundsEnabled(), true);
values.enableFollowerBackgrounds = false; assert.equal(ChargenRules.followerBackgroundsEnabled(), false);
values.enableFollowerBackgrounds = true; values.enableBackgrounds = false; assert.equal(ChargenRules.followerBackgroundsEnabled(), false, 'follower backgrounds also need backgrounds on');
values.enableBackgrounds = true;
const shell = readFileSync(new URL('../scripts/apps/progression-framework/follower-shell.js', import.meta.url), 'utf8');
assert.match(shell, /ChargenRules\.followerBackgroundsEnabled\(\)/, 'follower shell drops the background step through the new gate');

// droidPointBuyPool
assert.match(src('adapters/default-subtypes.js'), /pointBuyPool: ChargenRules\.getDroidPointBuyPool\(\)/, 'droid chargen seeds the pool from the setting');
assert.equal(ChargenRules.getDroidPointBuyPool(), 20, 'default unchanged'); values.droidPointBuyPool = 28; assert.equal(ChargenRules.getDroidPointBuyPool(), 28);

const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
const st = new Map(HOUSERULE_MANIFEST.map(e => [e.key, e.status]));
assert.equal(st.get('bannedSpecies'), 'wired'); assert.equal(st.get('enableFollowerBackgrounds'), 'wired'); assert.equal(st.get('droidPointBuyPool'), 'partial');
console.log('houserule-chargen-restrictions OK');
