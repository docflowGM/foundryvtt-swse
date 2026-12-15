// Phase 5C batch 3a — typed weapon rules (abilityMeta.rules read by CombatOptionResolver.collectWeaponRuleModifiers) through the REAL
// resolver + combat-roll-math, in BOTH actor states a live world contains:
//  - pack state: the feat was embedded with its actor (compendium/statblock actors; Foundry fires no createItem for embedded items), so it
//    carries the pack rules;
//  - hook-normalized state: the item was created on the actor and the REGISTERED normalization hooks ran with their updates APPLIED
//    (tests/helpers/feat-live-simulation.mjs, the same simulation the convergence ledger uses). A hook may append to or REPLACE the pack rules.
// Certifies only what executes; gaps are asserted as evidence, not certification:
//  - Accurate as a stamped quality has no central executor: only the Riflemaster and Pistoleer middlewares implement its short-range effect
//    (ECG-019 part A); Disabler's Ion Rifle is stamped and nothing applies.
import assert from 'node:assert/strict';
import { liveRulesByName } from './helpers/feat-live-simulation.mjs';
const root = new URL('../', import.meta.url).pathname;
const LIVE = await liveRulesByName(root, ['Riflemaster', 'Disabler', 'Pistoleer']);
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const live = (n) => { const f = P.packFeat(n); f.system.abilityMeta.rules = JSON.parse(JSON.stringify(LIVE[n])); return f; };
const actor = (feats, o = {}) => { const a = P.makeActor({ feats, ...o }); a.system.level = 6; a.system.heroicLevel = 6; return a; };
const atk = (a, w, c = {}) => Number(P.math.resolveAttackBonus(a, w, null, c)?.total ?? NaN);
const dmg = (a, w, c = {}) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, c));
const W = (name, sys) => ({ ...P.ranged(sys), name });
const HBR = W('Heavy Blaster Rifle', { proficiency: 'rifles', damage: '3d10' });
const BR = W('Blaster Rifle', { proficiency: 'rifles', damage: '3d8' });
const IP = W('Ion Pistol', { proficiency: 'pistols', damage: '3d6', damageType: 'ion' });
const IR = W('Ion Rifle', { proficiency: 'rifles', damage: '3d8', damageType: 'ion' });
const none = actor([]);
// Riflemaster prints "Proficient with weapon used" (Galaxy at War p.25; P5C-RATCHET-AMEND-11 second acceptance case): its benefits are
// evidenced on CANONICAL rifle-group weapons with a rifle-proficient actor; the unproficient/legacy denials are in tests/feat-f08-riflemaster-proficiency.test.mjs.
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const canonW = (key, name) => ({ id: `w-${key}`, name, type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { weaponCategory: 'ranged', attackType: 'ranged' } });
const cHBR = canonW('weapon-heavy-blaster-rifle', 'Heavy Blaster Rifle'), cBR = canonW('weapon-blaster-rifle', 'Blaster Rifle');
const rifleActor = (feats) => { const a = actor(feats); a._unlockGrants = { proficiencies: { weapon: new Set(['rifles']) } }; return a; };
const rifleNone = rifleActor([]);

// The hook-normalized rule sets this test depends on (a change here must be reviewed, not silently absorbed). Riflemaster's hook REPLACES
// the pack rules; Disabler's APPENDS to them.
assert.deepEqual(LIVE.Riflemaster.map((r) => r.type), ['BRACE_AUTOFIRE_ALLOWED', 'WEAPON_PROPERTY_OVERRIDE', 'WEAPON_DAMAGE_DIE_SIZE_STEP', 'EFFECTIVE_WEAPON_SIZE']);
assert.deepEqual(LIVE.Disabler.map((r) => r.id ?? r.type), ['WEAPON_DAMAGE_DIE_SIZE_STEP', 'disablerIonGrenadeBurstRadius', 'disablerIonPistolDamageD8', 'disablerIonRifleAccurate']);

// Riflemaster (Galaxy at War p.25): Heavy Blaster Rifle d10 -> d12 in both states; other rifles untouched.
for (const f of [P.packFeat('Riflemaster'), live('Riflemaster')]) {
  assert.equal(dmg(rifleActor([f]), cHBR), '3d12 + 3', 'Riflemaster: Heavy Blaster Rifle d10 -> d12');
  assert.equal(dmg(rifleActor([f]), cBR), dmg(none, cBR), 'Riflemaster: Blaster Rifle damage unchanged');
  // single application: exactly one die-size step in either state (the d12 cap must not be what makes the result right)
  assert.equal(P.CombatOptionResolver.collectAttackModifiers(rifleActor([f]), cHBR, {}).damageDieStepIncreases, 1, 'Riflemaster: exactly one die-size step');
  }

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
  assert.equal(atk(rifleActor([live('Riflemaster')]), cBR, s), atk(rifleNone, cBR, s) + 2, 'Riflemaster: Blaster Rifle Accurate offsets the short-range -2 (middleware)');
  assert.equal(atk(rifleActor([live('Riflemaster')]), cHBR, s), atk(rifleNone, cHBR, s), 'Riflemaster: Heavy Blaster Rifle is not made Accurate');
  assert.equal(atk(actor([live('Disabler')]), IR, s), atk(none, IR, s), 'evidence (ECG-019 A): Disabler Ion Rifle Accurate is not applied');
  assert.equal(dmg(actor([live('Disabler')]), IP), '3d8 + 3', 'Disabler: still exactly one die-size step with the middleware registered');
  assert.equal(dmg(rifleActor([live('Riflemaster')]), cHBR), '3d12 + 3', 'Riflemaster: no further step from the middleware');
}

