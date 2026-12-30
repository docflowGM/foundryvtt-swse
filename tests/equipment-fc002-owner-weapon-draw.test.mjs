import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-002: a player who OWNS an actor draws and stows that actor's own weapons from their own client, through the real InventoryEngine ->
// equipment-state coordinator -> ActorEngine path. Identity is the authenticated game.user + the actor's permission, never a request field.
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry ??= {}; globalThis.foundry.applications ??= {};
globalThis.foundry.applications.api ??= { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} };

const rt = await import('/systems/foundryvtt-swse/scripts/items/weapon-runtime/index.js');
const { registry } = await import('./helpers/weapon-runtime-fixture.mjs');
rt.setSharedWeaponAuthorityRegistry(registry);
const { InventoryEngine } = await import('/systems/foundryvtt-swse/scripts/engine/inventory/InventoryEngine.js');
const C = await import('/systems/foundryvtt-swse/scripts/engine/equipment/equipment-state-coordinator.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ActionEconomyConsumption } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js');
const { isCombatSourceReady } = await import('/systems/foundryvtt-swse/scripts/engine/equipment/combat-readiness.js');
const { installCoordinatorHarness, REC } = await import('./helpers/equipment-coordinator-harness.mjs');

let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);
const spent = []; let allow = true;
ActionEconomyConsumption.spend = async (_a, type, meta) => { if (!allow) return { allowed: false }; spent.push({ type, requestId: meta?.requestId }); return { allowed: true, committed: true }; };
const harness = installCoordinatorHarness(ActorEngine, { isGm: false });
const setUser = (id, isGM = false) => { globalThis.game.user = { id, isGM }; };
const opts = { deps: harness.deps };
const DRAW = { appendageIds: ['natural-arm-1'] };

const mk = (ownership, items) => {
  items.get = (id) => items.find((i) => i.id === id);
  const a = { id: 'actorA', type: 'character', items, system: { size: 'Medium' }, flags: { 'foundryvtt-swse': {} }, ownership, testUserPermission: (u, lvl) => (u.isGM ? true : Number(ownership[u.id] ?? ownership.default ?? 0) >= ({ OWNER: 3 }[lvl] ?? 99)) };
  for (const i of items) i.actor = a;
  return a;
};
const blade = (id = 'b1', o = REC('STOWED', null, [])) => ({ id, name: 'Blade', type: 'weapon', flags: { 'foundryvtt-swse': { canonicalWeapon: { identityKey: 'lightsaber-chassis-archaic-lightsaber' } } }, system: { activated: false, subtype: 'lightsaber', weaponCategory: 'lightsaber', ...o } });
const blaster = (id = 'b1', o = REC('STOWED', null, [])) => ({ id, name: 'Blaster Pistol', type: 'weapon', system: { equipped: false, ...o } });

{ // 1. owner draws an owned stowed weapon from a player client
  setUser('p1'); const b = blaster(); const a = mk({ default: 0, p1: 3 }, [b]); spent.length = 0;
  const r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, opts);
  assert.equal(r.status, 'COMMITTED', JSON.stringify(r.outcome?.issues ?? r.message));
  assert.equal(b.system.weaponPosture, 'EQUIPPED');
  assert.equal(spent.length, 1); assert.equal(spent[0].type, 'move', 'Core Rulebook: drawing a weapon is a move action');
}
ok('owner draws their own stowed weapon on a non-GM client; Move action spent through the action-economy authority');

{ // 2. non-owner (observer / other player) is refused, nothing written or spent
  setUser('p2'); const b = blaster(); const a = mk({ default: 2, p1: 3, p2: 2 }, [b]); spent.length = 0; const w = harness.log.itemWrites.length;
  const r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, opts);
  assert.equal(r.ok, false); assert.equal(r.status, 'REJECTED_NOT_OWNER'); assert.match(r.message, /owner/);
  assert.equal(harness.log.itemWrites.length, w); assert.equal(spent.length, 0); assert.equal(b.system.weaponPosture, 'STOWED');
}
ok('a non-owner is refused with REJECTED_NOT_OWNER; nothing written, nothing spent');

