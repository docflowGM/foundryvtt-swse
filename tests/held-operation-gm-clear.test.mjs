// GM terminal clear for ALL held operations through ONE shared helper (damage-refusal.js clearHeldOperation): Force Lightning and Force Slam
// included. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
const posted = [];
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async (d) => { posted.push(d); return {}; } };
globalThis.foundry.utils.randomID = (() => { let n = 0; return () => `hc-${++n}`; })();
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem() {}, removeItem() {} };
const warns = [];
globalThis.ui = { notifications: { warn: m => warns.push(String(m)), info() {}, error() {} } };
globalThis.game.user = { id: 'gm1', isGM: false };
globalThis.game.combat = null;
const actorsById = {};
globalThis.game.actors = { get: id => actorsById[id] ?? null };
let rollQueue = [];
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = rollQueue.length ? rollQueue.shift() : 10; return this; } };

const writer = async (actor, update) => { for (const [path, value] of Object.entries(update)) setPath(actor, path, value); return actor; };
const { fake: ActorEngine } = await graftRealForcePointMethods(writer);
ActorEngine.updateActorFlags = async (a, scope, key, value) => { setPath(a, `flags.${scope}.${key}`, value); return a; };
ActorEngine.unsetActorFlag = async (a, scope, key) => { const parts = key.split('.'); let n = a.flags?.[scope]; for (let i = 0; i < parts.length - 1; i++) n = n?.[parts[i]]; if (n) delete n[parts.at(-1)]; return a; };
ActorEngine.updateEmbeddedDocuments = async (a, _t, updates) => { for (const u of updates) { const it = a.items.find(i => i.id === u._id); for (const [k, v] of Object.entries(u)) if (k !== '_id') setPath(it, k, v); } };
ActorEngine.createActiveEffects = async () => [{ id: 'eff' }];

const { installPhase6ForceDamage, clearHeldForceOperation } = await import('../scripts/engine/force/phase6-force-direct-damage.js');
const refusal = await import('../scripts/utils/damage-refusal.js');
let middleware = null;
installPhase6ForceDamage({ registerExecuteMiddleware: (id, m) => { middleware = m; } });

const flagOf = (a, p) => p.split('.').reduce((n, k) => n?.[k], a.flags?.['foundryvtt-swse']);
const mkActor = (id, extra = {}) => { const a = {
  id, name: id, type: 'character', isOwner: true, items: [], effects: [],
  system: { forcePoints: { value: 6, max: 6 }, conditionTrack: { current: 0 }, hp: { value: 20, max: 20 }, defenses: { fortitude: { total: 12 } } },
  flags: { 'foundryvtt-swse': { bonusForcePoints: { value: 0, entries: [] } } },
  getFlag(scope, key) { return key.split('.').reduce((n, k) => n?.[k], this.flags?.[scope]); }, ...extra }; actorsById[id] = a; return a; };
const mkTarget = (id) => mkActor(id, { applyDamage: async () => ({ applied: 0, adjudicationRequired: true }) });
const mkCaster = (name) => { const c = mkActor('caster'); c.items = [{ id: 'pw', type: 'force-power', name, system: { discarded: false } }]; c.items.get = (id) => c.items.find(i => i.id === id); return c; };
const base = (c) => async () => {
  const receipt = await ActorEngine.spendForcePoints(c, 1, { useKind: 'roll-bonus', rollDomain: 'force-power.activation', domain: 'force-power.activation', targetItemInstanceId: 'pw' });
  await ActorEngine.finalizeForcePointSpend(c, receipt); c.items[0].system.discarded = true;
  return { success: true, roll: 22, dc: 15, powerName: c.items[0].name, discarded: true, forcePowerSpent: true, forcePointReceipt: receipt };
};
const refuse = async (power) => { const c = mkCaster(power); const t = mkTarget('v'); rollQueue = [13]; const r = await middleware(base(c), c, 'pw', power === 'Force Slam' ? { targets: [t], useForce: true } : { target: t, useForce: true }); return { c, r }; };

let passed = 0; const failures = [];
const test = async (name, fn) => { try { warns.length = 0; posted.length = 0; globalThis.game.user.isGM = false; await fn(); passed++; console.log('PASS', name); } catch (e) { failures.push(name); console.log('FAIL', name, '->', e.message); } };

