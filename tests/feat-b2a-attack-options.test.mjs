// Phase 5C batch 2a — numeric ATTACK_OPTION feats executed through the REAL CombatOptionResolver + combat-roll-math, with every registered
// feat middleware that wraps the resolver (core-attack-option, combat-feat-damage, sniper, riflemaster, pistoleer, dual-wield, droid-combat).
// The attack-dialog-combat-corrections hotfix also wraps it in production, but it needs a DOM and cannot load offline; that is covered by
// each registry entry's live-Foundry requirement. Weapons are canonical (registry identity) where a feat gates on weapon kind.
// Printed rules: pack system.description (canonical source text). Offline calculation evidence only.
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
for (const [f, fn] of [['core-attack-option', 'CoreAttackOption'], ['combat-feat-damage', 'CombatFeatDamage'], ['sniper', 'Sniper'], ['riflemaster', 'Riflemaster'], ['pistoleer', 'Pistoleer'], ['dual-wield', 'DualWield'], ['droid-combat', 'DroidCombat']]) {
  (await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}-runtime-patches.js`))[`register${fn}RuntimePatches`]();
}
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const W = await import('./helpers/weapon-runtime-fixture.mjs'); rt.setSharedWeaponAuthorityRegistry(W.registry);
const canon = (k) => ({ id: `w-${k}`, ...W.stamped(k) });

const roll = (feats, weapon, opts = [], extra = {}) => {
  const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) }); a.system.level = 6; a.system.heroicLevel = 6;
  // proficiency with every weapon group (Sport Hunter's benefits require proficiency with the weapon used; the same actor is on both sides of every delta)
  a._unlockGrants = { proficiencies: { weapon: new Set(['pistols', 'rifles', 'simple weapons']) } };
  const sel = Object.fromEntries(opts.map((o) => [o, true]));
  const ctx = { combatOptions: sel, attackOptions: sel, ...extra };
  const atk = P.math.resolveAttackBonus(a, weapon, null, ctx);
  return { atk: Number(atk?.total ?? atk), dmg: P.math.buildDamageFormula(P.math.resolveDamageComposition(a, weapon, ctx)) };
};
const R = P.ranged(); const M = P.melee(); const U = P.melee({ name: 'Unarmed', damage: '1d4' });
// Each row: [label, feats, weapon, selected options, context, expected delta {atk, dmg}] — delta against the same roll without the feat(s)
// in `feats` that are under test (prerequisite feats listed in `base` stay on both sides).
const T = [
  // Aiming Accuracy (Scavenger's Guide to Droids): full-round Aim => +5 on the next attack.
  ['Aiming Accuracy: full-round aim => +5', ['Aiming Accuracy'], R, ['aimingAccuracy'], { aim: true, fullRoundAim: true }, { atk: 5 }],
  ['Aiming Accuracy: two-swift aim => nothing', ['Aiming Accuracy'], R, ['aimingAccuracy'], { aim: true }, {}],
  // Attack Combo (Legacy Era): after two consecutive hits, +1 die on further attacks of the matching kind (declared by toggle).
  ['Attack Combo (Melee): +1 die melee', ['Attack Combo (Melee)'], M, ['attackComboMelee'], {}, { dmg: '2d6 + 1d6 + 5' }],
  ['Attack Combo (Melee): not ranged', ['Attack Combo (Melee)'], R, ['attackComboMelee'], {}, {}],
  ['Attack Combo (Ranged): +1 die ranged', ['Attack Combo (Ranged)'], R, ['attackComboRanged'], {}, { dmg: '3d6 + 1d6 + 3' }],
  ['Attack Combo (Ranged): not melee', ['Attack Combo (Ranged)'], M, ['attackComboRanged'], {}, {}],
  ['Attack Combo (Fire and Strike): melee', ['Attack Combo (Fire and Strike)'], M, ['attackComboFireAndStrike'], {}, { dmg: '2d6 + 1d6 + 5' }],
  ['Attack Combo (Fire and Strike): ranged', ['Attack Combo (Fire and Strike)'], R, ['attackComboFireAndStrike'], {}, { dmg: '3d6 + 1d6 + 3' }],
  ['Attack Combo: nothing unless declared', ['Attack Combo (Melee)'], M, [], {}, {}],
  // Cornered (Scum and Villainy): threatened and unable to Withdraw => +2 attack.
  ['Cornered: +2', ['Cornered'], M, [], { cannotWithdraw: true }, { atk: 2 }],
  ['Cornered: nothing otherwise', ['Cornered'], M, [], {}, {}],
  // Cunning Attack (Force Unleashed): +2 vs flat-footed or denied Dexterity (B2 correction: denied-Dex gate, which includes flat-footed).
  ['Cunning Attack: flat-footed', ['Cunning Attack'], M, [], { targetFlatFooted: true }, { atk: 2 }],
  ['Cunning Attack: denied Dex', ['Cunning Attack'], M, [], { targetDeniedDexBonus: true }, { atk: 2 }],
  ['Cunning Attack: neither', ['Cunning Attack'], M, [], {}, {}],
  // Droid Hunter (Clone Wars): +2 damage vs droids, +4 with an ion weapon.
  ['Droid Hunter: droid +2', ['Droid Hunter'], R, [], { targetType: 'droid', target: { type: 'droid', name: 'B1' } }, { dmg: '3d6 + 5' }],
  ['Droid Hunter: droid, ion +4', ['Droid Hunter'], P.ranged({ damageType: 'ion' }), [], { targetType: 'droid', target: { type: 'droid', name: 'B1' } }, { dmg: '3d6 + 7' }],
  ['Droid Hunter: not a droid', ['Droid Hunter'], R, [], { targetType: 'humanoid', target: { type: 'character', name: 'Trooper' } }, {}],
  // Far Shot (Core Rulebook): range category one less: short 0, medium -2, long -5.
  ['Far Shot: short => no penalty', ['Far Shot'], R, [], { rangeBand: 'short' }, { atk: 2 }],
  ['Far Shot: medium => -2', ['Far Shot'], R, [], { rangeBand: 'medium' }, { atk: 3 }],
  ['Far Shot: long => -5', ['Far Shot'], R, [], { rangeBand: 'long' }, { atk: 5 }],
  ['Far Shot: point-blank unchanged', ['Far Shot'], R, [], { rangeBand: 'point-blank' }, {}],
  // Justice Seeker (Rebellion Era): +2 damage vs a target that damaged an ally since the end of your last turn.
  ['Justice Seeker: +2 damage', ['Justice Seeker'], M, [], { targetDamagedAllySinceEndOfLastTurn: true }, { dmg: '2d6 + 7' }],
  ['Justice Seeker: nothing otherwise', ['Justice Seeker'], M, [], {}, {}],
  // Mandalorian Training (KotOR): with Charging Fire, +2 on the ranged attack at the end of a Charge.
  ['Mandalorian Training: Charging Fire charge +2', ['Mandalorian Training'], R, ['chargingFire'], { charge: true }, { atk: 2 }, ['Charging Fire']],
  ['Mandalorian Training: needs Charging Fire selected', ['Mandalorian Training'], R, [], { charge: true }, {}, ['Charging Fire']],
  // Opportunistic Shooter (Galaxy at War): +2 on ranged Attacks of Opportunity.
  ['Opportunistic Shooter: ranged AoO +2', ['Opportunistic Shooter'], R, [], { opportunityAttack: true }, { atk: 2 }],
  ['Opportunistic Shooter: not melee', ['Opportunistic Shooter'], M, [], { opportunityAttack: true }, {}],
  ['Opportunistic Shooter: not a normal attack', ['Opportunistic Shooter'], R, [], {}, {}],
  // Prime Shot (Rebellion Era): no ally closer, target at Short Range or closer => +1 (B2 correction: range gate added).
  ['Prime Shot: point-blank +1', ['Prime Shot'], R, [], { attackerCloserThanAllies: true, rangeBand: 'point-blank' }, { atk: 1 }],
  ['Prime Shot: short +1', ['Prime Shot'], R, [], { attackerCloserThanAllies: true, rangeBand: 'short' }, { atk: 1 }],
  ['Prime Shot: medium nothing', ['Prime Shot'], R, [], { attackerCloserThanAllies: true, rangeBand: 'medium' }, {}],
  ['Prime Shot: ally closer nothing', ['Prime Shot'], R, [], { rangeBand: 'short' }, {}],
  // Separatist Military Training (Clone Wars): adjacent to an ally => +1 on one attack (declared).
  ['Separatist Military Training: +1', ['Separatist Military Training'], M, ['separatistMilitaryTraining'], { allyAdjacent: true }, { atk: 1 }],
  ['Separatist Military Training: no adjacent ally', ['Separatist Military Training'], M, ['separatistMilitaryTraining'], {}, {}],
  // Swarm (Force Unleashed): +1 melee per ally adjacent to the target (B2 correction: invented cap of 8 removed).
  ['Swarm: 3 allies +3', ['Swarm'], M, [], { adjacentAlliesToTarget: 3 }, { atk: 3 }],
  ['Swarm: 10 allies +10 (no printed cap)', ['Swarm'], M, [], { adjacentAlliesToTarget: 10 }, { atk: 10 }],
  ['Swarm: not ranged', ['Swarm'], R, [], { adjacentAlliesToTarget: 3 }, {}],
  // Trench Warrior (Clone Wars): adjacent to cover from the target's ranged attacks => +1.
  ['Trench Warrior: +1', ['Trench Warrior'], R, [], { adjacentCoverFromTarget: true }, { atk: 1 }],
  ['Trench Warrior: nothing otherwise', ['Trench Warrior'], R, [], {}, {}],
  // Zero Range (Legacy Era): target within/adjacent to your space (declared; Point-Blank gate) => +1 attack, +1 die; not heavy/vehicle.
  ['Zero Range: +1 / +1 die', ['Zero Range'], canon('weapon-blaster-pistol'), ['zeroRange'], { rangeBand: 'point-blank' }, { atk: 1, dmg: '3d6 + 1d6 + 3' }],
  ['Zero Range: not with a heavy weapon (E-Web)', ['Zero Range'], canon('weapon-e-web-repeating-blaster'), ['zeroRange'], { rangeBand: 'point-blank' }, {}],
  ['Zero Range: not beyond point-blank', ['Zero Range'], canon('weapon-blaster-pistol'), ['zeroRange'], { rangeBand: 'short' }, {}],
  // Bowcaster Marksman (Rebellion Era): Force Point added to a bowcaster attack => same amount as damage.
  ['Bowcaster Marksman: +FP amount damage', ['Bowcaster Marksman'], canon('weapon-bowcaster'), [], { forcePointSpentOnAttack: true, forcePointAttackBonus: 4 }, { dmg: '3d10 + 7' }],
  ['Bowcaster Marksman: not other weapons', ['Bowcaster Marksman'], canon('weapon-blaster-rifle'), [], { forcePointSpentOnAttack: true, forcePointAttackBonus: 4 }, {}],
  // Sport Hunter (Galaxy at War): slugthrower pistol at point-blank +1 die; sporting blaster rifle +1 attack after Aim.
  ['Sport Hunter: slugthrower pistol PB +1 die', ['Sport Hunter'], canon('weapon-slugthrower-pistol'), [], { rangeBand: 'point-blank' }, { dmg: '2d6 + 1d6 + 3' }],
  ['Sport Hunter: slugthrower pistol short nothing', ['Sport Hunter'], canon('weapon-slugthrower-pistol'), [], { rangeBand: 'short' }, {}],
  ['Sport Hunter: sporting blaster rifle aim +1', ['Sport Hunter'], canon('weapon-sporting-blaster-rifle'), [], { aim: true }, { atk: 1 }],
  ['Sport Hunter: sporting blaster rifle no aim', ['Sport Hunter'], canon('weapon-sporting-blaster-rifle'), [], {}, {}],
  // K'tara Training (Galaxy at War): extra die vs a flat-footed enemy on one unarmed attack (declared).
  ["K'tara Training: flat-footed +1 die", ["K'tara Training"], U, ['ktaraFlatFootedStrike'], { unarmed: true, targetFlatFooted: true }, { dmg: '1d4 + 1d4 + 5' }],
  ["K'tara Training: not flat-footed", ["K'tara Training"], U, ['ktaraFlatFootedStrike'], { unarmed: true }, {}],
  // Hijkata Training (Galaxy at War): the unarmed counter-AoO is made at -5.
  ['Hijkata Training: unarmed AoO -5', ['Hijkata Training'], U, ['hijkataCounterattack'], { unarmed: true, opportunityAttack: true }, { atk: -5 }],
  // Tae-Jitsu Training (Galaxy at War): unarmed critical => damage die +1 step.
  ['Tae-Jitsu Training: crit die step', ['Tae-Jitsu Training'], U, [], { unarmed: true, isCritical: true, critical: true }, { dmg: '(1d6 + 5) * 2' }],
  // Improved Disarm (Core): +5 on the Disarm attack.
  ['Improved Disarm: +5 disarm', ['Improved Disarm'], M, ['improvedDisarm'], { maneuver: 'disarm' }, { atk: 5 }],
  ['Improved Disarm: only when disarming', ['Improved Disarm'], M, ['improvedDisarm'], {}, {}],
];
for (const [label, feats, weapon, opts, ctx, delta, base = []] of T) {
  const without = roll(base, weapon, opts, ctx);
  const withF = roll([...base, ...feats], weapon, opts, ctx);
  assert.equal(withF.atk - without.atk, delta.atk ?? 0, `${label}: attack delta`);
  assert.equal(withF.dmg, delta.dmg ?? without.dmg, `${label}: damage`);
}
// Advantageous Attack: its invented +heroic-level ATTACK bonus (gated on target speed) was removed in B2; the printed benefit (full heroic
// level to damage vs an enemy that has not acted) is ECG-007 (tests/contract-gap-specs/ecg-007-full-heroic-level-damage.spec.mjs).
assert.deepEqual(roll(['Advantageous Attack'], M, [], { targetSpeedLower: true, targetHasNotActed: true }), roll([], M, [], { targetSpeedLower: true, targetHasNotActed: true }), 'Advantageous Attack: no invented attack bonus');
console.log(`B2a attack options OK (${T.length} rows)`);
