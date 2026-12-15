// F08 / P5C-RATCHET-AMEND-11 second acceptance case: Riflemaster (Galaxy at War p.25) prints "Proficient with weapon used".
// All four benefits (blaster carbine autofire brace, blaster rifle Accurate, heavy blaster rifle d10 -> d12, light repeating blaster Medium)
// must apply only to a weapon the actor is proficient with (any canonical source), exactly once; the normal attack is never prevented.
// Runs through the REAL CombatOptionResolver + Riflemaster middleware + combat-roll-math with CANONICAL weapons and the shared
// actorProficientWithWeapon predicate (weapon-runtime proficiency authority).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { liveRulesByName } from './helpers/feat-live-simulation.mjs';
const root = new URL('../', import.meta.url).pathname;
const LIVE = await liveRulesByName(root, ['Riflemaster']);
const P = await import('./helpers/feat-v2-probes.mjs');
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { registerRiflemasterRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/riflemaster-runtime-patches.js');
registerRiflemasterRuntimePatches();
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };

const canon = (key, name) => ({ id: `w-${key}`, name, type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { weaponCategory: 'ranged', attackType: 'ranged' } });
const BC = canon('weapon-blaster-carbine', 'Blaster Carbine');
const BR = canon('weapon-blaster-rifle', 'Blaster Rifle');
const HBR = canon('weapon-heavy-blaster-rifle', 'Heavy Blaster Rifle');
const LRB = canon('weapon-light-repeating-blaster', 'Light Repeating Blaster');
const profFeat = (g) => ({ name: `Weapon Proficiency (${g})`, system: {}, flags: {} });
const liveFeat = P.packFeat('Riflemaster'); liveFeat.system.abilityMeta.rules = JSON.parse(JSON.stringify(LIVE.Riflemaster));
// all four Riflemaster weapons are in the canonical registry's Rifle group (selector weapon-proficiency:rifles)
const actor = ({ rm = null, feat = [], cls = [], granted = [] } = {}) => {
  const a = P.makeActor({ feats: [...(rm ? [rm] : []), ...feat.map(profFeat)] });
  a.system.level = 6; a.system.heroicLevel = 6;
  if (cls.length) a.system.proficiencies = { weapon: Object.fromEntries(cls.map((g) => [g, true])) };
  if (granted.length) a._unlockGrants = { proficiencies: { weapon: new Set(granted) } };
  return a;
};
const dmg = (a, w, c = {}) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, c));
const mods = (a, w, c = {}) => P.CombatOptionResolver.collectAttackModifiers(a, w, c);
const accurate = (r) => JSON.stringify(r).includes('Riflemaster: Blaster Rifle gains Accurate');