{ // 3. a weapon the actor does not own is refused
  setUser('p1'); const mine = blaster('b1'); const a = mk({ p1: 3 }, [mine]); const foreign = blaster('zz'); const w = harness.log.itemWrites.length;
  const r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'zz', purpose: 'hold', appendageIds: ['natural-arm-1'] }, opts);
  assert.equal(r.ok, false); assert.equal(harness.log.itemWrites.length, w); assert.equal(foreign.system.weaponPosture, 'STOWED');
  assert.notEqual(r.status, 'COMMITTED');
}
ok('a weapon id that is not an item of the owner\'s actor is refused and nothing is written');

{ // 4. action economy obeyed: a refused spend undoes the draw
  setUser('p1'); const b = blaster(); const a = mk({ p1: 3 }, [b]); allow = false; spent.length = 0;
  const r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, opts);
  allow = true;
  assert.equal(r.ok, false); assert.notEqual(r.status, 'COMMITTED');
  assert.notEqual(b.system.weaponPosture, 'EQUIPPED', 'a draw that could not be paid is compensated: no free draw');
  assert.equal(isCombatSourceReady(a, b, opts.deps), false);
}
ok('action economy is obeyed: a refused spend leaves the weapon stowed (no free draw by toggling)');

{ // 5. duplicate request is a no-op; stowing is idempotent too
  setUser('p1'); const b = blaster(); const a = mk({ p1: 3 }, [b]); spent.length = 0;
  const intent = { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] };
  const first = await InventoryEngine.requestWeaponPosture(a, intent, { ...opts, requestId: 'req-1' });
  assert.equal(first.status, 'COMMITTED');
  const again = await InventoryEngine.requestWeaponPosture(a, intent, { ...opts, requestId: 'req-1' });
  assert.equal(spent.length, 1, 'no second spend'); assert.notEqual(again.status, 'COMMITTED');
  const writes = harness.log.itemWrites.length;
  const dup2 = await InventoryEngine.requestWeaponPosture(a, intent, opts);
  assert.equal(harness.log.itemWrites.length, writes); assert.equal(spent.length, 1); assert.equal(dup2.changed, false);
}
ok('a duplicate draw (same id or a fresh click) writes and spends nothing more');

{ // 6. spoofed identity: the request carries no identity; extra identity fields are refused; the coordinator reads game.user
  setUser('p2'); const b = blaster(); const a = mk({ p1: 3, p2: 0 }, [b]);
  await assert.rejects(C.executeEquipmentIntent(a, { requestId: 'x', intent: { type: 'stow', itemId: 'b1' }, userId: 'p1' }, { context: C.OWNER_LOCAL_CONTEXT }, harness.deps), /unsupported request field/);
  await assert.rejects(C.executeEquipmentIntent(a, { requestId: 'x', intent: { type: 'stow', itemId: 'b1', userId: 'p1' } }, { context: C.OWNER_LOCAL_CONTEXT }, harness.deps), /unsupported intent field/);
  // a client-supplied "user" in options is ignored: only game.user counts
  const out = await C.executeEquipmentIntent(a, { requestId: 'x2', intent: { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, planDigest: undefined }, { context: C.OWNER_LOCAL_CONTEXT, user: { id: 'p1' }, userId: 'p1' }, harness.deps);
  assert.equal(out.status, 'REJECTED_NOT_OWNER');
  // no context at all is still no executor; a forged context object is not the sentinel
  assert.equal((await C.executeEquipmentIntent(a, { requestId: 'x3', intent: { type: 'stow', itemId: 'b1' } }, {}, harness.deps)).status, 'NO_AUTHORITATIVE_EXECUTOR');
  assert.equal((await C.executeEquipmentIntent(a, { requestId: 'x4', intent: { type: 'stow', itemId: 'b1' } }, { context: { kind: 'owner-local-execution', remote: false } }, harness.deps)).status, 'NO_AUTHORITATIVE_EXECUTOR');
  // owning ANOTHER actor does not help on this one
  setUser('p1'); const other = mk({ p1: 0, p2: 3 }, [blaster()]);
  assert.equal((await C.executeEquipmentIntent(other, { requestId: 'x5', intent: { type: 'stow', itemId: 'b1' } }, { context: C.OWNER_LOCAL_CONTEXT }, harness.deps)).status, 'REJECTED_NOT_OWNER');
}
ok('spoofed requester/actor identity is refused: user comes only from game.user, forged contexts and identity fields are rejected');

{ // 7. GM path unchanged (GM context, GM client, any actor)
  setUser('gm', true); const b = blaster(); const a = mk({ default: 0 }, [b]); spent.length = 0;
  const r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, opts);
  assert.equal(r.status, 'COMMITTED'); assert.equal(spent.length, 1);
  // GM-only operations stay GM-only for an owner
  setUser('p1'); const log = { ...harness.log };
  const rec = await C.reconcileEquipmentTransaction(a, 'any', { context: C.OWNER_LOCAL_CONTEXT }, harness.deps);
  assert.equal(rec.status, 'NO_AUTHORITATIVE_EXECUTOR');
  assert.equal((await C.recoverEquipmentJournal(a, { context: C.OWNER_LOCAL_CONTEXT }, harness.deps)).status, 'NO_AUTHORITATIVE_EXECUTOR');
  assert.equal((await C.executeEquipmentIntent(a, { requestId: 'g1', intent: { type: 'stow', itemId: 'b1' } }, { context: C.GM_LOCAL_CONTEXT }, harness.deps)).status, 'REJECTED_NOT_GM');
}
ok('GM path unchanged; reconcile/recovery and the GM context stay GM-only for a player');

