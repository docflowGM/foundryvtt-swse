// EXT-9 review fix (P5C-RATCHET-AMEND-10): simultaneous grants and encounter-end calls on one actor are serialized, so no receipt is lost.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
const B = await import('/systems/foundryvtt-swse/scripts/engine/HP/bonus-hp-pool.js');

const mkActor = (id = 'A') => ({ id, name: id, flags: { 'foundryvtt-swse': {} }, system: { hp: { value: 20, max: 40, temp: 0, bonus: 6 } }, getFlag(s, k) { return this.flags[s]?.[k]; } });
// A deliberately DELAYED, mutating write: without serialization two calls both read the same starting ledger before either write lands.
const engine = { async updateActor(actor, data) {
  await new Promise((r) => setTimeout(r, 10));
  for (const [k, v] of Object.entries(data)) {
    if (k === 'system.hp.temp') actor.system.hp.temp = v;
    else if (k.startsWith('flags.foundryvtt-swse.')) actor.flags['foundryvtt-swse'][k.slice('flags.foundryvtt-swse.'.length)] = JSON.parse(JSON.stringify(v));
    else assert.fail(`unexpected write ${k}`);
  }
} };
const G = (identity, amount, extra = {}) => ({ amount, source: { identity, name: identity }, ...extra });
const ledger = (a) => a.flags['foundryvtt-swse'].bonusHpLedger;

// 1. Two different sources granted at once: both receipts survive, pool is the greatest.
{
  const a = mkActor();
  await Promise.all([B.grantBonusHp(engine, a, G('talent:a', 5, { combatId: 'C1', executionId: 'e1' })), B.grantBonusHp(engine, a, G('talent:b', 9, { combatId: 'C1', executionId: 'e2' }))]);
  assert.deepEqual(ledger(a).entries.map((e) => e.id).sort(), ['talent:a:e1', 'talent:b:e2'], 'neither receipt overwrote the other');
  assert.equal(a.system.hp.temp, 9, 'non-stacking greatest value'); assert.equal(ledger(a).poolWritten, 9);
}
// 2. The same grant submitted twice at once is applied once (idempotent per execution id and source).
{
  const a = mkActor();
  const [x, y] = await Promise.all([B.grantBonusHp(engine, a, G('talent:a', 6, { combatId: 'C1', executionId: 'e1' })), B.grantBonusHp(engine, a, G('talent:a', 6, { combatId: 'C1', executionId: 'e1' }))]);
  assert.deepEqual([x.granted, y.granted].sort(), [false, true]); assert.equal(ledger(a).entries.length, 1); assert.equal(a.system.hp.temp, 6);
}
// 3. A grant racing an encounter end: the end removes only the old encounter's entries and the new grant is kept (or the reverse order), never lost.
{
  const a = mkActor();
  await B.grantBonusHp(engine, a, G('talent:old', 7, { combatId: 'C1', executionId: 'o1' }));
  await Promise.all([B.endEncounterBonusHp(engine, a, 'C1'), B.grantBonusHp(engine, a, G('talent:new', 4, { combatId: 'C2', executionId: 'n1' }))]);
  assert.deepEqual(ledger(a).entries.map((e) => e.id), ['talent:new:n1'], 'C1 entry expired, the concurrent C2 grant survived');
  assert.equal(a.system.hp.temp, 4);
}
// 4. Different actors are not serialized against each other (no shared queue).
{
  const a = mkActor('A'); const b = mkActor('B'); const order = [];
  const slow = { async updateActor(actor, data) { order.push(`start-${actor.id}`); await new Promise((r) => setTimeout(r, 20)); order.push(`end-${actor.id}`); return engine.updateActor(actor, data); } };
  await Promise.all([B.grantBonusHp(slow, a, G('s', 3, { executionId: 'x' })), B.grantBonusHp(slow, b, G('s', 3, { executionId: 'x' }))]);
  assert.deepEqual(order.slice(0, 2), ['start-A', 'start-B'], 'actor B did not wait for actor A');
}
console.log('ext9b-bonus-hp-concurrency: ok');