// Pistoleer (Galaxy at War p.25) Hold-Out opening shot, hook-normalized state (owner review 2026-12-07, ECG-019): +2 exactly once against a
// target that has not acted, nothing otherwise. The hook no longer writes the ungated WEAPON_ATTACK_BONUS (the resolver does not evaluate
// requiresContextFlags), and a stale persisted copy is rewritten by the hook. The pack state is covered in feat-b2c-attack-option-fields.
{
  assert.deepEqual(LIVE.Pistoleer.map((r) => r.type), ['WEAPON_PROPERTY_OVERRIDE', 'WEAPON_PROPERTY_OVERRIDE'], 'hook writes no hold-out weapon rule');
  const HO = { ...P.ranged({ damage: '3d4' }), name: 'Hold-Out Blaster Pistol' };
  const { registerPistoleerRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/pistoleer-runtime-patches.js');
  registerPistoleerRuntimePatches();
  const pa = actor([live('Pistoleer')]);
  assert.equal(atk(pa, HO, { targetHasNotActed: true }), atk(none, HO, {}) + 2, 'Pistoleer (hook state): +2 against a target that has not acted');
  assert.equal(atk(pa, HO, {}), atk(none, HO, {}), 'Pistoleer (hook state): nothing against a target that has acted');
  // stale persisted rule (written by the previous hook version) => the hook rewrites the item
  const stale = { type: 'WEAPON_ATTACK_BONUS', requiresWeaponText: ['hold-out-blaster-pistol'], requiresAttackType: 'ranged', requiresContextFlags: ['targetNotActedInCombat'], value: 2, source: 'Pistoleer', label: 'Pistoleer: Hold-Out Blaster Opening Shot' };
  const cbs = []; const prevHooks = globalThis.Hooks; globalThis.Hooks = { on: (ev, fn) => cbs.push({ ev, fn }) };
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const prevUpdate = ActorEngine.updateEmbeddedDocuments; const writes = [];
  ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates) => { writes.push(...updates); };
  const { registerPistoleerNormalizationHooks } = await import('/systems/foundryvtt-swse/scripts/engine/feats/pistoleer-normalization-hooks.js');
  registerPistoleerNormalizationHooks();
  const fire = async (rules) => { writes.length = 0; const item = { id: 'i', type: 'feat', name: 'Pistoleer', actor: { id: 'a' }, system: { abilityMeta: { rules } } }; for (const c of cbs.filter((x) => x.ev === 'updateItem')) await c.fn(item, {}, {}, undefined); return writes.map((w) => w['system.abilityMeta.rules']).filter(Boolean); };
  const rewritten = await fire([...LIVE.Pistoleer, stale]);
  assert.equal(rewritten.length, 1, 'stale hold-out rule => item rewritten');
  assert.ok(!rewritten[0].some((r) => r.type === 'WEAPON_ATTACK_BONUS'), 'rewritten rules carry no hold-out weapon rule');
  assert.equal((await fire(LIVE.Pistoleer)).length, 0, 'current hook rules => no rewrite');
  ActorEngine.updateEmbeddedDocuments = prevUpdate; globalThis.Hooks = prevHooks;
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

// Mighty Throw (Force Unleashed CG p.33): add the Strength modifier to ranged attacks with thrown weapons and grenades. Owner ruling
// 2026-12-07: never a negative Strength "bonus" (negative => no contribution; the range extension is never a mandatory reduction). Declared as
// a passive ATTACK_OPTION whose attackAbilityBonus minimum 0 the resolver applies (max(minimum, modifier)).
{
  const KNIFE = W('Throwing Knife', { weaponType: 'thrown', properties: ['thrown'], proficiency: 'simple', damage: '1d4' });
  const GREN = W('Frag Grenade', { weaponGroup: 'grenades', proficiency: 'simple', damage: '4d6' });
  const mt = (str) => actor([P.packFeat('Mighty Throw')], { str }); const base = (str) => actor([], { str });
  for (const [str, add] of [[-2, 0], [-1, 0], [0, 0], [1, 1], [3, 3]]) {
    assert.equal(atk(mt(str), KNIFE) - atk(base(str), KNIFE), add, `Mighty Throw Str ${str}: thrown attack +${add}`);
    assert.equal(atk(mt(str), GREN) - atk(base(str), GREN), add, `Mighty Throw Str ${str}: grenade attack +${add}`);
  }
  assert.equal(atk(mt(3), BR), atk(base(3), BR), 'Mighty Throw: not with a blaster');
  assert.equal(atk(mt(3), { ...P.melee(), name: 'Vibroblade' }), atk(base(3), { ...P.melee(), name: 'Vibroblade' }), 'Mighty Throw: not in melee');
  assert.equal(dmg(mt(3), KNIFE), dmg(base(3), KNIFE), 'Mighty Throw: attack only, no damage change');
  assert.ok(P.packFeat('Mighty Throw').system.abilityMeta.rules.some((r) => r.type === 'RANGE_EXTENSION_NOTE'), 'range extension stays a declared-context note');
}

// Inert declarations (no reader of their fields; mechanics run elsewhere or not at all):
{
  const LS = { ...P.melee({ proficiency: 'lightsabers', damage: '2d8' }), name: 'Lightsaber Pike' };
  const lhs = P.CombatOptionResolver.collectAttackModifiers(actor([P.packFeat('Long Haft Strike')]), LS, {}).flags;
  assert.equal(lhs['weaponProperty.double-weapon'], undefined, 'Long Haft Strike: the pack addProperty is unread (double-weapon mode runs through the weapon relation)');
  assert.equal(atk(actor([P.packFeat('Wookiee Grip')]), BR), atk(none, BR), 'Wookiee Grip: no reader (no grip override, no -2)');
}
console.log('feat-b3a-weapon-rules OK');
