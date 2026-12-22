// F14 (equipment family) armor-specialist talents, verified through the real V2 path (DerivedCalculator -> DefenseCalculator / ModifierEngine)
// with the shipped pack records. Printed rules (Saga Edition Core Rulebook, Armor Specialist tree; Imperial Knight Armor Mastery):
//   Armored Defense: Reflex level term = higher of heroic level or armor bonus (proficient armor).
//   Improved Armored Defense: higher of heroic level + half armor bonus (rounded down), or armor bonus (proficient armor).
//   Armor Mastery (Soldier): armor maximum Dex bonus +1 (proficient armor).
//   Second Skin: armor bonus to Reflex +1 and equipment bonus to Fortitude +1 (proficient armor).
//   Juggernaut: armor does not reduce Speed (proficient armor).
//   Armored Spacer: armored spacesuits usable as if Armor Proficiency (heavy).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');

const db = (p) => fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feats = db('packs/feats.db'); const talents = db('packs/talents.db');
const feat = (n) => { const r = feats.find((d) => d.name === n); return { type: 'feat', name: r.name, id: `f-${n}`, system: r.system, flags: {} }; };
const talent = (n, pred = () => true) => { const r = talents.find((d) => d.name === n && pred(d)); assert.ok(r, `pack talent ${n}`); return { type: 'talent', name: r.name, id: `t-${n}`, system: r.system, flags: {} }; };
const soldierArmorMastery = (d) => /maximum Dexterity/i.test(d.system.benefit ?? '');

