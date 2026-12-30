// P5C-RATCHET-AMEND-40 follow-up (independent review of PR 1364): an unsettled damage term is an EXPLICIT result, never NaN or zero, at every consumer:
// the bonus resolver, the deprecated number wrapper and its three callers, the formula builder, the tooltip, the loadout preview, and a refused autofire/burst roll.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry ??= {}; globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {} };
const warns = [];
globalThis.ui = { notifications: { warn: (m) => warns.push(String(m)), info() {}, error() {} } };
globalThis.Hooks = { callAll() {}, on() {}, once() {} };
globalThis.ChatMessage = { getSpeaker: () => ({}), create: async () => ({}) };
globalThis.game = { combat: null, user: { targets: { first: () => null } }, settings: { get: () => false } };
const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const F = await import('./helpers/ready-weapon-fixture.mjs'); await F.installReadinessEnvironment();
const { resolveDamageBonus, resolveDamageComposition, buildDamageFormula } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js');
const { computeDamageBonus } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-utils.js');
const { WeaponTooltip } = await import('/systems/foundryvtt-swse/scripts/ui/weapon-tooltip.js');
const { buildWeaponLoadoutPreview, PREVIEW_STATUS } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/loadout-preview.js');
const { SWSERoll } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/enhanced-rolls.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const { RollEngine } = await import('/systems/foundryvtt-swse/scripts/engine/roll-engine.js');
const { AmmoSystem } = await import('/systems/foundryvtt-swse/scripts/engine/inventory/ammo-system.js');
const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');

const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
const col = (l) => { const a = [...l]; a.get = (id) => a.find((i) => i.id === id); return a; };
const hero = (size, items = []) => { const a = F.actorOf(items); a.system = { species: 'Human', ...(size ? { size } : {}), bab: 5, level: 5, attributes: { str: ab(3), dex: ab(4), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {}, skills: {}, derived: {}, forcePoints: { value: 1, max: 5 } }; return a; };
const canon = (key, system = {}) => ({ id: `w-${key}`, name: 'Renamed Thing', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: key } } }, system: { damage: '1d6', twoHanded: true, ...system } });
const form = { weaponForm: { identityKey: 'weapon-vibrodagger', profileId: 'primary' } };
const dagger = () => canon('weapon-vibrodagger');

