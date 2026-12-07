// Phase 5C batch 3a — typed weapon rules (abilityMeta.rules read by CombatOptionResolver.collectWeaponRuleModifiers) through the REAL
// resolver + combat-roll-math. "Live" actors carry the pack rules plus the rules the REGISTERED normalization hooks append (the production
// order the convergence ledger simulates). Certifies only what executes; gaps are asserted as evidence, not certification:
//  - Accurate as a stamped quality has no central executor: only the Riflemaster and Pistoleer middlewares implement its short-range effect
//    (ECG-019 part A); Disabler's Ion Rifle is stamped and nothing applies.
//  - Riflemaster's live duplicate die-size step is masked by the d12 cap (ECG-019 part E).
import assert from 'node:assert/strict';
import { buildFeatNormalizationDiff } from './helpers/feat-normalization-diff.mjs';
const root = new URL('../', import.meta.url).pathname;
const rep = await buildFeatNormalizationDiff(root, { registeredOnly: true });
const HOOK = Object.fromEntries([...rep.diverge, ...rep.hookOnly].map((d) => [d.name, d.hookRules]));
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const live = (n) => { const f = P.packFeat(n); f.system.abilityMeta.rules = [...(f.system.abilityMeta.rules ?? []), ...(HOOK[n] ?? [])]; return f; };
const actor = (feats, o = {}) => { const a = P.makeActor({ feats, ...o }); a.system.level = 6; a.system.heroicLevel = 6; return a; };
const atk = (a, w, c = {}) => Number(P.math.resolveAttackBonus(a, w, null, c)?.total ?? NaN);
const dmg = (a, w, c = {}) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, c));
const W = (name, sys) => ({ ...P.ranged(sys), name });
const HBR = W('Heavy Blaster Rifle', { proficiency: 'rifles', damage: '3d10' });
const BR = W('Blaster Rifle', { proficiency: 'rifles', damage: '3d8' });
const IP = W('Ion Pistol', { proficiency: 'pistols', damage: '3d6', damageType: 'ion' });
const IR = W('Ion Rifle', { proficiency: 'rifles', damage: '3d8', damageType: 'ion' });
const none = actor([]);

// The live hook rule sets this test depends on (a change here must be reviewed, not silently absorbed).
assert.deepEqual(HOOK.Riflemaster.map((r) => r.type), ['BRACE_AUTOFIRE_ALLOWED', 'WEAPON_PROPERTY_OVERRIDE', 'WEAPON_DAMAGE_DIE_SIZE_STEP', 'EFFECTIVE_WEAPON_SIZE']);
assert.deepEqual(HOOK.Disabler.map((r) => r.id), ['disablerIonGrenadeBurstRadius', 'disablerIonPistolDamageD8', 'disablerIonRifleAccurate']);

// Riflemaster (Galaxy at War p.25): Heavy Blaster Rifle d10 -> d12, pack-only and live; other rifles untouched.
for (const f of [P.packFeat('Riflemaster'), live('Riflemaster')]) {
  assert.equal(dmg(actor([f]), HBR), '3d12 + 3', 'Riflemaster: Heavy Blaster Rifle d10 -> d12');
  assert.equal(dmg(actor([f]), BR), dmg(none, BR), 'Riflemaster: Blaster Rifle damage unchanged');
}
// Latent duplicate (ECG-019 part E): two die-size steps on a live actor; the canonical d10 weapon still lands on d12 (cap).
assert.equal(P.CombatOptionResolver.collectAttackModifiers(actor([live('Riflemaster')]), HBR, {}).damageDieStepIncreases, 2, 'evidence: live Riflemaster carries two die-size steps (pack + hook)');
assert.equal(P.CombatOptionResolver.collectAttackModifiers(actor([P.packFeat('Riflemaster')]), HBR, {}).damageDieStepIncreases, 1, 'pack declaration alone: one step');

// Disabler (Galaxy at War p.23): Ion Pistol d6 -> d8 exactly once on a live actor (the hook's damageDieSizeSet output has no reader).
for (const f of [P.packFeat('Disabler'), live('Disabler')]) {
  assert.equal(dmg(actor([f]), IP), '3d8 + 3', 'Disabler: Ion Pistol d6 -> d8');
  assert.equal(dmg(actor([f]), BR), dmg(none, BR), 'Disabler: non-ion weapons untouched');
}

