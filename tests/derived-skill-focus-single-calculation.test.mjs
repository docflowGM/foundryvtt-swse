import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// 3N-DC P0 (F-ACT-015): Skill Focus non-stacking is ONE canonical calculation inside DerivedCalculator (by contribution identity since the
// Skill Engine hard cutover). It used to be corrected a second time by a
// runtime wrapper around DerivedCalculator.computeAll() installed from force-suite-runtime-repairs.js. Failing before: with no wrapper installed (as
// here) a focused skill carrying a second unrecognized +5 read 17; the canonical result is 12 with the suppression recorded on the skill.
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');

let uid = 0;
const mk = ({ focused, withFeat, extra }) => ({ id: `sf${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [], flags: {},
  items: [{ type: 'class', name: 'Soldier', system: { level: 4, isNonheroic: false } },
    ...(withFeat ? [{ type: 'feat', name: 'Skill Focus', id: 'f1', system: { selectedChoice: 'acrobatics' }, flags: { 'foundryvtt-swse': { selectedChoice: 'acrobatics' } } }] : [])],
  system: { level: 4, size: 'medium', hp: { max: 30, value: 30 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { base: 10 }])),
    activeEffects: extra ? [{ id: 'e1', name: 'Training boost', target: 'skill.acrobatics', type: 'untyped', value: 5, roundsRemaining: 3 }] : [],
    skills: { acrobatics: { trained: true, focused, miscMod: 0, selectedAbility: 'dex' } } } });
const skill = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.skills'].acrobatics;

{
  // Skill Engine hard cutover: duplicate Skill Focus is decided by IDENTITY (the checkbox and the Skill Focus feat's modifier are one
  // contribution), not by "any other +5 on a focused skill". The former expectation (12) suppressed an unrelated untyped +5 effect only
  // because its value was 5: an incorrect legacy expectation (docs/audits/skill-engine-hard-cutover.md, failure ledger).
  const s = await skill(mk({ focused: true, withFeat: true, extra: true }));
  assert.equal(s.total, 2 + 5 + 5 + 5, 'half level 2 + trained 5 + one Skill Focus +5 + the separate untyped Training boost +5');
  assert.equal(s.contributions.filter((c) => c.ruleId === 'skill-focus' && c.applied).length, 1, 'exactly one Skill Focus contribution applies');
  assert.equal(s.math.verified, true, 'the breakdown still sums to the total');
  console.log('  ok  focused + Skill Focus feat: Skill Focus counted once; an unrelated +5 effect is not mistaken for it');
}
{
  const s = await skill(mk({ focused: true, withFeat: false, extra: true }));
  assert.equal(s.total, 2 + 5 + 5 + 5, 'without the Skill Focus feat for that skill the extra bonus is a genuine, separate modifier (unchanged behavior)');
  console.log('  ok  no Skill Focus feat for the skill: other modifier kept');
}
{
  const s = await skill(mk({ focused: true, withFeat: true, extra: false }));
  assert.equal(s.total, 12, 'checkbox + Skill Focus feat: one +5');
  assert.equal(s.skillFocusNonStacking, undefined);
  console.log('  ok  nothing to suppress: unchanged');
}
{
  // a Skill Focus modifier that reaches ModifierEngine is the same contribution as the checkbox: one +5, not two; without the checkbox it
  // is the one Skill Focus contribution
  const withSfModifier = (focused) => { const a = mk({ focused, withFeat: true, extra: false });
    a.system.activeEffects = [{ id: 'sf-mod', name: 'Skill Focus', target: 'skill.acrobatics', type: 'untyped', value: 5, roundsRemaining: 3 }]; return a; };
  const on = await skill(withSfModifier(true));
  assert.equal(on.total, 12, 'checkbox + Skill Focus modifier: one +5');
  const off = await skill(withSfModifier(false));
  assert.equal(off.total, 12, 'Skill Focus modifier without the checkbox: one +5');
  assert.ok(off.contributions.some((c) => c.origin === 'modifierEngine' && /Skill Focus/.test(c.sourceName) && c.applied));
  console.log('  ok  Skill Focus checkbox and Skill Focus modifier are one contribution');
}
// the runtime wrapper is gone
const repairs = fs.readFileSync('scripts/engine/force/force-suite-runtime-repairs.js', 'utf8');
assert.ok(!/DerivedCalculator\.computeAll\s*=/.test(repairs), 'no computeAll wrapper remains in force-suite-runtime-repairs');
assert.ok(!/installSkillFocusNonStackingGuard|suppressDuplicateSkillFocusInUpdates/.test(repairs));
console.log('derived-skill-focus-single-calculation: ok');
