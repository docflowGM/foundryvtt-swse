// Occupation background (Core Rulebook backgrounds): +2 competence bonus on untrained checks with the occupation's skills.
// Live shakedown (Yarek, Twi'lek Scoundrel 1, Military): materialization stores flags.foundryvtt-swse.occupationUntrainedBonuses with skill
// display names ("Treat Injury"); ModifierEngine keyed them `skill.Treat Injury.untrained_competence` and DerivedCalculator only read a legacy
// flag nothing writes, so the bonus never reached a total (Ride showed +2, expected +4). Real DerivedCalculator + ModifierEngine path.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), settings: { get: () => false }, user: { isGM: true }, actors: { get: () => null } };
for (const l of ['log', 'info', 'debug']) console[l] = () => {};
const { DerivedCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/derived-calculator.js');

let uid = 0;
const SCORES = { str: 8, dex: 14, con: 14, int: 8, wis: 9, cha: 18 };
const yarek = ({ trained = [], occupation = true, legacy = null } = {}) => ({
  id: `occ${++uid}`, type: 'character', _stats: { modifiedTime: uid }, effects: [],
  flags: { 'foundryvtt-swse': {
    ...(occupation ? { occupationUntrainedBonuses: [{ value: 2, applicableSkills: ['Endurance', 'Ride', 'Treat Injury'], type: 'untrained_competence' }] } : {}),
    ...(legacy ? { occupationBonus: legacy } : {}),
  } },
  items: [{ type: 'class', name: 'Scoundrel', system: { level: 1, isNonheroic: false } }],
  system: { level: 1, size: 'medium', profession: 'Military', hp: { max: 20, value: 20 }, progression: {}, conditionTrack: { current: 0 },
    attributes: Object.fromEntries(Object.entries(SCORES).map(([k, v]) => [k, { base: v }])),
    skills: Object.fromEntries(trained.map((k) => [k, { trained: true, focused: false, miscMod: 0 }])) },
});
const skills = async (a) => (await DerivedCalculator.computeAll(a))['system.derived.skills'];

{ // Yarek's expected untrained totals (level 1: no half-level bonus).
  const s = await skills(yarek());
  assert.equal(s.endurance.total, 4, 'Endurance: CON +2, occupation +2');
  assert.equal(s.ride.total, 4, 'Ride: DEX +2, occupation +2');
  assert.equal(s.treatInjury.total, 1, 'Treat Injury: WIS -1, occupation +2');
  assert.equal(s.endurance.occupationBonus, 2, 'breakdown exposes the automatic occupation contribution');
  assert.equal(s.stealth.total, 2, 'non-occupation skills are unaffected');
}
{ // Only while untrained: training replaces it (+5, no +2).
  const s = await skills(yarek({ trained: ['treatInjury'] }));
  assert.equal(s.treatInjury.total, 4, 'trained Treat Injury: WIS -1 + 5, no occupation bonus');
  assert.equal(s.treatInjury.occupationBonus, 0);
}
{ // No background, no bonus.
  const s = await skills(yarek({ occupation: false }));
  assert.equal(s.ride.total, 2);
}
{ // Legacy flag and canonical modifier together never apply twice.
  const s = await skills(yarek({ legacy: { skills: ['ride'], value: 2 } }));
  assert.equal(s.ride.total, 4, 'one +2, not +4');
  const legacyOnly = await skills(yarek({ occupation: false, legacy: { skills: ['ride'], value: 2 } }));
  assert.equal(legacyOnly.ride.total, 4, 'legacy-only actors keep their bonus');
}
console.log('occupation untrained competence ledger OK');
