import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// F-ABL-005: DerivedOverrideEngine reads the ability modifier through the canonical reader (derived first, then summed components).
const { DerivedOverrideEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/derived-override-engine.js');
const a = (wis, derived) => ({ system: { attributes: { wis: { base: 10, racial: 0, enhancement: 0, temp: 0, ...wis } }, ...(derived ? { derived } : {}) } });
assert.equal(DerivedOverrideEngine._getAbilityMod(a({ base: 12, racial: 2, temp: 2 }), 'wis'), 3, 'components summed: 16 -> +3');
assert.equal(DerivedOverrideEngine._getAbilityMod(a({}, { attributes: { wis: { mod: 4, total: 18 } } }), 'wis'), 4, 'derived wins');
assert.equal(DerivedOverrideEngine._getAbilityMod(a({}), 7), 0, 'non-string key: 0');
assert.equal(DerivedOverrideEngine._getAbilityMod({}, 'wis'), 0, 'no data: 0');
console.log('derived-override-ability-mod-canonical-reader OK');