for (const power of ['Force Lightning', 'Force Slam']) {
  await test(`clear ${power}: non-GM refused; GM needs a reason; then clears, deletes the roll, re-charges the Force Point, records the ledger`, async () => {
    const { c, r } = await refuse(power);
    assert.equal(c.system.forcePoints.value, 6); assert.ok(flagOf(c, 'refusedOperations.force_pw'));
    assert.equal((await clearHeldForceOperation(c, 'pw', { reason: 'x' })).reason, 'gm-only', 'non-GM cannot clear');
    globalThis.game.user.isGM = true;
    assert.equal((await clearHeldForceOperation(c, 'pw', {})).reason, 'reason-required');
    assert.ok(flagOf(c, 'refusedOperations.force_pw'), 'still held after the refusals');
    const out = await clearHeldForceOperation(c, 'pw', { reason: 'target left the scene' });
    assert.equal(out.ok, true); assert.equal(out.chargedForcePoint, true); assert.equal(out.operationId, r.operationId);
    assert.equal(c.system.forcePoints.value, 5, 'provisional refund re-charged');
    assert.equal(flagOf(c, 'refusedOperations.force_pw'), undefined, 'held roll deleted');
    const ledger = flagOf(c, 'clearedOperations'); assert.equal(ledger.length, 1);
    assert.equal(ledger[0].id, r.operationId); assert.equal(ledger[0].reason, 'target left the scene'); assert.equal(ledger[0].clearedBy, 'gm1'); assert.equal(ledger[0].chargedForcePoint, true); assert.ok(ledger[0].clearedAt);
  });
  await test(`clear ${power}: refused (stays pending) when the Force Point charge cannot be confirmed`, async () => {
    const { c } = await refuse(power); c.system.forcePoints.value = 0; globalThis.game.user.isGM = true;
    const out = await clearHeldForceOperation(c, 'pw', { reason: 'abandon' });
    assert.equal(out.ok, false); assert.equal(out.reason, 'force-point-charge-unconfirmed');
    assert.ok(flagOf(c, 'refusedOperations.force_pw'), 'operation still pending'); assert.equal(flagOf(c, 'clearedOperations'), undefined);
  });
  await test(`clear ${power}: unblocks other targets, and the next use is a NEW operation with a fresh roll and its own Force Point`, async () => {
    const { c, r } = await refuse(power); globalThis.game.user.isGM = true;
    await clearHeldForceOperation(c, 'pw', { reason: 'abandon' }); globalThis.game.user.isGM = false;
    const other = mkTarget('other'); rollQueue = [7]; c.items[0].system.discarded = false;
    const r2 = await middleware(base(c), c, 'pw', power === 'Force Slam' ? { targets: [other], useForce: true } : { target: other, useForce: true });
    assert.notEqual(r2.operationId, r.operationId); assert.equal(r2.resumedOperationId, undefined);
    assert.equal(flagOf(c, 'refusedOperations.force_pw').damage, 7, 'fresh roll');
  });
  await test(`${power} refusal posts a card with the GM clear control`, async () => {
    const { r } = await refuse(power); assert.equal(r.refused, true);
    assert.ok(posted.some(m => /swse-gm-clear-held-operation/.test(String(m.content ?? ''))), 'card carries the GM control');
  });
}