{ // 8. stow by the owner, and stow is priced
  setUser('p1'); const b = blaster('b1', { ...REC('EQUIPPED', 'hold', ['natural-arm-1']) }); const a = mk({ p1: 3 }, [b]); spent.length = 0;
  const r = await InventoryEngine.setWeaponReadied(a, 'b1', false, opts);
  assert.equal(r.status, 'COMMITTED'); assert.equal(b.system.weaponPosture, 'STOWED'); assert.equal(spent[0].type, 'move');
}
ok('owner stows their weapon; priced through the same authority');

{ // 9. attack that starts with a stowed weapon: readyForAttack draws, then the weapon is verified ready
  setUser('p1'); const b = blade(); const a = mk({ p1: 3 }, [b]); spent.length = 0;
  assert.equal(isCombatSourceReady(a, b, opts.deps), false);
  const need = await InventoryEngine.readyForAttack(a, 'b1', opts);
  assert.equal(need.ok, false); assert.equal(need.status, 'CHOICE_REQUIRED'); assert.equal(need.readyForAttack, false); assert.equal(spent.length, 0, 'nothing is spent before the player chooses hands');
  assert.notEqual(b.system.weaponPosture, 'READIED');
  const res = await InventoryEngine.readyForAttack(a, 'b1', { ...opts, ...DRAW, grip: 'one-handed', requestId: need.requestId });
  assert.equal(res.ok, true, JSON.stringify(res)); assert.equal(res.readyForAttack, true);
  assert.equal(isCombatSourceReady(a, b, opts.deps), true, 'the attack gate itself now sees a ready weapon');
  assert.equal(spent.length, 1);
  const again = await InventoryEngine.readyForAttack(a, 'b1', opts);
  assert.equal(again.readyForAttack, true); assert.equal(again.changed, false); assert.equal(spent.length, 1, 'attacking again never draws or spends again');
}
ok('attack from a stowed weapon: ask for hands, draw once (move), verify ready, then resume; a second attack does not redraw');

{ // 10. attack-intent with a weapon that cannot honestly be drawn: told why, nothing mutated
  setUser('p1'); const b = blade('b1', REC('EQUIPPED', 'hold', ['natural-arm-1'])); const a = mk({ p1: 3 }, [b]); spent.length = 0; const w = harness.log.itemWrites.length;
  const r = await InventoryEngine.readyForAttack(a, 'b1', opts);
  assert.equal(r.readyForAttack, false);
  if (r.status !== 'NO_CHANGE') { assert.equal(r.ok, false); assert.ok(r.message); assert.equal(harness.log.itemWrites.length, w); assert.equal(spent.length, 0); }
  setUser('p2'); const c = blade(); const ca = mk({ p1: 3, p2: 2 }, [c]);
  const denied = await InventoryEngine.readyForAttack(ca, 'b1', { ...opts, ...DRAW, grip: 'one-handed' });
  assert.equal(denied.readyForAttack, false); assert.equal(c.system.weaponPosture, 'STOWED'); assert.match(denied.message ?? '', /owner/i);
}
ok('attack intent never draws what cannot be drawn cleanly and a non-owner attack-draw is refused honestly with nothing written');

console.log(`\nFC-002 owner weapon draw: ${n} checks passed`);
