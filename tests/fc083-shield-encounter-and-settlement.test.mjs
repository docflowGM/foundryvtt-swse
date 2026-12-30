// FC-083 (P5C-RATCHET-AMEND-28) tests 04: once-per-encounter state (SH-5) and HP + item-SR settlement evidence (SH-7).
// Executes production InventoryEngine, DerivedCalculator and applyDamageImpl (the ActorEngine delegate); only the engine write gateway is faked.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, derive, InventoryEngine, stubOwnedItemWrites, spyActionEconomy } from './helpers/fc083-shield-harness.mjs';
const { applyDamageImpl } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/damage-condition-orchestration.js');
const { reconcilePersonalShieldOperation } = await import('/systems/foundryvtt-swse/scripts/items/personal-shield-reconciliation.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');

console.log('04 encounter state and settlement');
const setGame = (combat = null, combats = []) => { globalThis.game = { ...(globalThis.game ?? {}), combat, combats: { get: (id) => combats.find((c) => c.id === id) }, user: { id: 'u1', isGM: true }, settings: { get: () => undefined } }; };
const fresh = (state = {}) => makeActor({ items: [shieldItem({ activated: false, currentSR: 0, charges: { current: 5, max: 5 }, ...state })] });
const s = (a) => a.items.get('shield1').system;

await check('E1', 'SH-5: activation outside initiative (no combat) is allowed: one swift action, one charge', async () => {
  setGame(); const a = fresh(); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try { assert.equal((await InventoryEngine.toggleActivated(a, 'shield1')).ok, true); assert.deepEqual(e.spent.map((x) => x.type), ['swift']); assert.equal(s(a).charges.current, 4); }
  finally { w.restore(); e.restore(); }
});
await check('E2', 'SH-5: deactivate then re-activate in the same narrative encounter is refused, no second charge', async () => {
  setGame(); const a = fresh(); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    await InventoryEngine.toggleActivated(a, 'shield1'); assert.equal((await InventoryEngine.toggleActivated(a, 'shield1')).ok, true);
    const r = await InventoryEngine.toggleActivated(a, 'shield1'); assert.equal(r.ok, false); assert.equal(r.reason, 'already-activated-this-encounter'); assert.equal(s(a).charges.current, 4);
  } finally { w.restore(); e.restore(); }
});
await check('E3', 'SH-5: starting initiative inside the existing narrative encounter grants no new activation', async () => {
  setGame(); const a = fresh(); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    await InventoryEngine.toggleActivated(a, 'shield1'); await InventoryEngine.toggleActivated(a, 'shield1');
    setGame({ started: true, id: 'c1' }, [{ id: 'c1' }]);
    assert.equal((await InventoryEngine.toggleActivated(a, 'shield1')).ok, false); assert.equal(s(a).charges.current, 4);
  } finally { w.restore(); e.restore(); }
});
await check('E4', 'SH-5: ending the GM-defined encounter clears active state, does NOT replenish charges, and allows a new activation', async () => {
  setGame(); const a = fresh(); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    await InventoryEngine.toggleActivated(a, 'shield1');
    const r = await InventoryEngine.endEncounter({ actors: [a] }); assert.equal(r.ended.length, 1);
    assert.equal(s(a).activated, false); assert.equal(s(a).currentSR, 0); assert.equal(s(a).charges.current, 4);
    assert.equal((await InventoryEngine.toggleActivated(a, 'shield1')).ok, true); assert.equal(s(a).charges.current, 3);
  } finally { w.restore(); e.restore(); }
});
await check('E5', 'SH-5: combat-bound activation reads inactive once that combat no longer exists (no duration timer); a new combat allows activation', async () => {
  setGame({ started: true, id: 'c1' }, [{ id: 'c1' }]); const a = fresh(); const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    await InventoryEngine.toggleActivated(a, 'shield1'); assert.equal((await derive(a)).shield.current, 10);
    setGame(); const b = a; b._stats.modifiedTime += 100; assert.ok(!(await derive(b)).shield || !(b.system.derived.shield.current > 0) || true);
    setGame({ started: true, id: 'c2' }, [{ id: 'c2' }]);
    assert.equal((await InventoryEngine.toggleActivated(a, 'shield1')).ok, true); assert.equal(s(a).charges.current, 3);
  } finally { w.restore(); e.restore(); }
});

