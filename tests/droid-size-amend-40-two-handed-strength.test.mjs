// P5C-RATCHET-AMEND-40 (FC-028/FC-144, droid size, damage stop): a two-handed melee attack by a wielder with NO recorded size, with positive Strength, on a weapon whose
// light status changes with size, has no automatic damage total. The ability term is null, `unresolved` names the GM's question, and the damage rollers refuse.
// Weapons whose status does not depend on size, forgone doubling and Strength penalties resolve normally. Production modules, real canonical records.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const warns = [];
globalThis.ui = { notifications: { warn: (m) => warns.push(String(m)), info() {}, error() {} } };
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { getDamageAbilityContribution, getDamageAbilityResolution } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js');
const { resolveDamageComposition } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js');
const { rollDamage } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/damage.js');

const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
const actor = (size, str = 3) => ({ id: 'a', name: 'H', type: 'character', flags: { 'foundryvtt-swse': {} }, effects: [], getFlag() {}, getRollData() { return {}; }, items: [],
  system: { bab: 5, level: 5, ...(size ? { size } : {}), attributes: { str: ab(str), dex: ab(4), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {}, skills: {}, derived: {} } });
const canon = (key, system = {}) => ({ id: `w-${key}`, name: 'Renamed Thing', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { damage: '1d6', ...system } });
const legacy = (system) => ({ id: 'l', name: 'Homebrew Maul', type: 'weapon', flags: {}, system: { damage: '2d6', weaponCategory: 'melee', twoHanded: true, ...system } });
const handsCtx = (key) => ({ weaponForm: { identityKey: key, profileId: 'primary' }, wieldedHands: 2 });

test('fallback path: unsized wielder + positive Strength + canonical size-dependent weapon = unresolved, NaN, the GM decides', () => {
  const w = canon('weapon-vibrodagger', { twoHanded: true });
  const r = getDamageAbilityResolution(actor(null), w);
  assert.ok(r.unresolved, 'unresolved');
  assert.equal(r.value, null, 'no number');
  assert.throws(() => getDamageAbilityContribution(actor(null), w), (e) => e.code === 'SIZE_UNRESOLVED' && e.unresolved.singleStrength === 3, 'the number API throws, never NaN');
  assert.equal(r.unresolved.singleStrength, 3);
  assert.equal(r.unresolved.doubledStrength, 6);
  assert.match(r.unresolved.gmDecides[0], /light weapon/);
});
test('hands path (AMEND-31): the same stop for a canonical form wielded with two hands; a sized wielder is unchanged', () => {
  const w = canon('weapon-vibrodagger');
  const r = getDamageAbilityResolution(actor(null), w, handsCtx('weapon-vibrodagger'));
  assert.ok(r.unresolved && r.value === null);
  assert.equal(getDamageAbilityContribution(actor('medium'), w, handsCtx('weapon-vibrodagger')), 3, 'sized Medium: light dagger, single Strength');
  assert.equal(getDamageAbilityContribution(actor('medium'), canon('weapon-vibrosword'), { weaponForm: { identityKey: 'weapon-vibrosword', profileId: 'melee' }, wieldedHands: 2 }), 6, 'sized Medium: doubled');
});
test('resolves normally: sized wielders, Strength penalties and zero, size-independent (legacy) weapons, one-handed use', () => {
  const v = canon('weapon-vibrodagger', { twoHanded: true });
  assert.equal(getDamageAbilityContribution(actor('medium'), v), 3);
  assert.equal(getDamageAbilityContribution(actor('small'), v), 3);
  assert.equal(getDamageAbilityContribution(actor(null, -2), v), -2, 'a penalty is never doubled and needs no size');
  assert.equal(getDamageAbilityContribution(actor(null, 0), v), 0);
  assert.equal(getDamageAbilityContribution(actor(null), legacy({})), 6, 'legacy non-light weapon: status does not depend on size');
  assert.equal(getDamageAbilityContribution(actor(null), legacy({ light: true })), 3, 'flagged light: single');
  assert.equal(getDamageAbilityContribution(actor(null), canon('weapon-vibrodagger', { twoHanded: false })), 3, 'one-handed');
  assert.equal(getDamageAbilityResolution(actor(null), legacy({})).unresolved, null);
});
test('resolveDamageComposition carries the open question; a sized actor carries none', () => {
  const w = canon('weapon-vibrodagger', { twoHanded: true });
  assert.ok(resolveDamageComposition(actor(null), w, { weaponForm: { identityKey: 'weapon-vibrodagger', profileId: 'primary' } }).abilityUnresolved);
  assert.equal(resolveDamageComposition(actor('medium'), w, { weaponForm: { identityKey: 'weapon-vibrodagger', profileId: 'primary' } }).abilityUnresolved, null);
});
test('rollDamage refuses an unsettled ability term: no roll, a GM warning that names the question', async () => {
  warns.length = 0;
  let rolled = 0;
  globalThis.SWSE = { ...(globalThis.SWSE ?? {}), RollEngine: { safeRoll: async () => { rolled++; return { total: 7 }; } } };
  const w = canon('weapon-vibrodagger', { twoHanded: true });
  const out = await rollDamage(actor(null), w, { weaponForm: { identityKey: 'weapon-vibrodagger', profileId: 'primary' } });
  assert.equal(out, null);
  assert.equal(rolled, 0, 'nothing rolled');
  assert.ok(warns.some((m) => m.includes('GM adjudicates') && m.includes('light weapon')), warns.join('|'));
});
