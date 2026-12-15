// F08 / P5C amendment (owner authorization 2026-12-14): Sport Hunter (Galaxy at War p.25) through the REAL CombatOptionResolver + combat-roll-math with
// CANONICAL weapons and the weapon-runtime proficiency authority. Every Sport Hunter benefit now declares requiresProficientWeapon: the benefit applies
// only to a weapon the actor is proficient with (any source), exactly once, and the normal attack is never prevented.
//   slugthrower pistol point-blank +1 die; slugthrower rifle d8 -> d12; sporting blaster pistol reroll weapon-die 1s; sporting blaster rifle +1 attack when aiming.
import assert from 'node:assert/strict';
import { liveRulesByName } from './helpers/feat-live-simulation.mjs';
const root = new URL('../', import.meta.url).pathname;
const LIVE = await liveRulesByName(root, ['Sport Hunter']);
const P = await import('./helpers/feat-v2-probes.mjs');
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const canon = (key, name) => ({ id: `w-${key}`, name, type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { weaponCategory: 'ranged' } });
const SP = canon('weapon-slugthrower-pistol', 'Slugthrower Pistol');
const SR = canon('weapon-slugthrower-rifle', 'Slugthrower Rifle');
const BP_S = canon('weapon-sporting-blaster-pistol', 'Sporting Blaster Pistol');
const BR_S = canon('weapon-sporting-blaster-rifle', 'Sporting Blaster Rifle');
const BP = canon('weapon-blaster-pistol', 'Blaster Pistol');
const profFeat = (g) => ({ name: `Weapon Proficiency (${g})`, system: {}, flags: {} });
const liveFeat = P.packFeat('Sport Hunter'); liveFeat.system.abilityMeta.rules = JSON.parse(JSON.stringify(LIVE['Sport Hunter']));

// proficiency sources: { feat: ['Pistols'], class: ['rifles'] (structured system.proficiencies.weapon), granted: [...] (_unlockGrants) }
const actor = ({ sh = null, feat = [], cls = [], granted = [] } = {}) => {
  const a = P.makeActor({ feats: [...(sh ? [sh] : []), ...feat.map(profFeat)] });
  a.system.level = 6; a.system.heroicLevel = 6;
  if (cls.length) a.system.proficiencies = { weapon: Object.fromEntries(cls.map((g) => [g, true])) };
  if (granted.length) a._unlockGrants = { proficiencies: { weapon: new Set(granted) } };
  return a;
};
const atk = (a, w, c = {}) => Number(P.math.resolveAttackBonus(a, w, null, c)?.total ?? NaN);
const dmg = (a, w, c = {}) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, c));
const mods = (a, w, c = {}) => P.CombatOptionResolver.collectAttackModifiers(a, w, c);

const out = [];
const check = (state, label0, fn) => { const label = `[${state}] ${label0}`; try { fn(); out.push(`ok   ${label}`); } catch (e) { out.push(`FAIL ${label}: ${String(e.message).split('\n')[0]}`); } };

