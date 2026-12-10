// Armor Proficiency (Light / Medium / Heavy) (Core Rulebook): wearing that category of armor, you take no Armor Check Penalty on attack rolls or Skill
// Checks and you gain the armor's special Equipment bonuses. Verified through the real V2 path with the shipped pack records:
// feat (by name) -> collectActorArmorProficiencies -> resolveArmorUsageEffects -> DerivedCalculator skill total.
// Without the feat the armor's own listed penalty applies exactly once (tests/derived-armor-check-penalty-single-application.test.mjs).
// Scope: this proves the ACP half. The "special equipment bonuses" half is not proven here (recorded in the review file).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (n) => { const r = pack.find((d) => d.name === n); return { type: 'feat', name: r.name, id: `f-${n}`, system: r.system, flags: {} }; };

let uid = 0;
const mk = (armorType, feats = []) => ({ id: `ap${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 4, isNonheroic: false } },
    { type: 'armor', name: 'Test Armor', id: 'a1', system: { equipped: true, armorType, armorCheckPenalty: -5, armor: { checkPenalty: -5 } } },
    ...feats.map(feat)],
  system: { level: 4, size: 'medium', hp: { max: 30, value: 30 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])),
    skills: { acrobatics: { trained: true, focused: false, miscMod: 0, selectedAbility: 'dex' } } } });
const skill = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.skills'].acrobatics.total;

// Baseline: 2 (half level) + 5 (trained) + 0 (Dex) = 7; non-proficient armor applies its listed -5 once.
assert.equal(await skill(mk('medium')), 2, 'no feat: -5 once');
assert.equal(await skill(mk('medium', ['Armor Proficiency (Medium)'])), 7, 'Medium feat removes the penalty for medium armor');
assert.equal(await skill(mk('light', ['Armor Proficiency (Light)'])), 7, 'Light feat removes the penalty for light armor');
assert.equal(await skill(mk('heavy', ['Armor Proficiency (Heavy)'])), 7, 'Heavy feat removes the penalty for heavy armor');
assert.equal(await skill(mk('heavy', ['Armor Proficiency (Medium)'])), 2, 'Medium feat does not cover heavy armor');
assert.equal(await skill(mk('medium', ['Armor Proficiency (Light)'])), 2, 'Light feat does not cover medium armor');

// Attack rolls: combat-roll-math reads armorUsageEffects.attackCheckPenalty from the same resolver and the same proficiency check.
const { resolveArmorUsageEffects } = await import('/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js');
const atk = (a) => resolveArmorUsageEffects(a).attackCheckPenalty || 0;
assert.equal(atk(mk('medium')), -5, 'no feat: -5 on attack rolls');
assert.equal(atk(mk('medium', ['Armor Proficiency (Medium)'])), 0, 'Medium feat: no penalty on attack rolls');
assert.equal(atk(mk('heavy', ['Armor Proficiency (Heavy)'])), 0, 'Heavy feat: no penalty on attack rolls');
assert.equal(atk(mk('heavy', ['Armor Proficiency (Medium)'])), -5, 'Medium feat does not cover heavy armor on attack rolls');

// Special equipment bonus: a Fortitude equipment bonus from the armor counts only for a proficient wearer (DefenseCalculator armorProficient gate).
const mkF = (armorType, feats = []) => { const a = mk(armorType, feats); a.items[1].system.fortitudeBonus = 2; return a; };
const fort = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.defenses'].fortitude.total;
const f0 = await fort(mkF('medium'));
assert.equal(await fort(mkF('medium', ['Armor Proficiency (Medium)'])) - f0, 2, 'proficient wearer gains the armor Fortitude equipment bonus');
assert.equal(await fort(mkF('medium', ['Armor Proficiency (Light)'])) - f0, 0, 'wrong category: no bonus');

// Acquisition path: the UNLOCK adapter turns the pack grant into actor._unlockGrants.proficiencies.armor, the same list the resolver reads.
const { UnlockAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/unlock/unlock-adapter.js');
const { collectActorArmorProficiencies } = await import('/systems/foundryvtt-swse/scripts/items/armor-data-resolver.js');
for (const [n, cat] of [['Armor Proficiency (Light)', 'light'], ['Armor Proficiency (Medium)', 'medium'], ['Armor Proficiency (Heavy)', 'heavy']]) {
  const actor = { name: 'T', items: [], system: {}, _unlockGrants: undefined };
  UnlockAdapter.register(actor, feat(n));
  assert.ok(collectActorArmorProficiencies(actor).includes(cat), `${n} grants ${cat} via the unlock grant ledger`);
}
console.log('armor proficiency feats OK');
