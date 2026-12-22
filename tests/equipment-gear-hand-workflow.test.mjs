// Gear tab weapon handling: hand assessment, held-means-drawn, plain-language blocks, and the drag / drop contract.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
foundry.applications ??= {}; foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => class extends Base {}, DialogV2: class {} };
const F = await import('./helpers/ready-weapon-fixture.mjs');
await F.installReadinessEnvironment();
const CR = await import('/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js');
const P = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/equipment-workspace-placement.js');
const { checkAttackSourceReadiness } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attack-readiness-gate.js');
const V = P.PLACEMENT_VERDICT; const A1 = 'natural-arm-1'; const A2 = 'natural-arm-2';
const deps = { resolveActionCost: async () => 'move', isLightsaber: async () => false };
const hand = (a, id, slot = A1, others = [A2]) => P.assessHand(a, id, slot, others, { deps });

// a stowed pistol can go in either hand, for the canonical action cost; the two-handed option names both hands
const a = F.actorOf([F.weaponItem('p')]);
for (const [slot, other] of [[A1, A2], [A2, A1]]) {
  const r = await hand(a, 'p', slot, [other]);
  assert.equal(r[0].verdict, V.AVAILABLE); assert.deepEqual(r[0].appendageIds, [slot]); assert.deepEqual(r[0].action, { actionType: 'move', direction: 'draw' });
  assert.deepEqual(r[1].appendageIds, [slot, other]);
}
const rifle = (await hand(F.actorOf([F.weaponItem('r', { key: 'weapon-blaster-rifle' })]), 'r')).find((x) => x.grip === 'two-handed');
assert.equal(rifle.verdict, V.AVAILABLE); assert.deepEqual(rifle.appendageIds, [A1, A2]);

// reasons that are not about the hand are never called "incompatible"
const jammed = F.actorOf([F.weaponItem('p')], { flags: { 'foundryvtt-swse': { equipmentTxn: { schemaVersion: 9 } } } });
assert.ok((await hand(jammed, 'p')).every((x) => x.verdict === V.BLOCKED));
const fresh = F.weaponItem('p'); delete fresh.system.weaponPosture; delete fresh.system.weaponOccupancy;
assert.ok((await hand(F.actorOf([fresh]), 'p')).every((x) => x.verdict === V.SETUP));
const blocker = F.readiedWeapon('q'); const occupied = (await hand(F.actorOf([F.weaponItem('p'), blocker]), 'p'))[0];
assert.equal(occupied.verdict, V.REQUIRES_CHANGE); assert.ok(occupied.blockingItemIds.includes('q'));

// held means drawn: the execution gate, the readiness view and the advice agree; nothing is written
for (const [label, w, ready] of [
  ['held one-handed', F.equippedWeapon('w'), true],
  ['held two-handed', F.equippedWeapon('w', { key: 'weapon-blaster-rifle', appendageIds: [A1, A2] }), true],
  ['readied', F.readiedWeapon('w'), true],
  ['stowed', F.weaponItem('w'), false],
  ['grip contradicts the hands', F.equippedWeapon('w', { wielded: 'two-handed' }), false],
  ['hand that does not exist', F.equippedWeapon('w', { appendageIds: ['natural-arm-9'] }), false],
]) {
  const x = F.actorOf([w]); const before = JSON.stringify([w.system, w.flags]);
  assert.equal(checkAttackSourceReadiness(x, w).ok, ready, label);
  assert.equal(CR.getWeaponReadiness(x, w).ready, ready, label);
  assert.equal(CR.describeAttackBlock(x, w) === null, ready, label);
  assert.equal(JSON.stringify([w.system, w.flags]), before, `${label}: unchanged`);
}
const lost = F.equippedWeapon('w'); const withJournal = F.actorOf([lost], { flags: { 'foundryvtt-swse': { equipmentTxn: { schemaVersion: 9 } } } });
assert.equal(checkAttackSourceReadiness(withJournal, lost).ok, false, 'a held weapon does not bypass the journal gate');
assert.match(CR.describeAttackBlock(F.actorOf([F.weaponItem('w')]), 'w'), /stowed; draw it into a hand/);

// the sheet's document drop stands aside for the Gear drag type BEFORE it stops propagation, so an owned weapon is never acquired again
const sheet = fs.readFileSync(new URL('../scripts/sheets/v2/character-like-sheet.js', import.meta.url), 'utf8');
const listener = sheet.slice(sheet.indexOf('html.addEventListener("drop"'), sheet.indexOf('this._onDrop(e);'));
assert.ok(listener.indexOf('includes(EQW_DRAG_TYPE)) return') > 0 && listener.indexOf('includes(EQW_DRAG_TYPE)) return') < listener.indexOf('stopImmediatePropagation'));
console.log('PASS gear hand workflow');
