// FC-121 (WP-15): Bio-Stabilizer poison immunity only while installed and active; carrying the item grants nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = globalThis.ui ?? { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
const { PoisonEngine } = await import('../scripts/engine/poison/poison-engine.js');

// real production record (never a hand-built stand-in)
const rec = fs.readFileSync(new URL('../packs/equipment.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((r) => r.name === 'Bio-Stabilizer Implant')
  ?? fs.readdirSync(new URL('../packs/', import.meta.url)).filter((f) => f.endsWith('.db')).flatMap((f) => fs.readFileSync(new URL(`../packs/${f}`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))).find((r) => r.name === 'Bio-Stabilizer Implant');
assert.ok(rec, 'Bio-Stabilizer Implant exists in the packs');
const withState = (state) => ({ ...JSON.parse(JSON.stringify(rec)), id: 'bio1', system: { ...JSON.parse(JSON.stringify(rec.system)), ...state } });
const actor = (items) => ({ type: 'character', items, system: {}, flags: {} });

assert.equal(PoisonEngine._hasPoisonImmunity(actor([withState({})])), false, 'carried / not installed: no immunity (description text must not grant it)');
assert.equal(PoisonEngine._hasPoisonImmunity(actor([withState({ installed: false })])), false);
assert.equal(PoisonEngine._hasPoisonImmunity(actor([withState({ installed: true, active: true })])), true, 'installed and active: immune via ImplantEffectRules');
// other sources are untouched
assert.equal(PoisonEngine._hasPoisonImmunity({ ...actor([]), system: { immunities: { poison: true } } }), true);
assert.equal(PoisonEngine._hasPoisonImmunity(actor([{ type: 'ability', name: 'Poison Immunity', system: {} }])), true, 'non-implant ability still grants it');
console.log('ok - FC-121');
