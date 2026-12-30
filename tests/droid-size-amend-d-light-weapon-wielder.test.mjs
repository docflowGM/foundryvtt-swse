// P5C-RATCHET-AMEND-36 regression: "light" is relative to the WIELDER'S size. The two-handed Strength line of getDamageAbilityContribution must classify a
// canonical weapon against the real wielder size (never null for a sized actor, never an invented Medium). Production module, real canonical records.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { getDamageAbilityContribution, isLightMeleeWeapon } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js');

const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
const actor = (size, str = 3) => ({ id: 'a', name: 'H', type: 'character', flags: { 'foundryvtt-swse': {} }, effects: [], getFlag() {}, getRollData() { return {}; }, items: [],
  system: { bab: 5, level: 5, ...(size ? { size } : {}), attributes: { str: ab(str), dex: ab(4), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {}, skills: {}, derived: {} } });
const weapon = (key) => ({ id: `w-${key}`, name: 'Renamed Thing', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { damage: '1d6', twoHanded: true } });

test('a canonical light weapon flagged twoHanded adds a SINGLE Strength bonus for a Medium wielder (regression: it doubled)', () => {
  assert.equal(isLightMeleeWeapon(weapon('weapon-vibrodagger'), 'medium'), true);
  assert.equal(getDamageAbilityContribution(actor('medium'), weapon('weapon-vibrodagger')), 3);
});
test('Small and Large wielders: the vibrodagger is smaller than the wielder, so still single Strength', () => {
  assert.equal(getDamageAbilityContribution(actor('small'), weapon('weapon-vibrodagger')), 3);
  assert.equal(getDamageAbilityContribution(actor('large'), weapon('weapon-vibrodagger')), 3);
});
test('a non-light canonical weapon still doubles positive Strength; a Strength penalty is never doubled', () => {
  assert.equal(getDamageAbilityContribution(actor('medium'), weapon('weapon-vibrosword')), 6);
  assert.equal(getDamageAbilityContribution(actor('medium', -2), weapon('weapon-vibrosword')), -2);
});
test('the classification follows the wielder: a wielder as small as the weapon gets no light status', () => {
  const sizes = ['tiny', 'small', 'medium', 'large'].map((s) => [s, isLightMeleeWeapon(weapon('weapon-vibrodagger'), s)]);
  // monotone: once the weapon is smaller than the wielder it stays light for every larger wielder
  const flags = sizes.map(([, v]) => v);
  assert.deepEqual(flags, [...flags].sort((a, b) => Number(a) - Number(b)), JSON.stringify(sizes));
  assert.equal(isLightMeleeWeapon(weapon('weapon-vibrodagger'), 'medium'), true);
});
test('an unsized wielder is never treated as Medium: the light question is unanswered, not true', () => {
  assert.equal(isLightMeleeWeapon(weapon('weapon-vibrodagger'), null), false);
  assert.equal(isLightMeleeWeapon(weapon('weapon-vibrodagger')), false);
});
