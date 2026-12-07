// Phase 5C — owner rules-coverage model (2026-12-07): evidence for manual-resolution standards 3 (no false automation) and 4 (no conflicting
// code) on the manual attack options. For each declaration, measured against the real resolver and target-effect adapter:
//   - the option carries none of the numeric fields CombatOptionResolver._collectAttackModifiersBase reads, so selecting it cannot change
//     an attack, damage, critical, defense or ammunition number, and it adds no breakdown line that could read as "applied";
//   - every on-hit effect it forwards becomes a "Resolve manually" note in CombatTargetEffectAdapter.buildPlans (zero executable plans),
//     so nothing is applied automatically alongside the table's manual resolution.
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { CombatTargetEffectAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-target-effect-adapter.js');

const NUMERIC_OPTION_FIELDS = ['ammoCost', 'ammunitionCost', 'attackAbilityBonus', 'attackModifier', 'attackModifierFormula', 'critMultiplierMin', 'criticalDamageDieStepBonus',
  'criticalMultiplierMin', 'criticalThreatMin', 'criticalThreatNaturalMin', 'damageAbilityBonus', 'damageDiceStepBonus', 'damageExtraWeaponDice', 'damageMode', 'damageModifier',
  'damageModifierFormula', 'defenseModifier', 'suppressDamageAbilityAndLevel', 'targetDefenseType', 'targetEffectsOnCritical'];
const MANUAL_OPTIONS = {
  'Artillery Shot': 'artilleryShot', 'Bantha Herder': 'banthaHerder', Crossfire: 'crossfire', 'Destructive Force': 'destructiveForce', 'Forceful Blast': 'forcefulBlast',
  'Grazing Shot': 'grazingShot', Halt: 'halt', 'Knife Trick': 'knifeTrick', 'Opportunistic Trickery': 'opportunisticTrickery', 'Improved Opportunistic Trickery': 'improvedOpportunisticTrickery', 'Spray Shot': 'sprayShot', Strafe: 'strafe', 'Wicked Strike': 'wickedStrike'
};
const target = { id: 't', name: 'Target', system: { conditionTrack: { current: 0 } } };
for (const [feat, id] of Object.entries(MANUAL_OPTIONS)) {
  const opts = (P.packFeat(feat).system.abilityMeta.rules ?? []).filter((r) => r.type === 'ATTACK_OPTION' && (r.id ?? r.option) === id);
  assert.equal(opts.length, 1, `${feat}: exactly one ${id} option`);
  const o = opts[0];
  const numeric = NUMERIC_OPTION_FIELDS.filter((k) => o[k] !== undefined);
  assert.deepEqual(numeric, [], `${feat}: the manual option declares no numeric field the resolver applies`);
  const effects = Array.isArray(o.targetEffectsOnHit) ? o.targetEffectsOnHit : [];
  const plan = CombatTargetEffectAdapter.buildPlans({ effects, targetActor: target, target, sourceName: feat });
  assert.equal(plan.plans.length, 0, `${feat}: no on-hit effect is executed automatically`);
  assert.equal(plan.manualNotes.length, effects.length, `${feat}: every on-hit effect becomes a resolve-manually note`);
  for (const n of plan.manualNotes) assert.match(n.message, /Resolve manually/, `${feat}: the note says the effect is manual`);
}
// The Echani follow-up rides the certified echaniSingleUnarmedStrike option: its forwarded FOLLOW_UP_ATTACK is likewise a manual note only.
{
  const o = P.packFeat('Echani Training').system.abilityMeta.rules.find((r) => (r.id ?? r.option) === 'echaniSingleUnarmedStrike');
  const plan = CombatTargetEffectAdapter.buildPlans({ effects: o.targetEffectsOnHit, targetActor: target, target, sourceName: 'Echani Training' });
  assert.equal(plan.plans.length, 0, 'Echani: the follow-up attack is not executed automatically');
  assert.ok(plan.manualNotes.every((n) => /Resolve manually/.test(n.message)), 'Echani: the follow-up is presented as manual');
}
// Knife Trick (Scum and Villainy p.23 with errata; owner-verified 2026-12-07): qualification is a successfully concealed weapon, confirmed at
// the table, so the option carries no weapon-name gate; it is offered only in an attack-of-opportunity context.
{
  const o = P.packFeat('Knife Trick').system.abilityMeta.rules.find((r) => r.option === 'knifeTrick');
  assert.equal(o.requiresWeaponText, undefined, 'Knife Trick: no weapon-name restriction (errata: successful concealment)');
  const a = P.makeActor({ feats: [P.packFeat('Knife Trick')] });
  const hold = { ...P.melee({ name: 'Hold-Out Blaster Pistol' }), name: 'Hold-Out Blaster Pistol' };
  const avail = (ctx) => P.CombatOptionResolver.summarizeAttackOptions(a, hold, ctx).some((x) => x.id === 'knifeTrick');
  assert.equal(avail({ attackOfOpportunity: true }), true, 'Knife Trick: offered on an attack of opportunity with a weapon of any name');
  assert.equal(avail({}), false, 'Knife Trick: not offered outside an attack of opportunity');
}
console.log(`feat-manual-resolution-standards: ${Object.keys(MANUAL_OPTIONS).length} manual options + Echani follow-up carry no automatic numeric or on-hit execution OK`);
