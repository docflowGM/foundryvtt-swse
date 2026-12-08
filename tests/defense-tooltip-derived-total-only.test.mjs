import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {} };
// F-UIS-005: the defense tooltip shows the canonical derived total; with no derived total it reports 'unavailable' rather than presenting a locally rebuilt figure.
const { DefenseTooltip } = await import('/systems/foundryvtt-swse/scripts/ui/defense-tooltip.js');
const mk = (defenses) => ({ type: 'character', system: { level: 4, attributes: { dex: { base: 14 }, con: { base: 12 }, wis: { base: 10 } }, derived: { defenses } }, items: [] });
const withTotal = DefenseTooltip.getDefenseBreakdown(mk({ reflex: { total: 19, abilityMod: 2, levelContribution: 4 } }), 'reflex');
assert.equal(withTotal.totalValue, 19, 'derived total is used verbatim');
const without = DefenseTooltip.getDefenseBreakdown(mk({}), 'reflex');
assert.equal(without.totalValue, null, 'no derived total: not rebuilt');
assert.match(DefenseTooltip.generateBreakdownText(without, 'reflex'), /Final Defense: unavailable/);
const structure = DefenseTooltip.getBreakdownStructure(mk({}), 'reflex');
assert.equal(structure.total, 'unavailable');
console.log('defense-tooltip-derived-total-only OK');
