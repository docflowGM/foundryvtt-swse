// P5C-RATCHET-AMEND-31 (FC-028/FC-144, droid draft C, first slice): operations that depend on the actor's size refuse (or cannot qualify)
// when no size is recorded; they never assume Medium and never substitute a zero modifier. Production modules, no mocks of the readers.
await import('./helpers/foundry-shim/preload.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';

const ui = { notifications: { warn: (m) => (globalThis.__warns ??= []).push(String(m)), info() {}, error() {} } };
globalThis.ui = ui;
const { resolveActorSizeOrNull } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-stat-rules.js');
const { GrappleLegalityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/grapple-legality-engine.js');
const { buildVirtualUnarmedWeapon, buildUnarmedAttackContext, getUnarmedDamage } = await import('/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js');
const { isLightWeaponForActor } = await import('/systems/foundryvtt-swse/scripts/items/weapon-branch-resolver.js');
const { isTwoHandedWeapon } = await import('/systems/foundryvtt-swse/scripts/combat/utils/combat-utils.js');
import fs from 'node:fs';
const { DROID_SIZE_UNRESOLVED_NOTICE } = await import('/systems/foundryvtt-swse/scripts/domain/droids/droid-size-presentation.js');

const actor = (id, system = {}, extra = {}) => ({ id, name: id, type: 'npc', system, items: [], ...extra });

test('resolveActorSizeOrNull: published sizes only, never a default', () => {
  assert.equal(resolveActorSizeOrNull(actor('a', {})), null);
  assert.equal(resolveActorSizeOrNull(actor('a', { size: '' })), null);
  assert.equal(resolveActorSizeOrNull(actor('a', { size: 'gigantic' })), null);
  assert.equal(resolveActorSizeOrNull(actor('a', { size: 'Medium' })), 'medium');
  assert.equal(resolveActorSizeOrNull(actor('a', { size: '', droidSystems: { size: 'large' } })), 'large');
  assert.equal(resolveActorSizeOrNull(actor('a', { traits: { size: 'small' } })), 'small');
  assert.equal(resolveActorSizeOrNull(null), null);
});

test('grapple legality: an unresolved size on either side is a hard refusal with the Size Unresolved reason; sized pairs are unchanged', () => {
  const sized = actor('s', { size: 'medium' });
  const blank = actor('b', {});
  for (const [a, t] of [[blank, sized], [sized, blank], [blank, actor('b2', {})]]) {
    for (const r of [GrappleLegalityEngine.validateInitiate(a, t, { requiresReach: false }), GrappleLegalityEngine.validateExistingGrapple(a, t, {})]) {
      assert.equal(r.allowed, false, 'refused');
      assert.equal(r.hard, true);
      assert.ok(r.reason.includes(DROID_SIZE_UNRESOLVED_NOTICE), r.reason);
    }
  }
  const ok = GrappleLegalityEngine.validateSize(sized, actor('t', { size: 'large' }), {});
  assert.equal(ok.allowed, true);
  assert.equal(GrappleLegalityEngine.validateSize(sized, actor('h', { size: 'huge' }), {}).allowed, false, 'too-large rule unchanged');
  assert.equal(GrappleLegalityEngine.sizeDelta(blank, sized), null);
  assert.equal(GrappleLegalityEngine.sizeDelta(sized, actor('t', { size: 'large' })), 1);
});

test('unarmed strike: no recorded size builds no weapon and invents no damage; a sized actor is unchanged', () => {
  const blank = actor('b', {});
  assert.equal(getUnarmedDamage(blank), null);
  assert.equal(buildVirtualUnarmedWeapon(blank), null);
  assert.equal(buildUnarmedAttackContext(blank), null);
  const med = buildVirtualUnarmedWeapon(actor('m', { size: 'medium' }));
  assert.ok(med, 'sized actor still gets the strike');
  assert.equal(med.system.damage, '1d4');
  assert.equal(buildVirtualUnarmedWeapon(actor('t', { size: 'small' })).system.damage, getUnarmedDamage(actor('t', { size: 'small' })));
  assert.ok(getUnarmedDamage(actor('t', { size: 'small' })));
});

test('light weapon: with no recorded wielder size the size comparison is not made (never Medium)', () => {
  const small = { name: 'Odd Blade', system: { size: 'small' } };
  assert.equal(isLightWeaponForActor(small, actor('m', { size: 'medium' })), true, 'sized wielder unchanged');
  assert.equal(isLightWeaponForActor(small, actor('b', {})), false, 'unknown wielder size cannot qualify a weapon as light by size');
});

test('two-handed by size: with no recorded wielder size no size comparison is made (never Medium)', () => {
  const big = { name: 'Odd Blade', system: { size: 'large' } };
  assert.equal(isTwoHandedWeapon(big, actor('s', { size: 'small' })), true, 'sized wielder unchanged');
  assert.equal(isTwoHandedWeapon(big, actor('b', {})), false, 'unknown wielder size: not decided by size');
});

test('flanking house rule (static): reads the strict size reader, no Medium default, unknown never "the same size"', () => {
  // houserule-flanking.js has no runtime importer (the architecture census lists it as an unreferenced module), so importing it from a test would
  // change its census class and trip the architecture ratchet. The behavior is therefore asserted on its source.
  const src = fs.readFileSync(new URL('../scripts/houserules/houserule-flanking.js', import.meta.url), 'utf8');
  assert.match(src, /resolveActorSizeOrNull\(target\.actor\)/);
  assert.match(src, /size1 !== null && size1 === size2/);
  assert.ok(!/traits\?\.size \|\| 'medium'/.test(src), 'no Medium default left');
  assert.match(src, /DROID_SIZE_UNRESOLVED_NOTICE/);
});

test('damage threshold: an unsized creature gets no automatic threshold check or condition-track shift; sized creatures are unchanged', async () => {
  globalThis.Hooks ??= { on() {}, once() {}, callAll() {} };
  const { ThresholdEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/threshold-engine.js');
  const mk = (size) => actor('t', { ...(size ? { size } : {}), derived: { damageThreshold: 15 }, conditionTrack: { current: 0 } });
  globalThis.__warns = [];
  const blank = ThresholdEngine.evaluateThreshold({ target: mk(null), damage: 200 });
  assert.equal(blank.sizeUnresolved, true);
  assert.equal(blank.thresholdExceeded, false);
  assert.equal(blank.ctShifts.length, 0);
  assert.ok(globalThis.__warns.some((w) => w.includes(DROID_SIZE_UNRESOLVED_NOTICE)));
  const sized = ThresholdEngine.evaluateThreshold({ target: mk('medium'), damage: 20 });
  assert.notEqual(sized.sizeUnresolved, true);
  assert.equal(sized.thresholdExceeded, true);
  assert.ok(sized.ctShifts.length > 0);
});
