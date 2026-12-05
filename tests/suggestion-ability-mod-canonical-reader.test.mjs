import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// F-MEN-005 (part): suggestion modules read ability modifiers through the canonical SchemaAdapters reader, so the same actor gives the same advisory
// numbers everywhere and derived modifiers are honoured.
const { extractAbilityModifiers } = await import('/systems/foundryvtt-swse/scripts/engine/suggestion/shared-suggestion-utilities.js');
const { SchemaAdapters } = await import('/systems/foundryvtt-swse/scripts/utils/schema-adapters.js');
const actor = { system: { attributes: { str: { base: 14, racial: 0, enhancement: 0, temp: 0 }, dex: { base: 10 } }, derived: { attributes: { dex: { mod: 5, total: 20 } } } } };
const mods = extractAbilityModifiers(actor);
for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) assert.equal(mods[k], SchemaAdapters.getAbilityMod(actor, k), `${k} equals the canonical reader`);
assert.equal(mods.dex, 5, 'the derived modifier wins over a recomputation from the score');
assert.deepEqual(extractAbilityModifiers(null), { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 });
const reason = readFileSync(new URL('../scripts/engine/suggestion/SuggestionReasonEngine.js', import.meta.url), 'utf8');
assert.doesNotMatch(reason, /Math\.floor\(\(getAbilityScore/, 'no local score -> modifier formula');
assert.doesNotMatch(reason, /function getAbilityScore\(/, 'no local score reader');
assert.match(reason, /SchemaAdapters\.getAbilityMod\(actor, key\)/);
console.log('suggestion-ability-mod-canonical-reader OK');