const out = [];
const check = (state, label0, fn) => { const label = `[${state}] ${label0}`; try { fn(); out.push(`ok   ${label}`); } catch (e) { out.push(`FAIL ${label}: ${String(e.message).split('\n')[0]}`); } };
// data parity: printed prerequisite restored everywhere; the declarative damage rule declares the gate
check('data', 'printed prerequisite "Proficient with weapon used" in canonical record, static authority and pack', () => {
  const pack = P.packFeat('Riflemaster');
  assert.equal(pack.system.prerequisites, 'Proficient with weapon used');
  const auth = fs.readFileSync(new URL('../scripts/data/authority/feat-prerequisite-authority.js', import.meta.url), 'utf8');
  assert.match(auth, /"riflemaster": \{\s*"name": "Riflemaster",\s*"prerequisite": "Proficient with weapon used"/);
  const line = fs.readFileSync(new URL('../data/canonical/feats.json', import.meta.url), 'utf8').split('\n').find((l) => l.includes('"22d0f64aa8ac99df"') && l.includes('"legacySystemCapture"'));
  assert.ok(line && !/Weapon Proficiency \(Rifles\)<\/p>|"prerequisite":"Weapon Proficiency \(Rifles\)"/.test(line), 'canonical record still stores Weapon Proficiency (Rifles)');
});

for (const [state, feat] of [['pack', P.packFeat('Riflemaster')], ['hook-normalized', liveFeat]]) {
  const RM = (o) => actor({ rm: feat, ...o });
  const base = (o) => actor(o);
  const rules = feat.system.abilityMeta.rules;
  check(state, 'every Riflemaster weapon rule declares requiresProficientWeapon', () => {
    assert.ok(rules.length >= 1 && rules.every((r) => r.requiresProficientWeapon === true));
  });
  // proficient (class-granted, feat-granted, unlock-granted): each benefit applies exactly once
  const all = ['rifles'];
  const sources = { class: { cls: all }, feat: { feat: all.map((g) => g.replace(/^./, (c) => c.toUpperCase())) }, granted: { granted: all } };
  for (const [src, o] of Object.entries(sources)) {
    check(state, `${src}-granted proficiency: heavy blaster rifle d10 -> d12 exactly one step`, () => {
      assert.equal(mods(RM(o), HBR).damageDieStepIncreases, 1);
    });
    if (state === 'hook-normalized') {
      check(state, `${src}-granted proficiency: carbine brace, light repeating blaster Medium, blaster rifle Accurate (middleware)`, () => {
        assert.equal(mods(RM(o), BC).flags?.braceAutofireAllowed, true);
        assert.equal(mods(RM(o), LRB).flags?.effectiveWeaponSize, 'medium');
        assert.ok(accurate(mods(RM(o), BR)), 'blaster rifle not Accurate');
      });
    }
  }
  // unproficient: no benefit, attack still resolvable
  check(state, 'unproficient with every weapon: none of the four benefits', () => {
    const a = RM({});
    assert.equal(mods(a, HBR).damageDieStepIncreases ?? 0, 0);
    assert.notEqual(mods(a, BC).flags?.braceAutofireAllowed, true);
    assert.notEqual(mods(a, LRB).flags?.effectiveWeaponSize, 'medium');
    assert.ok(!accurate(mods(a, BR)));
    assert.equal(dmg(a, HBR), dmg(base({}), HBR));
    assert.ok(Number.isFinite(Number(P.math.resolveAttackBonus(a, HBR, null, {})?.total)), 'attack must stay resolvable');
  });
  // proficient with a different group (pistols) only: no benefit for any of the four rifle-group weapons
  check(state, 'pistol-proficient but not rifle-proficient: no Riflemaster benefit', () => {
    const a = RM({ cls: ['pistols'] });
    assert.equal(mods(a, HBR).damageDieStepIncreases ?? 0, 0);
    assert.notEqual(mods(a, BC).flags?.braceAutofireAllowed, true);
    assert.notEqual(mods(a, LRB).flags?.effectiveWeaponSize, 'medium');
    assert.ok(!accurate(mods(a, BR)));
  });
  // later proficiency enables the benefit without re-selecting the feat
  check(state, 'proficiency gained later enables the benefit', () => {
    const a = RM({}); assert.equal(mods(a, HBR).damageDieStepIncreases ?? 0, 0);
    a.system.proficiencies = { weapon: Object.fromEntries(all.map((g) => [g, true])) };
    assert.equal(mods(a, HBR).damageDieStepIncreases, 1);
  });
  // legacy / unresolvable weapons never get the benefit
  check(state, 'legacy weapon identity gets no Riflemaster benefit even if the actor is rifle-proficient', () => {
    const legacy = { ...P.ranged({ proficiency: 'rifles', damage: '3d10' }), name: 'Heavy Blaster Rifle' };
    assert.equal(mods(RM({ cls: all }), legacy).damageDieStepIncreases ?? 0, 0);
  });
}
console.log(out.join('\n'));
assert.ok(!out.some((l) => l.startsWith('FAIL')), 'Riflemaster proficiency-gate probes failed');
