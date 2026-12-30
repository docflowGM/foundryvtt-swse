// FC-083 slice tests 01: activation (swift action), active vs inactive, charges, once per encounter, max vs current SR, projection.
import assert from 'node:assert/strict';
import { check, finish, makeActor, shieldItem, derive, mitigate, InventoryEngine, stubOwnedItemWrites, spyActionEconomy } from './helpers/fc083-shield-harness.mjs';

console.log('01 activation and state');
const mk = (state, extra = {}) => { const a = makeActor({ items: [shieldItem(state)], ...extra }); return a; };

await check('A1', 'activating costs exactly one swift action, sets active, current SR = max SR, spends one charge', async () => {
  const actor = mk({ activated: false, currentSR: 0, charges: { current: 5, max: 5 } });
  const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1');
    assert.equal(r.ok, true);
    assert.deepEqual(e.spent.map(s => s.type), ['swift']);
    const s = actor.items.get('shield1').system;
    assert.equal(s.activated, true); assert.equal(s.currentSR, 10); assert.equal(s.charges.current, 4);
  } finally { w.restore(); e.restore(); }
});
await check('A2', 'no swift action available: nothing is mutated and no charge is spent', async () => {
  const actor = mk({ activated: false, currentSR: 0, charges: { current: 5, max: 5 } });
  const w = stubOwnedItemWrites(); const e = spyActionEconomy({ deny: true });
  try {
    const r = await InventoryEngine.toggleActivated(actor, 'shield1');
    assert.equal(r.ok, false); assert.equal(w.writes.length, 0);
    assert.equal(actor.items.get('shield1').system.charges.current, 5);
  } finally { w.restore(); e.restore(); }
});
await check('A3', 'zero remaining charges: activation refused, no write', async () => {
  const actor = mk({ activated: false, currentSR: 0, charges: { current: 0, max: 5 } });
  const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try { const r = await InventoryEngine.toggleActivated(actor, 'shield1'); assert.equal(r.ok, false); assert.equal(w.writes.length, 0); }
  finally { w.restore(); e.restore(); }
});
await check('A4', 'unequipped shield cannot be activated', async () => {
  const actor = mk({ equipped: false, activated: false, currentSR: 0, charges: { current: 5, max: 5 } });
  const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try { const r = await InventoryEngine.toggleActivated(actor, 'shield1'); assert.equal(r.ok, false); }
  finally { w.restore(); e.restore(); }
});
await check('A5', 'ONCE PER ENCOUNTER: activate, deactivate, re-activate in the same encounter is refused and spends no second charge', async () => {
  globalThis.game = { ...(globalThis.game ?? {}), combat: { started: true, id: 'enc-1' }, user: { id: 'u1' }, settings: { get: () => undefined } };
  const actor = mk({ activated: false, currentSR: 0, charges: { current: 5, max: 5 } });
  const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    assert.equal((await InventoryEngine.toggleActivated(actor, 'shield1')).ok, true);
    assert.equal((await InventoryEngine.toggleActivated(actor, 'shield1')).ok, true, 'deactivation stays allowed');
    const again = await InventoryEngine.toggleActivated(actor, 'shield1');
    assert.equal(again.ok, false, 'second activation in the same encounter must be refused (KOTOR CG, Energy Shields)');
    assert.equal(actor.items.get('shield1').system.charges.current, 4, 'only the first activation spent a charge');
  } finally { w.restore(); e.restore(); }
});
await check('A6', 'a NEW encounter permits activation again (charge permitting)', async () => {
  globalThis.game = { ...(globalThis.game ?? {}), combat: { started: true, id: 'enc-1' }, user: { id: 'u1' }, settings: { get: () => undefined } };
  const actor = mk({ activated: false, currentSR: 0, charges: { current: 5, max: 5 } });
  const w = stubOwnedItemWrites(); const e = spyActionEconomy();
  try {
    await InventoryEngine.toggleActivated(actor, 'shield1'); await InventoryEngine.toggleActivated(actor, 'shield1');
    globalThis.game.combat = { started: true, id: 'enc-2' };
    assert.equal((await InventoryEngine.toggleActivated(actor, 'shield1')).ok, true);
    assert.equal(actor.items.get('shield1').system.charges.current, 3);
  } finally { w.restore(); e.restore(); }
});
await check('A7', 'active worn shield projects derived.shield from the ITEM (current = item current SR, max = item max SR, item id as source)', async () => {
  const actor = mk({ currentSR: 10, shieldRating: 10 }); const d = await derive(actor);
  assert.equal(d.shield?.current, 10, 'derived.shield.current'); assert.equal(d.shield?.max, 10);
  assert.ok(JSON.stringify(d.shield).includes('shield1'), 'projection must carry the owning item id for depletion write-back');
});
await check('A8', 'max SR and current SR stay separate: damaged shield (current 5 of max 10) projects current 5, max 10', async () => {
  const actor = mk({ currentSR: 5, shieldRating: 10 }); const d = await derive(actor);
  assert.equal(d.shield?.current, 5); assert.equal(d.shield?.max, 10);
});
await check('A9', 'inactive shield (equipped, not activated) projects nothing and absorbs nothing', async () => {
  const actor = mk({ activated: false, currentSR: 0 }); await derive(actor);
  assert.equal(mitigate(actor, 12, 'energy').afterShield, 12);
});
await check('A10', 'unequipped but flagged active shield absorbs nothing', async () => {
  const actor = mk({ equipped: false, activated: true, currentSR: 10 }); await derive(actor);
  assert.equal(mitigate(actor, 12, 'energy').afterShield, 12);
});
await check('A11', 'active shield with current SR depleted to 0 absorbs nothing (no auto-recharge)', async () => {
  const actor = mk({ currentSR: 0 }); const d = await derive(actor);
  assert.equal(mitigate(actor, 12, 'energy').afterShield, 12);
  assert.ok(!((d.shield?.current ?? 0) > 0));
});
await check('A12', 'the actor carries NO independently editable SR: projecting an item shield writes nothing to actor system.shields / shieldRating / currentSR', async () => {
  const actor = mk({ currentSR: 10 }); await derive(actor);
  assert.equal(actor.system.shields, undefined); assert.equal(actor.system.shieldRating, undefined); assert.equal(actor.system.currentSR, undefined);
});
process.exit(finish('01').some(r => !r.ok) ? 1 : 0);
