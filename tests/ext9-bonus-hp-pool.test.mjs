// EXT-9 (P5C-RATCHET-AMEND-10): one bonus-HP pool (system.hp.temp) with grant provenance, non-stacking greatest value, encounter-scoped idempotent expiry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
const B = await import('/systems/foundryvtt-swse/scripts/engine/HP/bonus-hp-pool.js');

const mkActor = (temp = 0, bonus = 6) => ({ id: 'A', name: 'A', flags: { 'foundryvtt-swse': {} }, system: { hp: { value: 20, max: 40, temp, bonus } },
  getFlag(s, k) { return this.flags[s]?.[k]; } });
const writes = [];
const engine = { async updateActor(actor, data) {
  writes.push(JSON.parse(JSON.stringify(data)));
  for (const [k, v] of Object.entries(data)) {
    if (k === 'system.hp.temp') actor.system.hp.temp = v;
    else if (k.startsWith('flags.foundryvtt-swse.')) actor.flags['foundryvtt-swse'][k.slice('flags.foundryvtt-swse.'.length)] = v;
    else assert.fail(`unexpected write ${k}`);
  }
} };
const damage = (actor, n) => { actor.system.hp.temp = Math.max(0, actor.system.hp.temp - n); };   // what the damage pipeline does to the pool
const G = (identity, amount, extra = {}) => ({ amount, source: { identity, name: identity }, ...extra });

// 1. Grant: pool is hp.temp, ledger records provenance, hp.bonus (max-HP accounting) is never written.
{
  const a = mkActor(); writes.length = 0;
  const r = await B.grantBonusHp(engine, a, G('talent:vital-encouragement', 8, { combatId: 'C1', executionId: 'x1' }));
  assert.equal(r.granted, true); assert.equal(a.system.hp.temp, 8); assert.equal(a.system.hp.bonus, 6, 'max-HP accounting untouched');
  assert.equal(writes.length, 1, 'pool and ledger in ONE write'); assert.ok(!Object.keys(writes[0]).includes('system.hp.bonus'));
  const again = await B.grantBonusHp(engine, a, G('talent:vital-encouragement', 8, { combatId: 'C1', executionId: 'x1' }));
  assert.equal(again.granted, false); assert.equal(again.reason, 'already-granted'); assert.equal(writes.length, 1, 'idempotent by execution id and source identity');
}
// 2. Non-stacking: greatest value, never the sum; a smaller grant does not lower or raise it.
{
  const a = mkActor();
  await B.grantBonusHp(engine, a, G('a', 5, { combatId: 'C1' }));
  await B.grantBonusHp(engine, a, G('b', 9, { combatId: 'C1' }));
  assert.equal(a.system.hp.temp, 9);
  await B.grantBonusHp(engine, a, G('c', 4, { combatId: 'C1' }));
  assert.equal(a.system.hp.temp, 9, 'not 18, not 22');
}
// 3. Damage consumes the single pool; shadowed grants cannot revive.
{
  const a = mkActor();
  await B.grantBonusHp(engine, a, G('a', 5, { combatId: 'C1' }));
  await B.grantBonusHp(engine, a, G('b', 9, { combatId: 'C1' }));
  damage(a, 6);   // pool 9 -> 3
  assert.equal(B.readBonusHpPool(a).pool, 3);
  assert.deepEqual(B.readBonusHpPool(a).entries.map((e) => e.remaining), [3], 'entries that reach 0 are dropped; the 9-grant has 3 left');
  damage(a, 3);
  assert.equal(B.readBonusHpPool(a).entries.length, 0);
}
// 4. Encounter end removes ONLY that encounter's grants; unattributed and other-encounter bonus HP survive; idempotent.
{
  const a = mkActor(7);                                   // 7 manual / legacy bonus HP already on the actor
  await B.grantBonusHp(engine, a, G('talent:x', 10, { combatId: 'C1' }));
  await B.grantBonusHp(engine, a, G('talent:y', 4, { combatId: 'C2' }));
  assert.equal(a.system.hp.temp, 10);
  const end1 = await B.endEncounterBonusHp(engine, a, 'C1');
  assert.equal(end1.expired, 1); assert.equal(a.system.hp.temp, 7, 'falls back to the unrelated manual bonus HP, not to zero');
  const w = writes.length;
  const end2 = await B.endEncounterBonusHp(engine, a, 'C1');
  assert.equal(end2.expired, 0); assert.equal(writes.length, w, 'second end of the same encounter writes nothing');
  await B.endEncounterBonusHp(engine, a, 'C2');
  assert.equal(a.system.hp.temp, 7);
  assert.equal((await B.endEncounterBonusHp(engine, a, 'C9')).expired, 0);
  assert.equal((await B.endEncounterBonusHp(engine, a, null)).expired, 0, 'no combat id: nothing is erased');
}
// 5. External writers (legacy talents, manual entry) are kept as unattributed bonus HP and never expire by encounter end.
{
  const a = mkActor();
  await B.grantBonusHp(engine, a, G('a', 5, { combatId: 'C1' }));
  a.system.hp.temp = 12;                                   // someone typed 12 or a legacy talent wrote Math.max(...)
  assert.equal(B.readBonusHpPool(a).entries.find((e) => e.id === 'manual').remaining, 12);
  await B.endEncounterBonusHp(engine, a, 'C1');
  assert.equal(a.system.hp.temp, 12, 'unattributed bonus HP survives the encounter end');
}
// 6. No ledger at all (legacy actor): current pool is unattributed; encounter end does nothing to it.
{
  const a = mkActor(5); assert.equal((await B.endEncounterBonusHp(engine, a, 'C1')).expired, 0); assert.equal(a.system.hp.temp, 5);
}
// 7. Maximum-HP accounting is preserved across grant, consumption and expiry.
{
  const a = mkActor(0, 6);
  await B.grantBonusHp(engine, a, G('a', 5, { combatId: 'C1' })); damage(a, 2); await B.endEncounterBonusHp(engine, a, 'C1');
  assert.equal(a.system.hp.bonus, 6); assert.equal(a.system.hp.max, 40);
}
// 8. Invalid grants are refused without writing.
{
  const a = mkActor(); writes.length = 0;
  for (const g of [G('s', 0), G('s', -3), { amount: 4 }, G('', 4)]) assert.equal((await B.grantBonusHp(engine, a, g)).granted, false);
  assert.equal(writes.length, 0);
}
// 9. Wiring: the explicit end-of-encounter contract runs from the existing combat-end handler; the dead modifier path is gone; hp.bonus has no writer here.
{
  const hooks = fs.readFileSync(new URL('../scripts/infrastructure/hooks/combat-hooks.js', import.meta.url), 'utf8');
  assert.match(hooks, /endEncounterBonusHp\(ActorEngine, actor, combat\?\.id \?\? null\)/);
  const dre = fs.readFileSync(new URL('../scripts/engine/combat/damage-resolution-engine.js', import.meta.url), 'utf8');
  assert.doesNotMatch(dre, /domain: "bonusHitPoints"|bonusHpAfter|bonusHpBefore/, 'dead bonusHitPoints modifier path removed');
  const pool = fs.readFileSync(new URL('../scripts/engine/HP/bonus-hp-pool.js', import.meta.url), 'utf8');
  assert.doesNotMatch(pool.replace(/\/\*[\s\S]*?\*\//, ''), /system\.hp\.bonus/, 'the pool service never writes system.hp.bonus');
}
console.log('ext9-bonus-hp-pool: ok');
