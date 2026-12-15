// F09 Wave 4: Warrior Heritage (Rebellion Era Campaign Guide p.36, prerequisite Gungan): "+2 morale bonus to Will Defense when you wield an Atlatl or a Cesta."
// Real DerivedCalculator / DefenseCalculator path with the canonical declaration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const rec = canon.find((i) => i.displayName === 'Warrior Heritage').production.legacySystemCapture;
const feat = { type: 'feat', name: 'Warrior Heritage', id: 'f-wh', system: { executionModel: rec.executionModel, subType: rec.subType, abilityMeta: rec.abilityMeta }, flags: {} };
let uid = 0;
const mk = (items = []) => ({ id: `wh-${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 4, isNonheroic: false } }, ...items],
  system: { level: 4, size: 'medium', hp: { max: 30, value: 30 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])), skills: {} } });
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
const will = async (a, context = {}) => (await DefenseCalculator.calculate(a, [], {}, context)).will.total;
const staticWill = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.defenses'].will.total;

const m = rec.abilityMeta.modifiers[0];
assert.equal(m.value, 2); assert.equal(m.type, 'morale'); assert.equal(m.target, 'defense.will');
assert.equal(rec.subType, 'STATE'); assert.equal(rec.executionModel, 'PASSIVE');
const ctx = (name) => ({ defenseType: 'will', weapon: { name } });
const base = await will(mk([]), ctx('Atlatl'));
assert.equal(await will(mk([feat])), base, 'no weapon context: no bonus (declared context required)');
assert.equal(await staticWill(mk([feat])), await staticWill(mk([])), 'static sheet never shows the contextual bonus');
assert.equal(await will(mk([feat]), ctx('Atlatl')) - base, 2, 'Atlatl wielded: +2 Will once');
assert.equal(await will(mk([feat]), ctx('Cesta')) - base, 2, 'Cesta wielded: +2 Will once');
assert.equal(await will(mk([feat]), ctx('Blaster Pistol')), base, 'other weapon: nothing');
assert.equal(await will(mk([]), ctx('Atlatl')), base, 'no feat: nothing');
console.log('feat-f09-warrior-heritage OK');