let uid = 0;
const mk = ({ armorType = 'medium', armor = {}, items = [], dex = 18 } = {}) => ({ id: `f14${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 8, isNonheroic: false } },
    { type: 'armor', name: 'Test Armor', id: 'a1', system: { equipped: true, armorType, reflexBonus: 6, fortitudeBonus: 2, maxDexBonus: 2, armorCheckPenalty: 0, ...armor } }, ...items],
  system: { level: 8, size: 'medium', hp: { max: 60, value: 60 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: k === 'dex' ? dex : 10 }])) } });
const defs = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.defenses'];
const ref = async (a) => (await defs(a)).reflex.total;
const fort = async (a) => (await defs(a)).fortitude.total;

const proficient = [feat('Armor Proficiency (Medium)')];
const base = await ref(mk({ items: proficient }));
const baseFort = await fort(mk({ items: proficient }));

// Armored Defense: higher of heroic level (8) or armor bonus (6) -> level term 8 vs armor-only 6: +2.
const ad = await ref(mk({ items: [...proficient, talent('Armored Defense')] }));
assert.equal(ad - base, 2, 'Armored Defense: level 8 replaces armor bonus 6');
// Improved Armored Defense: max(8 + floor(6/2)=11, 6) = 11 -> +5 over armor-only.
const iad = await ref(mk({ items: [...proficient, talent('Armored Defense'), talent('Improved Armored Defense')] }));
assert.equal(iad - base, 5, 'Improved Armored Defense: level + half armor bonus');
// Not proficient: neither applies (armor bonus alone, once).
const nonprof = await ref(mk({ items: [talent('Armored Defense'), talent('Improved Armored Defense')] }));
assert.equal(nonprof, await ref(mk()), 'non-proficient wearer gains nothing from Armored Defense / Improved Armored Defense');
// Second Skin: armor Reflex +1 (feeds Improved Armored Defense half-bonus floor(7/2)=3 -> 8+3=11 same; with only Second Skin and no Armored Defense, +1 flat).
const ss = await ref(mk({ items: [...proficient, talent('Armored Defense'), talent('Second Skin')] }));
assert.equal(ss - ad, 0, 'Second Skin with Armored Defense: level term is max(8, 7)=8, no extra Reflex (armor bonus is replaced by the level term)');
const ssOnly = await ref(mk({ items: [...proficient, talent('Second Skin')] }));
assert.equal(ssOnly - base, 1, 'Second Skin alone: armor bonus +1 to Reflex');
assert.equal(await fort(mk({ items: [...proficient, talent('Second Skin')] })) - baseFort, 1, 'Second Skin: Fortitude equipment bonus +1');
assert.equal(await fort(mk({ items: [talent('Second Skin')] })) - await fort(mk()), 0, 'Second Skin: nothing when not proficient');
// Armor Mastery (Soldier): max Dex +1 (Dex 18 = +4, armor cap 2 -> 3).
const am = await ref(mk({ items: [...proficient, talent('Armor Mastery', soldierArmorMastery)] }));
assert.equal(am - base, 1, 'Armor Mastery (Soldier): max Dex bonus +1');
assert.equal(await ref(mk({ items: [talent('Armor Mastery', soldierArmorMastery)] })) - await ref(mk()), 0, 'Armor Mastery: nothing when not proficient');
// Armor Mastery (Imperial Knight) is a different printed rule: Reflex level term, counts as Armored + Improved Armored Defense.
const ik = await ref(mk({ items: [...proficient, talent('Armor Mastery', (d) => !soldierArmorMastery(d))] }));
assert.equal(ik - base, 5, 'Armor Mastery (Imperial Knight): level + half armor bonus, no max-Dex change');

// Juggernaut: the armor movement restriction is removed for a proficient wearer only. SPD-RD-001 (owner ruling 2026-12-22): medium armor
// is three-quarters speed (6 -> 4), resolved once by the movement resolver and read from the derived speed (no speed.base modifier).
const spd = async (a) => { const s = (await DerivedCalculator.computeAll(a))['system.derived.speed']; return s.total - s.base; };
assert.equal(await spd(mk({ items: proficient })), -2, 'medium armor: 6 -> 4 for a proficient wearer without Juggernaut');
assert.equal(await spd(mk({ items: [...proficient, talent('Juggernaut')] })), 0, 'Juggernaut removes the armor restriction for a proficient wearer');
assert.equal(await spd(mk({ items: [talent('Juggernaut')] })), -2, 'Juggernaut does nothing for a non-proficient wearer');
// Running: heavy armor limits running to 3x reduced speed and Juggernaut removes it (tests/spd-rd-001-movement-encumbrance.test.mjs).

// Armored Spacer: DefenseCalculator treats an armored space suit as proficient (armor Fortitude equipment bonus, Second Skin / Armored Defense gating).
const mkSuit = (items) => { const a = mk({ armorType: 'heavy', armor: { armorCheckPenalty: -5, armor: { checkPenalty: -5 } }, items }); a.items[1].name = 'Armored Space Suit'; return a; };
assert.equal(await fort(mkSuit([talent('Armored Spacer')])) - await fort(mkSuit([])), 2, 'Armored Spacer: suit Fortitude equipment bonus counts for the talent holder (DefenseCalculator)');
assert.equal(await ref(mkSuit([talent('Armored Spacer'), talent('Armored Defense')])) - await ref(mkSuit([talent('Armored Defense')])) > 0, true, 'Armored Spacer + Armored Defense: suit counts as proficient armor for the Reflex level term');
// GAP (BLOCKED_ENGINE_CONTRACT, evidence; flips when an engine owner fixes it): the Armor Check Penalty path (armor-usage-resolver ->
// actorHasArmorProficiencyForArmor) does not know Armored Spacer, so the talent does not remove the suit's ACP on attacks and skills
// although the printed rule is "as if you had Armor Proficiency (heavy)".
const { resolveArmorUsageEffects } = await import('/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js');
assert.equal(resolveArmorUsageEffects(mkSuit([])).attackCheckPenalty, -5);
assert.equal(resolveArmorUsageEffects(mkSuit([talent('Armored Spacer')])).attackCheckPenalty, -5, 'GAP: Armored Spacer does not remove the suit ACP (armor-data-resolver has no suit awareness)');
assert.equal(resolveArmorUsageEffects(mkSuit([feat('Armor Proficiency (Heavy)')])).attackCheckPenalty, 0, 'control: the real feat removes it');
const adr = fs.readFileSync('scripts/items/armor-data-resolver.js', 'utf8');
assert.ok(!/Armored Spacer/.test(adr), 'armor-data-resolver (read-only) has no Armored Spacer reference');
console.log('talent-f14-armor-talents OK');
