// Wave 6A probe (test-only): Grand Army of the Republic Training (Clone Wars Campaign Guide p.31): if you wear armor that gives an equipment bonus to
// Fortitude Defense, also apply that bonus to Will Defense. Shipped pack record -> DefenseCalculator (willArmorBonus), gated on proficiency with the armor worn.
// Prerequisite wording (printed "proficient with armor worn" vs pack "Armor Proficiency (Light)") is a PROPOSED correction, not covered here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (n) => { const r = pack.find((d) => d.name === n); return { type: 'feat', name: r.name, id: `f-${n}`, system: r.system, flags: {} }; };
let uid = 0;
const mk = (armorType, feats, fort) => ({ id: `gar${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 4, isNonheroic: false } },
    { type: 'armor', name: 'Test Armor', id: 'a1', system: { equipped: true, armorType, armorCheckPenalty: -5, armor: { checkPenalty: -5 }, fortitudeBonus: fort } },
    ...feats.map(feat)],
  system: { level: 4, size: 'medium', hp: { max: 30, value: 30 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])) } });
const d = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.defenses'];
const GAR = 'Grand Army of the Republic Training', MED = 'Armor Proficiency (Medium)', LIGHT = 'Armor Proficiency (Light)';

const noFeat = await d(mk('medium', [], 2));
const proficientOnly = await d(mk('medium', [LIGHT, MED], 2));
const gar = await d(mk('medium', [LIGHT, MED, GAR], 2));
assert.equal(gar.fortitude.total, proficientOnly.fortitude.total, 'GAR does not change Fortitude');
assert.equal(gar.will.total - proficientOnly.will.total, 2, 'GAR adds the armor Fortitude equipment bonus (+2) to Will');
assert.equal(proficientOnly.will.total, noFeat.will.total, 'proficiency alone adds nothing to Will');
// No Fortitude equipment bonus on the armor: nothing to apply.
const none = await d(mk('medium', [LIGHT, MED, GAR], 0));
const noneBase = await d(mk('medium', [LIGHT, MED], 0));
assert.equal(none.will.total, noneBase.will.total, 'armor without a Fortitude equipment bonus gives no Will bonus');
// Not proficient with the armor worn: the benefit is gated (heavier armor than the feats cover).
const heavyGar = await d(mk('heavy', [LIGHT, MED, GAR], 2));
const heavyBase = await d(mk('heavy', [LIGHT, MED], 2));
assert.equal(heavyGar.will.total, heavyBase.will.total, 'not proficient with the heavy armor worn: no Will bonus');
console.log('wave6a GAR Training probe OK');
