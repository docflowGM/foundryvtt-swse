// A follower slot pointing at a deleted Actor is recoverable; live and reserved slots are never reopened.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true }, actors: new Map([['live', { id: 'live' }]]), settings: { get: () => false, settings: new Map() } } });
const { FollowerSlotService } = await import('/systems/foundryvtt-swse/scripts/engine/crew/follower-slot-service.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { isFollowerSlotStale } = await import('/systems/foundryvtt-swse/scripts/domain/followers/follower-slot-occupancy.js');

function owner(slots) {
  const actor = { id: `o${Math.random()}`, slots, getFlag: () => actor.slots };
  return actor;
}

test('only a deleted, unreserved occupant is reopened; provenance survives and aliases clear together', async () => {
  const real = ActorEngine.updateActor;
  ActorEngine.updateActor = async (actor, patch) => { actor.slots = patch['flags.foundryvtt-swse.followerSlots']; };
  try {
    const actor = owner([
      { id: 'gone', createdActorId: 'deleted', sourceType: 'gm-grant', templateChoices: ['defensive'] },
      { id: 'alias', npcActorId: 'deleted2', talentName: 'Inspire Loyalty' },
      { id: 'taken', createdActorId: 'live' },
      { id: 'held', createdActorId: 'deleted3', reservation: { token: 't', expiresAt: Date.now() + 60000 } }
    ]);
    for (const [id, expected] of [['gone', true], ['alias', true], ['taken', false], ['held', false]]) {
      assert.equal(await FollowerSlotService.reopenStaleSlot(actor, id), expected, id);
    }
    const [gone, alias, taken, held] = actor.slots;
    assert.deepEqual([gone.createdActorId, gone.staleActorId, gone.sourceType, gone.templateChoices], [null, 'deleted', 'gm-grant', ['defensive']]);
    assert.deepEqual([alias.npcActorId, alias.talentName], [null, 'Inspire Loyalty']);
    assert.equal(taken.createdActorId, 'live');
    assert.equal(held.createdActorId, 'deleted3');
    assert.equal(isFollowerSlotStale({ createdActorId: 'Actor.live' }, (i) => i === 'live'), false);
    assert.equal(await FollowerSlotService.reopenStaleSlot(actor, 'gone'), false, 'repeat is a no-op');
  } finally { ActorEngine.updateActor = real; }
});

test('launcher, Allies and finalization use the shared rules', () => {
  const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.match(read('scripts/apps/progression-framework/progression-entry.js'), /FollowerSlotService\.reopenStaleSlot/);
  assert.match(read('scripts/ui/shell/AlliesSurfaceService.js'), /return FollowerSlotService\.reopenStaleSlot\(actor, slotId\)/);
  const creator = read('scripts/apps/follower-creator.js');
  assert.ok(creator.indexOf("follower not created") < creator.indexOf("name: 'create-actor'"), 'species preflight precedes actor creation');
});