// Middleware evidence (registered in this test process only): the Riflemaster middleware applies Accurate's short-range effect to the
// Blaster Rifle; the droid-combat middleware stamps Accurate on the Ion Rifle but applies nothing (ECG-019 part A).
{
  const { registerRiflemasterRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/riflemaster-runtime-patches.js');
  const { registerDroidCombatRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/droid-combat-runtime-patches.js');
  registerRiflemasterRuntimePatches(); registerDroidCombatRuntimePatches();
  const s = { rangeBand: 'short' };
  assert.equal(atk(actor([live('Riflemaster')]), BR, s), atk(none, BR, s) + 2, 'Riflemaster: Blaster Rifle Accurate offsets the short-range -2 (middleware)');
  assert.equal(atk(actor([live('Riflemaster')]), HBR, s), atk(none, HBR, s), 'Riflemaster: Heavy Blaster Rifle is not made Accurate');
  assert.equal(atk(actor([live('Disabler')]), IR, s), atk(none, IR, s), 'evidence (ECG-019 A): Disabler Ion Rifle Accurate is not applied');
  assert.equal(dmg(actor([live('Disabler')]), IP), '3d8 + 3', 'Disabler: still exactly one die-size step with the middleware registered');
  assert.equal(dmg(actor([live('Riflemaster')]), HBR), '3d12 + 3', 'Riflemaster: no further step from the middleware');
}

// Primitive Warrior (Rebellion Era CG p.34): +1 die with Simple Weapons (Melee) only.
{
  const SPEAR = { ...P.melee({ proficiency: 'simple', weaponGroup: 'simple weapons (melee)', damage: '1d8' }), name: 'Spear' };
  const VIBRO = { ...P.melee({ proficiency: 'advanced melee', weaponGroup: 'advanced melee weapons', damage: '2d6' }), name: 'Vibroblade' };
  const a = actor([P.packFeat('Primitive Warrior')]);
  assert.equal(dmg(a, SPEAR), '1d8 + 1d8 + 5', 'Primitive Warrior: +1 die with a simple melee weapon');
  assert.equal(dmg(a, VIBRO), dmg(none, VIBRO), 'Primitive Warrior: advanced melee unchanged');
  assert.equal(dmg(a, BR), dmg(none, BR), 'Primitive Warrior: ranged unchanged');
}

// Mighty Throw (Force Unleashed CG p.33): add Strength modifier to ranged attacks with thrown weapons and grenades.
{
  const KNIFE = W('Throwing Knife', { weaponType: 'thrown', properties: ['thrown'], proficiency: 'simple', damage: '1d4' });
  const GREN = W('Frag Grenade', { weaponGroup: 'grenades', proficiency: 'simple', damage: '4d6' });
  const mt = (str) => actor([P.packFeat('Mighty Throw')], { str }); const base = (str) => actor([], { str });
  assert.equal(atk(mt(2), KNIFE), atk(base(2), KNIFE) + 2, 'Mighty Throw: +Str 2 with a thrown weapon');
  assert.equal(atk(mt(3), GREN), atk(base(3), GREN) + 3, 'Mighty Throw: +Str 3 with a grenade');
  assert.equal(atk(mt(3), BR), atk(base(3), BR), 'Mighty Throw: not with a blaster');
  assert.equal(dmg(mt(3), KNIFE), dmg(base(3), KNIFE), 'Mighty Throw: attack only, no damage change');
}

// Inert declarations (no reader of their fields; mechanics run elsewhere or not at all):
{
  const LS = { ...P.melee({ proficiency: 'lightsabers', damage: '2d8' }), name: 'Lightsaber Pike' };
  const lhs = P.CombatOptionResolver.collectAttackModifiers(actor([P.packFeat('Long Haft Strike')]), LS, {}).flags;
  assert.equal(lhs['weaponProperty.double-weapon'], undefined, 'Long Haft Strike: the pack addProperty is unread (double-weapon mode runs through the weapon relation)');
  assert.equal(atk(actor([P.packFeat('Wookiee Grip')]), BR), atk(none, BR), 'Wookiee Grip: no reader (no grip override, no -2)');
}
console.log('feat-b3a-weapon-rules OK');
