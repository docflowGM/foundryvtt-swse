import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// EXT-9 (narrow correction, P5C-RATCHET-AMEND-10): ordinary damage resolution must never write
// system.hp.bonus. hp.bonus is the max-HP accounting contribution (HP-accounting ledger input); the
// damage-absorbing pool is system.hp.temp. Before the fix applyDamageImpl unconditionally persisted
// system.hp.bonus = resolution.bonusHpAfter (initialised to 0), erasing the ledger input on every hit.

registerFoundryPathLoader();
installFoundryShimGlobals();

const { applyDamageImpl } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/damage-condition-orchestration.js');

function makeActor(extraHp = {}) {
  return {
    id: 'a1', name: 'Test', type: 'character', items: [], effects: [],
    flags: {},
    getFlag() { return undefined; },
    system: {
      size: 'medium',
      hp: { value: 30, max: 40, temp: 0, bonus: 5, ...extraHp },
      conditionTrack: { current: 0 },
      derived: { defenses: { fortitude: { total: 30 } }, damageThreshold: 30 },
      abilities: {}
    }
  };
}

for (const [label, hp, expected] of [
  ['hp.bonus 5, no temp', {}, { value: 27, temp: 0 }],            // 3 damage comes off HP
  ['hp.bonus 5 with temp pool', { temp: 4 }, { value: 30, temp: 1 }] // 3 damage is absorbed by the temp pool (4 -> 1), HP untouched
]) {
  const writes = [];
  const engine = {
    updateActor: async (_actor, updates) => { writes.push(updates); },
    _maybeResolveForcePointRescue: async () => {},
    _settleForcePointRescue: async () => {}
  };
  await applyDamageImpl(engine, makeActor(hp), { amount: 3, type: 'normal' });
  assert.equal(writes.length, 1, `${label}: exactly one actor write`);
  assert.equal(Object.prototype.hasOwnProperty.call(writes[0], 'system.hp.bonus'), false,
    `${label}: ordinary damage must not write system.hp.bonus (max-HP ledger input); wrote ${JSON.stringify(writes[0]['system.hp.bonus'])}`);
  assert.equal(writes[0]['system.hp.value'], expected.value, `${label}: resulting HP`);
  assert.equal(writes[0]['system.hp.temp'], expected.temp, `${label}: resulting temp HP pool`);
}
console.log('ext9-hp-bonus-write-regression: ok');