test('resolveDamageBonus: an unsettled term has a null total and an unresolved result, never NaN or a number', () => {
  const r = resolveDamageBonus(hero(null), dagger(), form);
  assert.equal(r.total, null);
  assert.ok(r.unresolved && r.flags.abilityUnresolved);
  assert.equal(r.components.Ability, null);
  assert.equal(typeof resolveDamageBonus(hero('medium'), dagger(), form).total, 'number');
});
test('computeDamageBonus (deprecated wrapper) throws SIZE_UNRESOLVED instead of returning a number a formula could be built from', () => {
  assert.throws(() => computeDamageBonus(hero(null), dagger(), form), (e) => e.code === 'SIZE_UNRESOLVED' && /Size Unresolved/.test(e.message));
  assert.equal(typeof computeDamageBonus(hero('medium'), dagger(), form), 'number');
});
test('buildDamageFormula refuses an unresolved composition (its `|| 0` would otherwise read it as zero)', () => {
  const comp = resolveDamageComposition(hero(null), dagger(), form);
  assert.ok(comp.abilityUnresolved);
  assert.throws(() => buildDamageFormula(comp), (e) => e.code === 'SIZE_UNRESOLVED');
  assert.equal(typeof buildDamageFormula(resolveDamageComposition(hero('medium'), dagger(), form)), 'string');
});
test('weapon tooltip: Size Unresolved, never "null", NaN or a finished subtotal', () => {
  const actor = hero(null); const w = dagger();
  const body = WeaponTooltip.getDamageBreakdownContent(actor, w);
  const text = JSON.stringify(body);
  assert.match(text, /Size Unresolved/);
  assert.doesNotMatch(text, /NaN|null/);
  const legacy = WeaponTooltip.getDamageBreakdown(actor, w);
  assert.equal(legacy.total, null);
  assert.equal(legacy.subtotal, null);
  assert.ok(legacy.unresolved);
  assert.equal(typeof WeaponTooltip.getAttackBreakdown(actor, w).total, 'number', 'the attack tooltip is unchanged');
});
test('every computeDamageBonus caller handles SIZE_UNRESOLVED (no formula built from an unsettled bonus)', () => {
  for (const f of ['scripts/combat/systems/enhanced-combat-system.js', 'scripts/engine/combat/ui/CombatUIAdapter.js']) {
    const src = fs.readFileSync(f, 'utf8');
    const calls = src.match(/computeDamageBonus\(/g)?.length ?? 0;
    const guarded = src.match(/try \{ dmgBonus = computeDamageBonus\(/g)?.length ?? 0;
    assert.ok(calls > 0 && guarded === calls, `${f}: ${guarded} guarded of ${calls}`);
  }
});

test('loadout preview: an unsettled Strength term is UNRESOLVED (Size Unresolved), not "no ordinary damage" and not established', async () => {
  const w = F.readiedWeapon('w1', { key: 'weapon-vibrodagger', wielded: 'two-handed', appendageIds: ['natural-arm-1', 'natural-arm-2'] });
  const unsized = hero(null, [w]);
  const ownedU = F.ownAndReady(unsized, w);
  delete unsized.system.size;   // the readiness fixture defaults a missing size to medium; this actor must stay unsized
  const pv = await buildWeaponLoadoutPreview(unsized, ownedU);
  assert.equal(pv.calculationStatus, PREVIEW_STATUS.UNRESOLVED, JSON.stringify(pv).slice(0, 300));
  assert.match(pv.explanation, /Size Unresolved/);
  assert.ok(pv.damageFormula == null);
  assert.doesNotMatch(pv.explanation, /No ordinary damage/);
  const sized = hero('medium', [w]);
  const ok = await buildWeaponLoadoutPreview(sized, F.ownAndReady(sized, w));
  assert.notEqual(ok.calculationStatus, PREVIEW_STATUS.UNRESOLVED, 'a sized wielder still gets a formula');
});

test('autofire/burst: a refused damage roll is shown as "Damage not rolled: the GM decides", not "HIT, Full Damage (0)"; the attack and ammunition stand; no Evasion math', async () => {
  const origs = { RE: RollEngine.safeRoll, post: SWSEChat.postRoll, spend: AmmoSystem.spendForWorkflow, econ: ActionEconomyConsumption.spend, consume: AmmoSystem.consumeAmmunition, track: AmmoSystem.isTrackingEnabled, saf: SWSERoll._safeRoll, swse: globalThis.SWSE };
  const posted = []; const consumed = []; const cards = []; const origHtml = SWSEChat.postHTML; SWSEChat.postHTML = async (p) => { cards.push(String(p?.content ?? '')); return {}; };
  const attackStub = async (f) => ({ total: 16, formula: f, dice: [{ results: [{ result: 12 }] }] });
  const refusingDamage = async () => null;
  RollEngine.safeRoll = attackStub; SWSEChat.postRoll = async (p) => { posted.push(p); return {}; };
  AmmoSystem.spendForWorkflow = async () => ({ success: true, spent: false });
  AmmoSystem.isTrackingEnabled = () => true; AmmoSystem.consumeAmmunition = async (a, w, n) => { consumed.push(n); return { success: true, newAmmo: 30, previousAmmo: 40 }; };
  ActionEconomyConsumption.spend = async () => ({ allowed: true, committed: true, rollback: async () => {} });
  SWSERoll._safeRoll = attackStub; globalThis.SWSE = { ...(globalThis.SWSE ?? {}), RollEngine: { safeRoll: refusingDamage } };
  try {
    const arc = F.readiedWeapon('arc1', { key: 'weapon-arc-9965-blaster', wielded: 'one-handed', appendageIds: ['natural-arm-1'], system: { weaponCategory: 'ranged', ammunition: { current: 40, max: 40 } } });
    const A = hero('medium', [arc]);
    const tgt = { id: 't1', name: 'Dummy', type: 'npc', flags: { 'foundryvtt-swse': {} }, effects: [], items: col([]), getFlag() {}, system: { size: 'medium', hp: { value: 30, max: 30 }, conditionTrack: { current: 0 }, derived: { defenses: { reflex: { total: 12 }, fortitude: { total: 12 }, will: { total: 12 } } }, defenses: { reflex: { total: 12 } } } };
    const r = await SWSERoll.rollAutofire(A, F.ownAndReady(A, arc), { targets: [tgt], skipFP: true });
    assert.ok(r?.success, 'the attack stands');
    assert.deepEqual(consumed, [10], 'ammunition is still spent');
    assert.equal(r.targets[0].damageType, 'unresolved');
    assert.equal(r.targets[0].finalDamage, null);
    const html = cards.join('\n');
    assert.match(html, /Damage not rolled: the GM decides/);
    assert.doesNotMatch(html, /Full Damage \(0\)|Half Damage \(0\)|No Damage \(Evasion\)/);
  } finally {
    SWSEChat.postHTML = origHtml;
    RollEngine.safeRoll = origs.RE; SWSEChat.postRoll = origs.post; AmmoSystem.spendForWorkflow = origs.spend; ActionEconomyConsumption.spend = origs.econ; AmmoSystem.consumeAmmunition = origs.consume; AmmoSystem.isTrackingEnabled = origs.track; SWSERoll._safeRoll = origs.saf; globalThis.SWSE = origs.swse;
  }
});