// ---- AMEND-28 owner ruling: the clear takes back EVERY cost the refusal restored, all or nothing -------------------------------------------
const baseNoFp = (c) => async () => {
  if (c.items[0].system.discarded) throw new Error(`${c.items[0].name} is already discarded`);
  c.items[0].system.discarded = true;
  return { success: true, roll: 22, dc: 15, powerName: c.items[0].name, discarded: true, forcePowerSpent: false };
};
const slam = (t) => ({ targets: [t], useForce: true });
const refuseNoFp = async (power) => { const c = mkCaster(power); const t = mkTarget('v'); rollQueue = [13]; const r = await middleware(baseNoFp(c), c, 'pw', power === 'Force Slam' ? slam(t) : { target: t, useForce: true }); return { c, r, t }; };
for (const power of ['Force Lightning', 'Force Slam']) {
  await test(`clear ${power} cast WITHOUT a Force Point: the power goes back to spent, no Force Point is charged; a retry is a NEW operation at the normal cost`, async () => {
    const { c, r } = await refuseNoFp(power);
    assert.equal(c.items[0].system.discarded, false, 'refusal restored the suite use'); assert.equal(c.system.forcePoints.value, 6);
    globalThis.game.user.isGM = true;
    const out = await clearHeldForceOperation(c, 'pw', { reason: 'abandon' });
    assert.equal(out.ok, true); assert.equal(out.chargedForcePoint, false); assert.equal(out.reclaimed.power, true);
    assert.equal(c.items[0].system.discarded, true, 'suite use consumed again: no free fresh attempt'); assert.equal(c.system.forcePoints.value, 6);
    assert.equal(flagOf(c, 'refusedOperations.force_pw'), undefined);
    globalThis.game.user.isGM = false;
    const t2 = mkTarget('v2'); rollQueue = [7];
    const blocked = await middleware(baseNoFp(c), c, 'pw', power === 'Force Slam' ? slam(t2) : { target: t2, useForce: true }).catch(e => ({ success: false, error: e.message }));
    assert.equal(blocked.success, false, 'the spent power cannot be used again until recovered'); assert.match(String(blocked.error), /already discarded/);
    c.items[0].system.discarded = false; // normal recovery of the suite use
    const r2 = await middleware(base(c), c, 'pw', power === 'Force Slam' ? slam(t2) : { target: t2, useForce: true });
    assert.notEqual(r2.operationId, r.operationId); assert.equal(r2.resumedOperationId, undefined);
    assert.equal(flagOf(c, 'refusedOperations.force_pw').damage, 7, 'fresh roll'); assert.equal(c.system.forcePoints.value, 6, 'the new op spent its Force Point and the refusal returned it');
  });
  await test(`clear ${power}: all-or-nothing when the power was spent elsewhere (cannot confirm): nothing charged, stays pending`, async () => {
    const { c } = await refuse(power); c.items[0].system.discarded = true; globalThis.game.user.isGM = true;
    const out = await clearHeldForceOperation(c, 'pw', { reason: 'abandon' });
    assert.equal(out.ok, false); assert.equal(out.reason, 'power-already-spent');
    assert.equal(c.system.forcePoints.value, 6, 'no Force Point charged'); assert.ok(flagOf(c, 'refusedOperations.force_pw')); assert.equal(flagOf(c, 'clearedOperations'), undefined);
  });
  await test(`clear ${power}: all-or-nothing when re-spending the power fails after the Force Point was charged: the charge is rolled back`, async () => {
    const { c } = await refuse(power); globalThis.game.user.isGM = true;
    const real = ActorEngine.updateEmbeddedDocuments; ActorEngine.updateEmbeddedDocuments = async () => { throw new Error('write failed'); };
    let out; try { out = await clearHeldForceOperation(c, 'pw', { reason: 'abandon' }); } finally { ActorEngine.updateEmbeddedDocuments = real; }
    assert.equal(out.ok, false); assert.equal(c.system.forcePoints.value, 6, 'Force Point charge undone'); assert.equal(c.items[0].system.discarded, false);
    assert.ok(flagOf(c, 'refusedOperations.force_pw'), 'still pending'); assert.equal(flagOf(c, 'clearedOperations'), undefined);
  });
  await test(`clear ${power}: double clear (two GMs at once) charges once; the second is a no-op`, async () => {
    const { c } = await refuse(power); globalThis.game.user.isGM = true;
    const [a, b] = await Promise.all([clearHeldForceOperation(c, 'pw', { reason: 'gm one' }), clearHeldForceOperation(c, 'pw', { reason: 'gm two' })]);
    assert.equal([a, b].filter(o => o.ok).length, 1); assert.equal([a, b].find(o => !o.ok).reason, 'no-held-operation');
    assert.equal(c.system.forcePoints.value, 5, 'charged exactly once'); assert.equal(flagOf(c, 'clearedOperations').length, 1); assert.equal(c.items[0].system.discarded, true);
    const again = await clearHeldForceOperation(c, 'pw', { reason: 'late' }); assert.equal(again.reason, 'no-held-operation'); assert.equal(c.system.forcePoints.value, 5);
  });
}

