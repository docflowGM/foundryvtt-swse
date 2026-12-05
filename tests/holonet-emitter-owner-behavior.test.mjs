import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
// F-HOL-004 / PKG-F3: the droid and ship emitters identify the owning player through the canonical V2 field system.ownedByActorId (written by the
// asset grant / acquisition paths). They previously read system.ownedBy / system.attachedTo, which nothing writes, so they returned at the owner check
// and never notified anyone. Behavioral: the real emitter handlers run with a stubbed user list and emission service; no legacy-field fallback exists.
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry ??= {}; foundry.utils ??= {}; foundry.utils.randomID ??= (n = 16) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');

const { HolonetEmissionService } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-emission-service.js');
const { DroidEmitter } = await import('/systems/foundryvtt-swse/scripts/holonet/emitters/droid-emitter.js');
const { ShipEmitter } = await import('/systems/foundryvtt-swse/scripts/holonet/emitters/ship-emitter.js');
const { ownerActorIdOf } = await import('/systems/foundryvtt-swse/scripts/holonet/emitters/changed-path.js');

const emitted = [];
HolonetEmissionService.emit = async (opts) => { const record = opts.createRecord(); emitted.push({ dedupeKey: opts.dedupeKey, record }); return { ok: true }; };
globalThis.game = { users: [{ id: 'u-pc', character: { id: 'PC1' } }, { id: 'u-other', character: { id: 'PC2' } }] };

assert.equal(ownerActorIdOf({ system: { ownedByActorId: 'PC1' } }), 'PC1');
assert.equal(ownerActorIdOf({ system: { ownedBy: 'legacy', attachedTo: 'legacy' } }), null, 'legacy field names are not read');
assert.equal(ownerActorIdOf(null), null);

const droid = (hp, owner) => ({ id: 'd1', name: 'R2', type: 'droid', system: { hp: { value: hp, max: 20 }, ...(owner ? { ownedByActorId: owner } : {}) } });
// damage: baseline 20 then 12
await DroidEmitter.onUpdateActor(droid(20, 'PC1'), { system: { hp: { value: 20 } } });
emitted.length = 0;
await DroidEmitter.onUpdateActor(droid(12, 'PC1'), { system: { hp: { value: 12 } } });
assert.equal(emitted.length, 1, 'the owning player is notified of droid damage');
assert.match(JSON.stringify(emitted[0].record.audience ?? {}), /u-pc/, 'audience is the owning user');
assert.doesNotMatch(JSON.stringify(emitted[0].record.audience ?? {}), /u-other/);
assert.match(JSON.stringify(emitted[0].record), /PC1/, 'the record names the owning actor');

// a droid with no canonical owner (or only the retired fields) notifies nobody
emitted.length = 0;
await DroidEmitter.onUpdateActor({ ...droid(5), system: { hp: { value: 5, max: 20 }, ownedBy: 'PC1' } }, { system: { hp: { value: 5 } } });
assert.equal(emitted.length, 0, 'retired ownedBy field does not identify an owner');
await DroidEmitter.onUpdateActor(droid(5), { system: { hp: { value: 5 } } });
assert.equal(emitted.length, 0, 'an unowned droid notifies nobody');

// ship
const ship = (hp, owner) => ({ id: 's1', name: 'Falcon', type: 'vehicle', system: { hp: { value: hp, max: 50 }, ...(owner ? { ownedByActorId: owner } : {}) } });
await ShipEmitter.onUpdateActor(ship(50, 'PC2'), { system: { hp: { value: 50 } } });
emitted.length = 0;
await ShipEmitter.onUpdateActor(ship(30, 'PC2'), { system: { hp: { value: 30 } } });
assert.ok(emitted.length >= 1, 'the owning player is notified of ship damage');
assert.match(JSON.stringify(emitted[0].record.audience ?? {}), /u-other/);
emitted.length = 0;
await ShipEmitter.onUpdateActor({ ...ship(10), system: { hp: { value: 10, max: 50 }, attachedTo: 'PC2' } }, { system: { hp: { value: 10 } } });
assert.equal(emitted.length, 0, 'retired attachedTo field does not identify an owner');
console.log('holonet-emitter-owner-behavior OK');