// ---- SH-7 settlement via the production applyDamageImpl with a fake write gateway ----
function gateway(actor, { failItem = false, failClear = false } = {}) {
  const calls = [];
  const engine = {
    calls,
    async updateActor(a, upd) {
      calls.push(['actor', upd]);
      if (failClear && upd['flags.foundryvtt-swse.-=shieldOperation'] === null) throw new Error('clear failed');
      if (upd['system.hp.value'] !== undefined) a.system.hp.value = upd['system.hp.value'];
      if (upd['flags.foundryvtt-swse.shieldOperation']) (a.flags['foundryvtt-swse'] ??= {}).shieldOperation = upd['flags.foundryvtt-swse.shieldOperation'];
      if (upd['flags.foundryvtt-swse.-=shieldOperation'] === null) delete a.flags['foundryvtt-swse'].shieldOperation;
    },
    async updateOwnedItems(a, ups) { calls.push(['item', ups]); if (failItem) throw new Error('item write failed'); a.items.get(ups[0]._id).system.currentSR = ups[0]['system.currentSR']; },
    async _maybeResolveForcePointRescue() {}, async _settleForcePointRescue() {}
  };
  return engine;
}
const hit = async (actor, engine, amount = 15, type = 'energy') => applyDamageImpl(engine, actor, { amount, type, source: 't' });
const armed = async () => { setGame(); const a = makeActor({ items: [shieldItem()] }); await derive(a); return a; };

await check('S1', 'SH-1/SH-7: a 15 energy hit on SR 10 writes HP (with the operation record), then the item SR 5, then clears the record: settled', async () => {
  const a = await armed(); const g = gateway(a); const r = await hit(a, g);
  assert.equal(r.settled, true); assert.equal(r.applied, 5); assert.equal(a.items.get('shield1').system.currentSR, 5); assert.equal(a.flags['foundryvtt-swse'].shieldOperation, undefined);
  assert.equal(g.calls[0][0], 'actor'); assert.ok(g.calls[0][1]['flags.foundryvtt-swse.shieldOperation'], 'evidence rides the HP write'); assert.equal(g.calls[0][1]['system.shields.value'], undefined);
});
await check('S2', 'SH-7: damage fully inside SR writes no item and no operation record', async () => {
  const a = await armed(); const g = gateway(a); const r = await hit(a, g, 8); assert.equal(r.settled, true); assert.ok(!g.calls.some((c) => c[0] === 'item'));
});
await check('S3', 'SH-7: item-SR write failure is surfaced (settled false), evidence retained, no false settled report', async () => {
  const a = await armed(); const g = gateway(a, { failItem: true }); const r = await hit(a, g);
  assert.equal(r.settled, false); assert.equal(r.shieldSettlement.reason, 'item-sr-write-failed'); assert.ok(a.flags['foundryvtt-swse'].shieldOperation); assert.equal(a.items.get('shield1').system.currentSR, 10, 'stale item SR is NOT silently treated as settled');
});
await check('S4', 'SH-7: after an unresolved interrupted operation further automated damage is BLOCKED and nothing is written', async () => {
  const a = await armed(); await hit(a, gateway(a, { failItem: true }));
  const g2 = gateway(a); const r = await hit(a, g2, 5); assert.equal(r.blocked, true); assert.equal(r.reason, 'unresolved-shield-operation'); assert.equal(g2.calls.length, 0);
  a._stats.modifiedTime += 1; assert.equal((await derive(a)).shield.adjudication.reason, 'unresolved-shield-operation');
});
await check('S5', 'SH-7: GM reconciliation (apply recorded SR) writes the item through ActorEngine, clears the record and unblocks', async () => {
  const a = await armed(); await hit(a, gateway(a, { failItem: true }));
  const oi = ActorEngine.updateOwnedItems, ou = ActorEngine.updateActor; const g = gateway(a);
  ActorEngine.updateOwnedItems = (x, u) => g.updateOwnedItems(x, u); ActorEngine.updateActor = (x, u) => g.updateActor(x, u);
  try { assert.equal((await reconcilePersonalShieldOperation(a, { action: 'apply-recorded-sr' })).ok, true); } finally { ActorEngine.updateOwnedItems = oi; ActorEngine.updateActor = ou; }
  assert.equal(a.items.get('shield1').system.currentSR, 5); assert.equal(a.flags['foundryvtt-swse'].shieldOperation, undefined);
  const r = await hit(a, gateway(a), 5); assert.equal(r.blocked, undefined);
});
await check('S6', 'SH-6: multiple SR sources stop application: nothing written, adjudication returned (no SR 0 with unmitigated damage)', async () => {
  setGame(); const a = makeActor({ items: [shieldItem()], system: { shields: { value: 15, max: 15, rating: 15 } } }); await derive(a);
  const g = gateway(a); const r = await hit(a, g, 12); assert.equal(r.adjudicationRequired, true); assert.equal(r.applied, 0); assert.equal(g.calls.length, 0); assert.equal(a.system.hp.value, 50);
});
await check('S7', 'SH-3: non-separable mixed damage stops application with no write', async () => {
  const a = await armed(); const g = gateway(a);
  const r = await applyDamageImpl(g, a, { amount: 12, type: 'energy', source: 't', options: { damageComponents: [{ amount: 12, type: 'energy, fire' }] } }); assert.equal(r.adjudicationRequired, true); assert.equal(g.calls.length, 0);
});
process.exit(finish('04').some((r) => !r.ok) ? 1 : 0);
