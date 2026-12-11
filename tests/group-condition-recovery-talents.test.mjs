// Hold Steady (squad) and Regroup (squadron vehicles): "once per encounter, as a standard action, move all members +1 step on the condition track"
// (certified talent text). Squad/squadron membership has no authority in the system, so the group is declared by the player/GM; the engine owns the
// Standard Action, the once-per-encounter limit and the Condition Track step (ActorEngine.applyConditionShift, stubbed to record the call).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), combat: null, settings: { get: () => false }, user: { isGM: true } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ActionEconomyPersistence } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js');
const { ConditionTrackFeatActions } = await import('/systems/foundryvtt-swse/scripts/engine/feats/condition-track-feat-actions.js');

const calls = [];
ActorEngine.applyConditionShift = async (a, d, s) => { calls.push({ id: a.id, delta: d, source: s }); return { applied: d }; };
const flags = {};
const mk = (id, ct, talents = []) => ({ id, name: id, items: talents.map((n) => ({ id: `t-${n}`, type: 'talent', name: n, system: {} })), system: { conditionTrack: { current: ct } },
  getFlag(scope, key) { return flags[`${id}.${scope}.${key}`]; }, async setFlag(scope, key, v) { flags[`${id}.${scope}.${key}`] = v; return this; } });
ActorEngine.updateActorFlags = async (a, scope, key, value) => { flags[`${a.id}.${scope}.${key}`] = value; };
ActorEngine.setActorFlag = ActorEngine.updateActorFlags;

for (const talent of ['Hold Steady', 'Regroup']) {
  calls.length = 0; globalThis.game.combat = null;
  const leader = mk('lead', 0, [talent]);
  assert.equal(ConditionTrackFeatActions.canGroupConditionRecovery(leader, talent).hasRule, true);
  assert.equal(ConditionTrackFeatActions.canGroupConditionRecovery(mk('x', 0), talent).hasRule, false, 'needs the talent');
  assert.equal((await ConditionTrackFeatActions.groupConditionRecovery(mk('x', 0), talent, [mk('m', 2)])).success, false);
  assert.equal((await ConditionTrackFeatActions.groupConditionRecovery(leader, talent, [])).success, false, 'a declared group is required');
  const r = await ConditionTrackFeatActions.groupConditionRecovery(leader, talent, [mk('a', 2), mk('b', 1), mk('c', 0), mk('a', 2)]);
  assert.equal(r.success, true);
  assert.deepEqual(calls.map((c) => [c.id, c.delta]), [['a', -1], ['b', -1]], 'each declared member moves +1 step once; duplicates and members at the top are skipped');
  assert.deepEqual(r.skipped.map((s) => s.name), ['c']);
}

// in combat: one Standard Action, once per encounter
calls.length = 0;
globalThis.game.combat = { started: true, id: 'c1', round: 1 };
let stored = null;
ActionEconomyPersistence.getTurnState = (a) => ActionEconomyPersistence.normalizeTurnState(stored ?? ActionEconomyPersistence.startTurn(), a);
ActionEconomyPersistence.commitConsumption = async (a, c, res) => { stored = res.turnState; };
const lead = mk('lead2', 0, ['Hold Steady']);
const first = await ConditionTrackFeatActions.groupConditionRecovery(lead, 'Hold Steady', [mk('m', 3)]);
assert.equal(first.success, true); assert.equal(first.actionResult.consumed.standard, 1, 'a Standard Action is spent');
const again = await ConditionTrackFeatActions.groupConditionRecovery(lead, 'Hold Steady', [mk('m', 3)]);
assert.equal(again.success, false); assert.equal(again.reason, 'used-this-encounter');
assert.equal(calls.length, 1, 'the second use applies nothing');
console.log('group-condition-recovery-talents OK');
