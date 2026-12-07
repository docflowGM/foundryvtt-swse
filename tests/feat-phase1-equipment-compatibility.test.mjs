// Phase 5C equipment compatibility, Phase 1 (owner directive 2026-12-07): reviewed feats whose printed rule depends on weapon form or
// armor are exercised through the V2 equipment authorities they actually consume, with canonical weapons (stamped identity under a
// deliberately wrong name), legacy embedded items, and armor in each equip/category state. Findings matrix:
// docs/audits/feat-equipment-compatibility-phase1.md.
import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { resolveArmorUsageEffects } = await import('/systems/foundryvtt-swse/scripts/engine/effects/armor-usage-resolver.js');

const canon = (key) => ({ id: `c-${key}`, name: 'Renamed Thing', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: {} });
const C = {
  vibroblade: canon('weapon-vibroblade'), lightsaber: canon('weapon-lightsaber'), knife: canon('unmapped::Knife'),
  pistol: canon('weapon-blaster-pistol'), rifle: canon('weapon-blaster-rifle'), heavy: canon('weapon-heavy-repeating-blaster'), grenade: canon('weapon-frag-grenade'),
};
// Legacy embedded items (no canonical identity): classification falls back to the legacy category/subcategory fields.
const L = {
  melee: P.melee(), ranged: P.ranged(), heavy: P.ranged({ weaponGroup: 'heavy weapons' }),
  unarmed: { ...P.melee({ unarmed: true, proficiency: 'unarmed', damage: '1d4' }), id: 'unarmed', name: 'Unarmed' },
};
const sel = (o) => (o ? { combatOptions: { [o]: 1 }, attackOptions: { [o]: 1 } } : {});
const actor = (feats, items = []) => { const a = P.makeActor({ feats: feats.map((n) => P.packFeat(n)) }); for (const i of items) a.items.push(i); a.system.level = 6; return a; };
const offered = (a, w, ctx, test) => P.CombatOptionResolver.summarizeAttackOptions(a, w, ctx).some(test);
const byId = (id) => (o) => o.id === id;

