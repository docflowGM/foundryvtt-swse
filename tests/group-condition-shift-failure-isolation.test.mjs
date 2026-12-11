// Shared declared-group Condition Track executor (Hold Steady, Regroup, Focus Terror): action cost, once-per-encounter limit, per-member permission,
// per-member failure isolation, and rollback when no member could be updated. Failure-first for the pre-existing behavior, where the action and the
// encounter use were spent before any member update and a throwing update escaped with both already consumed.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.game = { ...(globalThis.game ?? {}), combat: { started: true, id: 'c1', round: 1 }, settings: { get: () => false }, user: { isGM: true } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ActionEconomyPersistence } = await import('/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-persistence.js');
const { ConditionTrackFeatActions } = await import('/systems/foundryvtt-swse/scripts/engine/feats/condition-track-feat-actions.js');

ActorEngine.updateActorFlags = async (a, scope, key, value) => { await a.setFlag(scope, key, value); }; // the tracker's clear goes through the ActorEngine flag boundary
const calls = []; let failIds = new Set();
ActorEngine.applyConditionShift = async (a, d, s) => { if (failIds.has(a.id)) throw new Error('update refused'); calls.push({ id: a.id, delta: d, source: s }); return { applied: d, newCondition: Math.max(0, a.system.conditionTrack.current + d) }; };
const flags = {};
const mk = (id, ct, extra = {}) => ({ id, name: id, items: [], system: { conditionTrack: { current: ct } }, ...extra,
  getFlag(scope, key) { return flags[`${id}.${scope}.${key}`]; }, async setFlag(scope, key, v) { flags[`${id}.${scope}.${key}`] = v; return this; } });
const turn = {}; // per-actor stored turn state
ActionEconomyPersistence.getTurnState = (a) => ActionEconomyPersistence.normalizeTurnState(turn[a.id] ?? ActionEconomyPersistence.startTurn(), a);
ActionEconomyPersistence.commitConsumption = async (a, c, res, meta) => { turn[a.id] = { ...res.turnState, history: [...(res.turnState.history ?? []), { metadata: meta }] }; };
ActionEconomyPersistence.undoLast = async (a) => { const h = [...(turn[a.id]?.history ?? [])]; h.pop(); turn[a.id] = ActionEconomyPersistence.startTurn(); turn[a.id].history = h; return { allowed: true }; };
const swiftLeft = (a) => ActionEconomyPersistence.getTurnState(a).remaining.swift;
const run = (leader, def) => ConditionTrackFeatActions.declaredGroupConditionShift(leader, { name: 'Focus Terror', useKey: 'k-ft', cost: { swift: 1 }, steps: 2, ...def });

// 1. normal use: spends one Swift Action, marks the encounter use, +2 steps, rider runs for members at the top too
let leader = mk('lead', 0); const riders = [];
const startSwift = swiftLeft(leader);
let r = await run(leader, { members: [mk('a', 3), mk('b', 0)], riderForAtTop: true, afterEach: async (m) => riders.push(m.id) });
assert.equal(r.success, true); assert.equal(r.failed.length, 0); assert.equal(r.partial, false);
assert.deepEqual(calls.map((c) => [c.id, c.delta]), [['a', -2]]);
assert.deepEqual(riders.sort(), ['a', 'b'], 'the rider applies to a member already at the top');
assert.equal(swiftLeft(leader), startSwift - 1, 'one Swift Action is spent');
assert.equal((await run(leader, { members: [mk('a', 3)] })).reason, 'used-this-encounter');

// 2. partial failure: one refused member does not stop the others and is reported; action and use stay spent
calls.length = 0; leader = mk('lead2', 0); failIds = new Set(['bad']);
r = await run(leader, { members: [mk('good', 2), mk('bad', 2), mk('deny', 2, { canUserModify: () => false })] });
assert.equal(r.success, true); assert.equal(r.partial, true);
assert.deepEqual(r.moved.map((m) => m.id), ['good']);
assert.deepEqual(r.failed.map((f) => [f.id, f.reason]), [['bad', 'update refused'], ['deny', 'permission']]);
assert.equal(swiftLeft(leader), startSwift - 1);

// 3. total failure: nothing updated -> the Swift Action and the encounter use are rolled back
calls.length = 0; leader = mk('lead3', 0); failIds = new Set(['x', 'y']);
r = await run(leader, { members: [mk('x', 2), mk('y', 1, { canUserModify: () => false })] });
assert.equal(r.success, false); assert.equal(r.reason, 'no-member-updated');
assert.equal(r.failed.length, 2); assert.deepEqual(r.rolledBack, { action: true, use: true });
assert.equal(swiftLeft(leader), startSwift, 'the Swift Action is refunded');
failIds = new Set();
assert.equal((await run(leader, { members: [mk('x', 2)] })).success, true, 'the encounter use is available again after a total failure');

// 4. no Swift Action left: refused before anything is changed
calls.length = 0; leader = mk('lead4', 0); { const t = ActionEconomyPersistence.startTurn(); for (const k of Object.keys(t.remaining)) t.remaining[k] = 0; turn[leader.id] = t; }
r = await run(leader, { members: [mk('m', 2)] });
assert.equal(r.success, false); assert.equal(r.reason, 'insufficient-action'); assert.equal(calls.length, 0);

// 5. declared members are required
assert.equal((await run(mk('lead5', 0), { members: [] })).reason, 'no-declared-members');
console.log('group-condition-shift-failure-isolation OK');