// Sith talents restore the Force Point (all three) and, for Dark Healing only, the debited standard action (same turn only).
const { ActionEconomyConsumption } = await import('../scripts/engine/combat/action/action-economy-consumption.js');
// The Force Point authority's own per-round rules are not under test here: the FP spend runs with the combat stub lifted.
const realFpSpend = ActorEngine.spendForcePoints.bind(ActorEngine);
ActorEngine.spendForcePoints = async (...args) => { const c = globalThis.game.combat; globalThis.game.combat = null; try { return await realFpSpend(...args); } finally { globalThis.game.combat = c; } };
const sithRec = async (a, ra) => { await refusal.writeRefusedOperation(a, 'darkHealing', { forcePointRefunded: true, abilitySourceRef: 'sith:Dark Healing', damage: 9, restoredAction: ra }); };
await test('Sith Dark Healing: same-turn clear debits the restored standard action again, then charges the Force Point', async () => {
  const a = mkActor('dh1'); a.items = [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }]; a.items.get = id => a.items.find(i => i.id === id); a.system.forcePoints.value = 5; const calls = [];
  globalThis.game.combat = { id: 'c1', started: true, round: 2, turn: 1 };
  const realSpend = ActionEconomyConsumption.spend; ActionEconomyConsumption.spend = async (_a, type) => { calls.push(type); return { permitted: true, committed: true, rollback: async () => true }; };
  try {
    await sithRec(a, { actionType: 'standard', combatId: 'c1', round: 2, turn: 1 }); globalThis.game.user.isGM = true;
    const out = await refusal.clearHeldOperation(a, 'darkHealing', { reason: 'abandon' });
    assert.equal(out.ok, true); assert.deepEqual(calls, ['standard']); assert.equal(out.reclaimed.action, 'standard'); assert.equal(a.system.forcePoints.value, 4);
  } finally { ActionEconomyConsumption.spend = realSpend; globalThis.game.combat = null; }
});
await test('Sith Dark Healing: action cannot be debited again in the same turn: clear refused, Force Point not charged, stays pending', async () => {
  const a = mkActor('dh2'); a.items = [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }]; a.items.get = id => a.items.find(i => i.id === id); a.system.forcePoints.value = 5;
  globalThis.game.combat = { id: 'c1', started: true, round: 2, turn: 1 };
  const realSpend = ActionEconomyConsumption.spend; ActionEconomyConsumption.spend = async () => ({ permitted: false, committed: false, rollback: async () => false });
  try {
    await sithRec(a, { actionType: 'standard', combatId: 'c1', round: 2, turn: 1 }); globalThis.game.user.isGM = true;
    const out = await refusal.clearHeldOperation(a, 'darkHealing', { reason: 'abandon' });
    assert.equal(out.ok, false); assert.equal(out.reason, 'action-recharge-unconfirmed'); assert.equal(a.system.forcePoints.value, 5); assert.ok(flagOf(a, 'refusedOperations.darkHealing'));
  } finally { ActionEconomyConsumption.spend = realSpend; globalThis.game.combat = null; }
});
await test('Sith Dark Healing: a Force Point charge failure after the action was debited rolls the action back', async () => {
  const a = mkActor('dh3'); a.items = [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }]; a.items.get = id => a.items.find(i => i.id === id); a.system.forcePoints.value = 0; let rolled = 0;
  globalThis.game.combat = { id: 'c1', started: true, round: 2, turn: 1 };
  const realSpend = ActionEconomyConsumption.spend; ActionEconomyConsumption.spend = async () => ({ permitted: true, committed: true, rollback: async () => { rolled++; return true; } });
  try {
    await sithRec(a, { actionType: 'standard', combatId: 'c1', round: 2, turn: 1 }); globalThis.game.user.isGM = true;
    const out = await refusal.clearHeldOperation(a, 'darkHealing', { reason: 'abandon' });
    assert.equal(out.ok, false); assert.equal(out.reason, 'force-point-charge-unconfirmed'); assert.equal(rolled, 1, 'action debit undone'); assert.ok(flagOf(a, 'refusedOperations.darkHealing'));
  } finally { ActionEconomyConsumption.spend = realSpend; globalThis.game.combat = null; }
});
await test('Sith Dark Healing: after the turn moved on the action economy already reset; the clear still charges the Force Point and records the expiry', async () => {
  const a = mkActor('dh4'); a.items = [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }]; a.items.get = id => a.items.find(i => i.id === id); a.system.forcePoints.value = 5; let spent = 0;
  globalThis.game.combat = { id: 'c1', started: true, round: 3, turn: 0 };
  const realSpend = ActionEconomyConsumption.spend; ActionEconomyConsumption.spend = async () => { spent++; return { permitted: true, committed: true, rollback: async () => true }; };
  try {
    await sithRec(a, { actionType: 'standard', combatId: 'c1', round: 2, turn: 1 }); globalThis.game.user.isGM = true;
    const out = await refusal.clearHeldOperation(a, 'darkHealing', { reason: 'abandon' });
    assert.equal(out.ok, true); assert.equal(spent, 0); assert.equal(out.reclaimed.actionExpired, 'standard'); assert.equal(a.system.forcePoints.value, 4);
  } finally { ActionEconomyConsumption.spend = realSpend; globalThis.game.combat = null; }
});
await test('Sith Dark Healing Field / Channel Aggression restore only the Force Point (no printed action contract): clear charges it once, double clear is a no-op', async () => {
  for (const [key, ref] of [['darkHealingField', 'sith:Dark Healing Field'], ['channelAggression', 'sith:Channel Aggression']]) {
    const a = mkActor(`s-${key}`); a.system.forcePoints.value = 5;
    await refusal.writeRefusedOperation(a, key, { forcePointRefunded: true, abilitySourceRef: ref, damage: 4 }); globalThis.game.user.isGM = true;
    const [x, y] = await Promise.all([refusal.clearHeldOperation(a, key, { reason: 'abandon' }), refusal.clearHeldOperation(a, key, { reason: 'abandon' })]);
    assert.equal([x, y].filter(o => o.ok).length, 1); assert.equal(a.system.forcePoints.value, 4); assert.deepEqual(Object.keys(x.ok ? x.reclaimed : y.reclaimed), ['forcePoint']);
  }
});