for (const [state, feat] of [['pack', P.packFeat('Sport Hunter')], ['hook-normalized', liveFeat]]) {
  const SH = (o) => actor({ sh: feat, ...o });
  const base = (o) => actor(o);
  check(state, 'all four declarations carry requiresProficientWeapon', () => {
    const r = feat.system.abilityMeta.rules; assert.equal(r.length, 4); assert.ok(r.every((x) => x.requiresProficientWeapon === true));
  });
  // each benefit applies exactly once when proficient (feat-granted / class-granted / other grant)
  const PB = { rangeBand: 'point-blank' };
  check(state, 'feat-granted pistol proficiency: slugthrower pistol point-blank +1 die, once', () => {
    const a = SH({ feat: ['Pistols'] });
    assert.equal(mods(a, SP, PB).damageExtraWeaponDice, 1);
    assert.notEqual(dmg(a, SP, PB), dmg(base({ feat: ['Pistols'] }), SP, PB));
  });
  check(state, 'class-granted rifle proficiency: slugthrower rifle d8 -> d12 (two die steps), once', () => {
    const a = SH({ cls: ['rifles'] });
    assert.equal(mods(a, SR).damageDieStepIncreases, 2);
    assert.notEqual(dmg(a, SR), dmg(base({ cls: ['rifles'] }), SR));
  });
  check(state, 'other authorized grant (unlock grant): sporting blaster pistol rerolls weapon-die 1s', () => {
    assert.deepEqual(mods(SH({ granted: ['pistols'] }), BP_S).flags.weaponDiceRerollValues, [1]);
  });
  check(state, 'proficient sporting blaster rifle: +1 attack when aiming, exactly once', () => {
    const a = SH({ cls: ['rifles'] });
    assert.equal(atk(a, BR_S, { aim: true }), atk(base({ cls: ['rifles'] }), BR_S, { aim: true }) + 1);
    assert.equal(atk(a, BR_S, {}), atk(base({ cls: ['rifles'] }), BR_S, {}));
  });
  // per weapon: proficient pistol, unproficient rifle
  check(state, 'pistol proficiency only: pistol benefits apply, rifle benefits do not', () => {
    const a = SH({ cls: ['pistols'] });
    assert.equal(mods(a, SP, PB).damageExtraWeaponDice, 1);
    assert.deepEqual(mods(a, BP_S).flags.weaponDiceRerollValues, [1]);
    assert.equal(mods(a, SR).damageDieStepIncreases, 0);
    assert.equal(atk(a, BR_S, { aim: true }), atk(base({ cls: ['pistols'] }), BR_S, { aim: true }));
  });
  check(state, 'an unproficient weapon receives none of the four benefits and still attacks (normal -5)', () => {
    const a = SH({});
    assert.equal(mods(a, SP, PB).damageExtraWeaponDice, 0);
    assert.equal(mods(a, SR).damageDieStepIncreases, 0);
    assert.ok(!(mods(a, BP_S).flags.weaponDiceRerollValues ?? []).length);
    assert.equal(atk(a, BR_S, { aim: true }), atk(base({}), BR_S, { aim: true }));
    assert.ok(Number.isFinite(atk(a, SR)), 'the attack itself is not prevented');
  });
  check(state, 'gaining rifle proficiency later enables the rifle benefits without re-selecting the feat', () => {
    assert.equal(mods(SH({ cls: ['pistols'] }), SR).damageDieStepIncreases, 0);
    assert.equal(mods(SH({ cls: ['pistols', 'rifles'] }), SR).damageDieStepIncreases, 2);
  });
  check(state, 'a legacy / unresolvable weapon identity is never assumed proficient', () => {
    const legacy = { ...P.ranged({ weaponGroup: 'slugthrower-rifle', proficiency: 'rifles', damage: '2d8' }), name: 'Slugthrower Rifle' };
    assert.equal(mods(SH({ cls: ['rifles'] }), legacy).damageDieStepIncreases, 0);
  });
  check(state, 'not Sport Hunter weapons: unchanged', () => {
    const a = SH({ cls: ['pistols'] });
    assert.deepEqual(mods(a, BP, PB).damageExtraWeaponDice, 0);
  });
}
// rules that declare no proficiency requirement are untouched. Riflemaster itself now declares the gate (second AMEND-11 acceptance case,
// tests/feat-f08-riflemaster-proficiency.test.mjs), so the unrelated-rule regression uses a Riflemaster clone with the flag stripped.
check('regression', 'a rule without requiresProficientWeapon still applies without proficiency', () => {
  const HBR = canon('weapon-heavy-blaster-rifle', 'Heavy Blaster Rifle');
  const rm = P.packFeat('Riflemaster');
  assert.ok(rm.system.abilityMeta.rules.every((r) => r.requiresProficientWeapon === true), 'Riflemaster declares the gate');
  assert.equal(mods(actor({ sh: rm }), HBR).damageDieStepIncreases ?? 0, 0, 'gated Riflemaster: no benefit without proficiency');
  const ungated = JSON.parse(JSON.stringify(rm)); for (const r of ungated.system.abilityMeta.rules) delete r.requiresProficientWeapon;
  assert.equal(mods(actor({ sh: ungated }), HBR).damageDieStepIncreases, 1);
});
console.log(out.join('\n'));
assert.ok(!out.some((l) => l.startsWith('FAIL')), 'Sport Hunter proficiency-gate probes failed');
console.log('feat-f08-sport-hunter OK');
