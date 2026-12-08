import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm-1', name: 'GM' }, actors: new Map() } });
// F-NPC-001: GM manual grant/revoke read-modify-writes of followerSlots run under the per-owner FIFO lock, so a concurrent grant and revoke cannot lose an update.
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { FollowerSlotService, buildManualFollowerSlot } = await import('../scripts/engine/crew/follower-slot-service.js');
const SYS = 'foundryvtt-swse';
const existing = buildManualFollowerSlot({ grantedByUserId: 'gm-1' });
const owner = { id: 'O1', name: 'Owner', type: 'character', flags: { [SYS]: { followerSlots: [existing] } },
  getFlag(scope, key) { return this.flags?.[scope]?.[key]; } };
const original = ActorEngine.updateActor;
// a slow write widens the race window: without the lock both calls read [existing] and the second write drops the first one's change
ActorEngine.updateActor = async (actor, data) => {
  await new Promise(r => setTimeout(r, 15));
  for (const [path, value] of Object.entries(data)) { const [, scope, key] = path.split('.'); actor.flags[scope][key] = value; }
  return actor;
};
try {
  const grant = FollowerSlotService.grantManualFollowerSlot(owner);
  const revoke = FollowerSlotService.revokeManualFollowerSlot(owner, existing.id);
  const [granted] = await Promise.all([grant, revoke]);
  const final = owner.flags[SYS].followerSlots;
  assert.equal(final.length, 1, 'one slot remains: the grant and the revoke both took effect');
  assert.equal(final[0].id, granted.id, 'the remaining slot is the newly granted one');
} finally { ActorEngine.updateActor = original; }
console.log('follower-slot-manual-writes-serialized OK');
