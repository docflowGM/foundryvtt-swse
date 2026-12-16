// F09 (defense family) evidence, 2026-12-14.
//  1. Grand Army of the Republic Training (Clone Wars CG p.31, prerequisite "Proficient with armor worn"): "If your worn armor grants an equipment bonus to
//     Fortitude Defense, also apply that armor's equipment bonus to Will Defense." Real DerivedCalculator/DefenseCalculator path, canonical declaration.
//  2. Implant Training (KOTOR CG p.33): owner ruling -- the -2 Will Defense penalty for an implanted character without Implant Training exists and is distinct
//     from the extra Condition Track step the feat negates. The penalty is read by DefenseCalculator from ImplantRules (read-only layers).
//  3. Meat Shield (Galaxy of Intrigue p.28), Erratic Target (Scavenger's Guide to Droids p.22), Increased Agility (KOTOR CG p.33): no runtime consumer reads their
//     declarations, so nothing can double-apply or contradict a table-resolved benefit (manual-resolution standard 4), and no engine path removes the Dexterity
//     bonus to Reflex for climbing. This is evidence for a PROPOSED manual designation; it designates nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');

const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const cf = (name) => { const r = canon.find((i) => i.displayName === name).production.legacySystemCapture; return { type: 'feat', name, id: `f-${name}`, system: { abilityMeta: r.abilityMeta }, flags: {} }; };
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const profFeat = (n) => { const r = pack.find((d) => d.name === n); return { type: 'feat', name: r.name, id: `f-${n}`, system: r.system, flags: {} }; };

let uid = 0;
const mk = (items = []) => ({ id: `f09-${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 4, isNonheroic: false } }, ...items],
  system: { level: 4, size: 'medium', hp: { max: 30, value: 30 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])), skills: {} } });
const armor = (fort = 2) => ({ type: 'armor', name: 'Test Armor', id: 'a1', system: { equipped: true, armorType: 'medium', fortitudeBonus: fort } });
const defs = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.defenses'];

// 1. Grand Army of the Republic Training
{
  const base = await defs(mk([armor(), profFeat('Armor Proficiency (Medium)')]));
  const withFeat = await defs(mk([armor(), profFeat('Armor Proficiency (Medium)'), cf('Grand Army of the Republic Training')]));
  assert.equal(withFeat.will.total - base.will.total, 2, 'the armor Fortitude equipment bonus (+2) is also applied to Will, once');
  assert.equal(withFeat.fortitude.total, base.fortitude.total, 'Fortitude keeps its single armor bonus');
  assert.equal(withFeat.reflex.total, base.reflex.total);
  const noArmorBonus = await defs(mk([armor(0), profFeat('Armor Proficiency (Medium)'), cf('Grand Army of the Republic Training')]));
  const noArmorBase = await defs(mk([armor(0), profFeat('Armor Proficiency (Medium)')]));
  assert.equal(noArmorBonus.will.total, noArmorBase.will.total, 'armor without a Fortitude equipment bonus: nothing to copy');
  const nonProficient = await defs(mk([armor(), cf('Grand Army of the Republic Training')]));
  const nonProficientBase = await defs(mk([armor()]));
  assert.equal(nonProficient.will.total, nonProficientBase.will.total, 'not proficient with the worn armor: no Will bonus (prerequisite "Proficient with armor worn")');
  assert.equal((await defs(mk([profFeat('Armor Proficiency (Medium)'), cf('Grand Army of the Republic Training')]))).will.total, (await defs(mk([profFeat('Armor Proficiency (Medium)')]))).will.total, 'no armor worn: nothing');
}

// 2. Implant Training: the implant Will penalty without the feat (owner ruling), applied once by the defense authority.
{
  const implant = { type: 'equipment', name: 'Implant', id: 'imp1', system: { tags: ['implant'], equipped: true, active: true } };
  const clean = await defs(mk([]));
  const implanted = await defs(mk([implant]));
  assert.equal(implanted.will.total - clean.will.total, -2, 'implanted, no Implant Training: -2 Will Defense');
  assert.equal(implanted.fortitude.total, clean.fortitude.total); assert.equal(implanted.reflex.total, clean.reflex.total);
  assert.equal((await defs(mk([cf('Implant Training')]))).will.total, clean.will.total, 'the feat alone changes nothing');
  // The extra Condition Track step is the separate effect Implant Training negates (tests/implant-training-condition-track.test.mjs).
}

// 3. No consumer reads the declarations of the manual candidates (outside the normalization hooks that write them).
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
  const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
  const readers = (needle) => SRC.filter(([f, t]) => t.includes(needle) && !/normalization-hooks/.test(f)).map(([f]) => f);
  for (const needle of ['GAIN_COVER_FROM_ATTACKER_WHEN_USING_SOFT_COVER', 'ADVISORY_COVER_RIDER', 'meatShieldCoverFromSoftCoverAttacker', 'RETAIN_DEX_TO_REFLEX_WHILE_CLIMBING', 'MOVEMENT_MODE_BONUS', 'JUMP_DISTANCE_BONUS']) assert.deepEqual(readers(needle), [], `no runtime reads ${needle}`);
  // Erratic Target: the only reader lists the rider for the combat action card; it carries no defense arithmetic and creates no effect
  const droid = fs.readFileSync('scripts/engine/feats/droid-combat-runtime-patches.js', 'utf8');
  assert.deepEqual(readers('MOBILITY_DODGE_TRADEOFF'), ['scripts/engine/feats/droid-combat-runtime-patches.js']);
  assert.doesNotMatch(droid, /ActorEngine|createActiveEffects|defense\.reflex|ModifierEngine/, 'Erratic Target rider listing applies no number');
  const defense = fs.readFileSync('scripts/actors/derived/defense-calculator.js', 'utf8');
  assert.doesNotMatch(defense, /climb/i, 'no defense path removes the Dexterity bonus to Reflex for climbing, so Increased Agility\'s retention clause has nothing to override');
  // honest declarations: Meat Shield is advisory, and Erratic Target carries no enabled numeric modifier
  const rules = (name) => canon.find((i) => i.displayName === name).production.legacySystemCapture.abilityMeta;
  assert.equal(rules('Erratic Target').modifiers.every((m) => m.enabled === false), true, 'Erratic Target: no enabled numeric modifier');
  assert.equal(rules('Increased Agility').modifiers.every((m) => m.enabled === false), true, 'Increased Agility: no enabled numeric modifier');
  assert.equal(rules('Meat Shield').modifiers.every((m) => m.enabled === false), true, 'Meat Shield: no enabled numeric modifier');
}
console.log('feat-f09-defense-evidence OK');
