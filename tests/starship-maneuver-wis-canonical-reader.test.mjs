import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-VEH-010: the Starship Tactics Wisdom modifier comes from the canonical ability reader, so species/enhancement/temporary bonuses count even
// when no derived block exists yet (previously floor((wis.base - 10) / 2), which ignored them).
const { StarshipManeuverManager } = await import('/systems/foundryvtt-swse/scripts/utils/starship-maneuver-manager.js');
const withWis = (wis, derived) => ({ items: [], system: { attributes: { wis: { base: 10, racial: 0, enhancement: 0, temp: 0, ...wis } }, ...(derived ? { derived } : {}) } });
assert.equal(StarshipManeuverManager.getManeuverAbilityModifier(withWis({ base: 12, racial: 2, enhancement: 2 })), 3, 'components are summed: 16 -> +3 (raw base 12 would give +1)');
assert.equal(StarshipManeuverManager.getManeuverAbilityModifier(withWis({ base: 10, temp: 4 })), 2, 'temporary bonus counts');
assert.equal(StarshipManeuverManager.getManeuverAbilityModifier(withWis({ base: 10 }, { attributes: { wis: { mod: 5, total: 20 } } })), 5, 'derived modifier wins');
assert.equal(StarshipManeuverManager.getManeuverAbilityModifier({ items: [], system: {} }), 0, 'no data: +0, never NaN');
console.log('starship-maneuver-wis-canonical-reader OK');