await test('Sith keys use the SAME helper: clearHeldOperation charges via the stored abilitySourceRef and records the ledger', async () => {
  const a = mkActor('sith'); a.system.forcePoints.value = 5; a.items = [{ id: 't1', type: 'talent', name: 'Dark Healing', system: {} }]; a.items.get = id => a.items.find(i => i.id === id);
  await refusal.writeRefusedOperation(a, 'darkHealing', { forcePointRefunded: true, abilitySourceRef: 'sith:Dark Healing', damage: 9 });
  globalThis.game.user.isGM = true;
  const out = await refusal.clearHeldOperation(a, 'darkHealing', { reason: 'abandon' });
  assert.equal(out.ok, true); assert.equal(a.system.forcePoints.value, 4); assert.equal(flagOf(a, 'clearedOperations')[0].key, 'darkHealing');
});

await test('Affliction (and any unknown key) has no clear path by design', async () => {
  const a = mkActor('aff'); globalThis.game.user.isGM = true;
  for (const k of ['affliction', 'pendingAffliction', 'other']) assert.equal((await refusal.clearHeldOperation(a, k, { reason: 'x' })).reason, 'not-clearable');
});

await test('the card control is hidden from players and bound for the GM; click clears with the fixed reason', async () => {
  const a = mkActor('btn'); a.system.forcePoints.value = 5;
  await refusal.writeRefusedOperation(a, 'channelAggression', { forcePointRefunded: true, abilitySourceRef: 'sith:Channel Aggression', damage: 3 });
  const mkButton = () => { const handlers = {}; const wrapper = { removed: false, remove() { this.removed = true; } }; return { wrapper, handlers, dataset: { actorId: 'btn', operationKey: 'channelAggression' }, closest: () => wrapper, addEventListener: (e, h) => { handlers[e] = h; }, disabled: false }; };
  const root = (b) => ({ querySelectorAll: () => [b] });
  const player = mkButton(); refusal.bindHeldOperationClearButtons(root(player)); assert.equal(player.wrapper.removed, true); assert.equal(player.handlers.click, undefined);
  globalThis.game.user.isGM = true;
  const gm = mkButton(); refusal.bindHeldOperationClearButtons(root(gm)); assert.equal(gm.wrapper.removed, false);
  await gm.handlers.click({ preventDefault() {} });
  assert.equal(flagOf(a, 'refusedOperations.channelAggression'), undefined); assert.equal(flagOf(a, 'clearedOperations')[0].reason, refusal.HELD_CLEAR_CARD_REASON); assert.equal(a.system.forcePoints.value, 4);
});

console.log(`${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
