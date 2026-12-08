import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
// PKG-E3 / F-NPC-001: FollowerSlotService.mutateFollowerSlots is the locked read-modify-write for followerSlots. Two overlapping mutations on one owner must BOTH land
// (the mutator always sees the previous write), a null result writes nothing, and different owners do not block each other. One client only (in-process FIFO lock).
const { FollowerSlotService } = await import('/systems/foundryvtt-swse/scripts/engine/crew/follower-slot-service.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const writes = [];
ActorEngine.updateActor = async (actor, data, opts) => { writes.push({ id: actor.id, source: opts?.source }); const next = data['flags.foundryvtt-swse.followerSlots']; await new Promise((r) => setTimeout(r, 5)); actor.flags['foundryvtt-swse'].followerSlots = JSON.parse(JSON.stringify(next)); };
const owner = (id, slots) => ({ id, flags: { 'foundryvtt-swse': { followerSlots: slots } }, getFlag(s, k) { return this.flags[s]?.[k]; } });
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

const a = owner('A', [{ id: 's1' }, { id: 's2' }]);
// overlapping mutations: each reads INSIDE the lock, so neither loses the other's change
await Promise.all([
  FollowerSlotService.mutateFollowerSlots(a, async (cur) => { await new Promise((r) => setTimeout(r, 10)); return cur.map((s) => (s.id === 's1' ? { ...s, createdActorId: 'x' } : s)); }, { source: 't1' }),
  FollowerSlotService.mutateFollowerSlots(a, (cur) => cur.map((s) => (s.id === 's2' ? { ...s, createdActorId: 'y' } : s)), { source: 't2' }),
]);
assert.deepEqual(a.getFlag('foundryvtt-swse', 'followerSlots'), [{ id: 's1', createdActorId: 'x' }, { id: 's2', createdActorId: 'y' }]);
assert.deepEqual(writes.map((w) => w.source), ['t1', 't2'], 'serialized in call order');
ok('overlapping slot mutations on one owner both land');

writes.length = 0;
const r = await FollowerSlotService.mutateFollowerSlots(a, () => null, { source: 't3' });
assert.equal(r.changed, false); assert.equal(writes.length, 0);
ok('a null mutator result writes nothing');

const b = owner('B', undefined);
const rb = await FollowerSlotService.mutateFollowerSlots(b, (cur) => { assert.deepEqual(cur, []); return [{ id: 'new' }]; });
assert.equal(rb.changed, true); assert.deepEqual(b.getFlag('foundryvtt-swse', 'followerSlots'), [{ id: 'new' }]);
ok('a missing slot flag reads as an empty array');

// a failing mutator never wedges the owner's chain
await assert.rejects(FollowerSlotService.mutateFollowerSlots(a, () => { throw new Error('boom'); }));
const after = await FollowerSlotService.mutateFollowerSlots(a, (cur) => [...cur, { id: 's3' }]);
assert.equal(after.slots.length, 3);
ok('a throwing mutator does not block later mutations');
await assert.rejects(FollowerSlotService.mutateFollowerSlots(a, 'not-a-function'));
process.stdout.write('follower-slot-mutate-locked: ok\n');
