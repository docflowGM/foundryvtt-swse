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


// REVIEW of PR 1387 (FC-002): failure paths the owner route adds. OFFLINE.
const failures = []; const check = async (name, fn) => { try { await fn(); ok(name); } catch (e) { failures.push(name); console.log(`  [FAIL] ${name}\n         ${String(e.message).split('\n')[0]}`); } };
const run = (setup) => async () => { allow = true; setUser('p1'); spent.length = 0; await setup(); };

await check('R1 a double click: two draws of the same stowed weapon with DIFFERENT request ids spend the Move action once', run(async () => {
  const b = blaster(); const a = mk({ p1: 3 }, [b]); const intent = { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] };
  const [r1, r2] = await Promise.all([InventoryEngine.requestWeaponPosture(a, intent, { ...opts, requestId: 'c1' }), InventoryEngine.requestWeaponPosture(a, intent, { ...opts, requestId: 'c2' })]);
  assert.equal(spent.length, 1, `Move spent ${spent.length} times (${r1.status}/${r2.status})`); assert.equal(b.system.weaponPosture, 'EQUIPPED');
}));

await check('R2 two attack clicks while the weapon is stowed: readyForAttack draws once and both end ready', run(async () => {
  const b = blade(); const a = mk({ p1: 3 }, [b]);
  const o = { ...opts, ...DRAW, grip: 'one-handed' };
  const [r1, r2] = await Promise.all([InventoryEngine.readyForAttack(a, 'b1', o), InventoryEngine.readyForAttack(a, 'b1', o)]);
  assert.equal(spent.length, 1, `Move spent ${spent.length} times (${r1.status}/${r2.status})`); assert.equal(isCombatSourceReady(a, b, opts.deps), true);
}));

await check('R3 the spend THROWS after the posture was written: the draw is undone or the actor is left with a journal a GM can reconcile (never a free, unjournaled draw)', run(async () => {
  const b = blaster(); const a = mk({ p1: 3 }, [b]); const realSpend = ActionEconomyConsumption.spend;
  ActionEconomyConsumption.spend = async () => { throw new Error('socket dropped during spend'); };
  let r; try { r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, opts); } catch (e) { r = { threw: e.message }; } finally { ActionEconomyConsumption.spend = realSpend; }
  const journal = a.flags['foundryvtt-swse']?.equipmentTxn; const drawn = b.system.weaponPosture === 'EQUIPPED';
  assert.ok(!drawn || journal, `weapon drawn (${b.system.weaponPosture}) with no journal and no spend: free draw (status ${r.status ?? r.threw})`);
  assert.equal(spent.length, 0);
  // the next click must not be able to draw for free either
  const again = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, { ...opts, requestId: 'after' });
  assert.ok(!(again.ok && again.changed === false && b.system.weaponPosture === 'EQUIPPED' && spent.length === 0 && !journal), 'a retry after a failed spend cannot leave the weapon drawn for free');
}));

await check('R4 the owner is refused while an unresolved journal exists, and says why (GM reconciles)', run(async () => {
  const b = blaster(); const a = mk({ p1: 3 }, [b]);
  a.flags['foundryvtt-swse'].equipmentTxn = { schema: 1, entries: [{ requestId: 'old', phase: 'PREPARED' }] };
  const r = await InventoryEngine.requestWeaponPosture(a, { type: 'equip', itemId: 'b1', purpose: 'hold', appendageIds: ['natural-arm-1'] }, { ...opts, requestId: 'new' });
  assert.notEqual(r.status, 'COMMITTED'); assert.equal(spent.length, 0); assert.notEqual(b.system.weaponPosture, 'EQUIPPED');
}));

console.log(failures.length ? `fc002-review: ${failures.length} FAILING (${failures.join('; ')})` : `fc002-review: ${n} checks passed`);
if (failures.length) process.exit(1);