// Weapon form: melee-only options (Powerful Charge, Swarm, Attack Combo (Melee)) follow the SELECTED canonical form, not the name.
{
  const a = actor(['Powerful Charge']); const ctx = { charge: true, ...sel('powerfulCharge') };
  for (const w of [C.vibroblade, C.lightsaber, L.melee, L.unarmed]) assert.equal(offered(a, w, ctx, byId('powerfulCharge')), true, `Powerful Charge offered for melee ${w.id}`);
  for (const w of [C.pistol, C.rifle, C.grenade, L.ranged]) assert.equal(offered(a, w, ctx, byId('powerfulCharge')), false, `Powerful Charge withheld for ranged ${w.id}`);
  const s = actor(['Swarm']);
  assert.equal(offered(s, C.lightsaber, sel('swarm'), byId('swarm')), true, 'Swarm: canonical lightsaber is melee');
  assert.equal(offered(s, C.rifle, sel('swarm'), byId('swarm')), false, 'Swarm: canonical blaster rifle is ranged');
  const combo = actor(['Attack Combo (Melee)']); const isCombo = (o) => /attack combo/i.test(`${o.label ?? ''} ${o.sourceName ?? ''}`);
  assert.equal(offered(combo, L.unarmed, {}, isCombo), true, 'Attack Combo (Melee): unarmed counts as melee');
  assert.equal(offered(combo, C.pistol, {}, isCombo), false, 'Attack Combo (Melee): not for a canonical pistol');
}
// Ranged-only and weapon-property options: Opportunistic Shooter (ranged AoO), Spray Shot (autofire), Zero Range (not heavy weapons).
{
  const o = actor(['Opportunistic Shooter']); const aoo = { opportunityAttack: true, ...sel('opportunisticShooter') };
  assert.equal(offered(o, C.pistol, aoo, byId('opportunisticShooter')), true, 'Opportunistic Shooter: canonical pistol AoO');
  assert.equal(offered(o, C.vibroblade, aoo, byId('opportunisticShooter')), false, 'Opportunistic Shooter: not melee');
  const sp = actor(['Spray Shot']);
  assert.equal(offered(sp, C.rifle, sel('sprayShot'), byId('sprayShot')), true, 'Spray Shot: canonical blaster rifle is autofire-capable');
  assert.equal(offered(sp, C.pistol, sel('sprayShot'), byId('sprayShot')), false, 'Spray Shot: canonical blaster pistol has no autofire');
  const z = actor(['Zero Range']); const adj = { rangeBand: 'adjacent', ...sel('zeroRange') };
  assert.equal(offered(z, C.pistol, adj, byId('zeroRange')), true, 'Zero Range: canonical pistol adjacent');
  assert.equal(offered(z, C.heavy, adj, byId('zeroRange')), false, 'Zero Range: canonical heavy repeating blaster excluded (heavy weapon)');
  assert.equal(offered(z, L.heavy, adj, byId('zeroRange')), false, 'Zero Range: legacy heavy weapon excluded');
}
// K'thri Training: unarmed only, from the V2 unarmed authority; a canonical knife or vibroblade never qualifies.
{
  const k = actor(['K\'thri Training']); const ctx = sel('kthriSwiftUnarmedAttack');
  assert.equal(offered(k, L.unarmed, ctx, byId('kthriSwiftUnarmedAttack')), true, 'K\'thri: unarmed');
  for (const w of [C.knife, C.vibroblade, L.melee]) assert.equal(offered(k, w, ctx, byId('kthriSwiftUnarmedAttack')), false, `K'thri: not ${w.id}`);
}
// Armor category and equip state through the V2 authority (resolveArmorUsageEffects -> resolveArmorData / isArmorItemEquipped),
// including legacy equip shapes. K'thri's light-or-no-armor clause is TABLE-TRACKED (MANUAL_CONTEXT_ACCEPTED): the option must be
// offered identically in every armor state, so nothing implies an armor check that does not happen.
{
  const armor = (type, equip) => ({ id: `arm-${type}`, name: 'Renamed Armor', type: 'armor', flags: equip.flag ? { 'foundryvtt-swse': { equipped: true } } : {}, system: { armorType: type, defenseBonus: 4, ...equip.system } });
  const states = [
    ['none', [], null],
    ['light (system.equipped)', [armor('light', { system: { equipped: true } })], 'light'],
    ['medium (legacy system.isEquipped)', [armor('medium', { system: { isEquipped: true } })], 'medium'],
    ['heavy (legacy flag equipped)', [armor('heavy', { flag: true })], 'heavy'],
    ['heavy carried, not equipped', [armor('heavy', { system: { equipped: false } })], null],
  ];
  for (const [label, items, expected] of states) {
    const a = actor(['K\'thri Training'], items);
    assert.equal(resolveArmorUsageEffects(a).bodyArmor?.armorType ?? null, expected, `armor authority: ${label}`);
    assert.equal(offered(a, L.unarmed, sel('kthriSwiftUnarmedAttack'), byId('kthriSwiftUnarmedAttack')), true, `K'thri offered regardless of armor (table-tracked): ${label}`);
  }
}
// Identity-keyed gates (Pistoleer, Riflemaster, Disabler): canonical identity is exact. KNOWN DEFECT ECG-023 (legacy items only): the
// legacy text fallback matches by substring, so a legacy "Heavy Blaster Pistol" satisfies Pistoleer's "blaster pistol" gate. Pinned so a
// fix is noticed; flip this assertion when ECG-023 is resolved.
{
  const G = await import('/systems/foundryvtt-swse/scripts/engine/combat/weapon-target-gate-classifiers.js');
  assert.equal(G.weaponMatchesText(canon('weapon-blaster-pistol'), ['blaster pistol'], {}), true, 'canonical blaster pistol matches');
  assert.equal(G.weaponMatchesText(canon('weapon-heavy-blaster-pistol'), ['blaster pistol'], {}), false, 'canonical heavy blaster pistol is not a blaster pistol');
  const legacyHeavy = { id: 'hb', name: 'Heavy Blaster Pistol', type: 'weapon', flags: {}, system: { weaponCategory: 'ranged' } };
  assert.equal(G.weaponMatchesText(legacyHeavy, ['blaster pistol'], {}), true, 'ECG-023 (pinned defect): legacy substring over-match');
}
console.log('feat-phase1-equipment-compatibility: OK');
