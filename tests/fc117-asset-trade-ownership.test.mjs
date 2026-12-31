import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, call: () => {} };
foundry.utils.randomID ??= (n = 16) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
foundry.utils.deepClone = (v) => JSON.parse(JSON.stringify(v));

// FC-117: ownership moves with a traded ship/droid (owner ruling 2026-12-31). Driven through the production resolver HolonetMessengerService._gmResolveAssetTransfer
// (accept) -> _executeAtomicTradeSettlement -> _executeAssetTransfer -> credit leg + _moveOwnedAssets. Document stores are modeled with Foundry's MERGE semantics
// for `ownership` (a plain assignment leaves old keys; `-=key: null` deletes). OFFLINE ONLY.
const { HolonetMessengerService: S } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-messenger-service.js');
const { HolonetStorage } = await import('/systems/foundryvtt-swse/scripts/holonet/subsystems/holonet-storage.js');
const { TransactionEngine } = await import('/systems/foundryvtt-swse/scripts/engine/store/transaction-engine.js');
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
let n = 0; const ok = (m) => console.log(`  [${++n}] ${m} OK`);

const setDeep = (o, path, v) => { const k = path.split('.'); let c = o; while (k.length > 1) { const p = k.shift(); c[p] = (c[p] && typeof c[p] === 'object') ? c[p] : {}; c = c[p]; } const last = k[0]; if (last.startsWith('-=')) delete c[last.slice(2)]; else c[last] = v; };
function applyUpdate(actor, upd) { // dotted keys set; `ownership` objects MERGE with `-=` deletes; other objects replace at the dotted path
  for (const [k, v] of Object.entries(upd)) {
    if (k === 'ownership') { for (const [uk, lv] of Object.entries(v)) { if (uk.startsWith('-=')) delete actor.ownership[uk.slice(2)]; else actor.ownership[uk] = lv; } }
    else if (k === 'system' || k === 'flags') { for (const [kk, vv] of Object.entries(v)) actor[k][kk] = JSON.parse(JSON.stringify(vv)); }
    else setDeep(actor, k, v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
  }
}
const mkActor = (id, name, type, o = {}) => { const a = { id, name, type, uuid: `Actor.${id}`, ownership: { default: 0 }, system: {}, flags: {}, items: [], effects: [], prototypeToken: {}, img: null, ...o };
  a.toObject = () => JSON.parse(JSON.stringify({ name: a.name, img: a.img, system: a.system, flags: a.flags, ownership: a.ownership, prototypeToken: a.prototypeToken, items: [], effects: [] })); return a; };
const users = { gm1: { id: 'gm1', isGM: true, name: 'GM' }, uSeller: { id: 'uSeller', isGM: false, name: 'Seller' }, uBuyer: { id: 'uBuyer', isGM: false, name: 'Buyer' } };
const SYS = 'foundryvtt-swse';
function world({ withAssetOwnership = false } = {}) {
  const seller = mkActor('S1', 'Seller PC', 'character', { ownership: { default: 0, uSeller: 3 }, system: { credits: 100, ownedActors: [{ id: 'V1', uuid: 'Actor.V1', type: 'vehicle' }], relationships: [{ id: 'V1', uuid: 'Actor.V1', type: 'asset-vehicle' }] } });
  const buyer = mkActor('B1', 'Buyer PC', 'character', { ownership: { default: 0, uBuyer: 3 }, system: { credits: 5000, ownedActors: [], relationships: [] } });
  const ship = mkActor('V1', 'Ship', 'vehicle', { ownership: { default: 0, uSeller: 3, gm1: 3 }, system: { ownedByActorId: 'S1', ownedByActorName: 'Seller PC', storeAcquisition: { ownerActorId: 'S1' }, crewPositions: { pilot: { actorId: 'S1', name: 'Seller PC' } }, ...(withAssetOwnership ? { assetOwnership: { shared: true, primaryOwnerActorId: 'S1', ownerActorIds: ['S1'], accessActorIds: ['S1'] } } : {}) }, flags: { [SYS]: { storeAcquisition: { ownerActorId: 'S1' } } } });
  return { S1: seller, B1: buyer, V1: ship };
}
let actors = world(); let me = users.gm1;
globalThis.game = { get user() { return me; }, users: { get: (id) => users[id] ?? null, contents: Object.values(users), filter: (f) => Object.values(users).filter(f) }, actors: { get: (id) => actors[id] ?? null }, settings: { get: () => false } };
const log = []; let failCredit = false; let failOwnershipWrite = false; let creditCalls = 0;
TransactionEngine.executeCreditTransfer = async (ctx) => { creditCalls++; if (failCredit) return { success: false, error: 'insufficient credits' }; const f = actors[ctx.fromActor.id], t = actors[ctx.toActor.id]; f.system.credits -= ctx.amount; t.system.credits += ctx.amount; return { success: true, amount: ctx.amount, transferId: 'tx1' }; };
ActorEngine.updateActor = async (actor, upd) => { if (failOwnershipWrite && actor.type === 'vehicle' && upd.ownership && upd['system.ownedByActorId']) throw new Error('ownership write refused'); log.push(['update', actor.id, Object.keys(upd)]); applyUpdate(actor, upd); return actor; };
ActorEngine.applyMutationPlan = async (actor, plan) => { applyUpdate(actor, plan.set ?? {}); return actor; };
ActorEngine.deleteEmbeddedDocuments = async () => []; ActorEngine.createEmbeddedDocuments = async () => [];
S._publishReceiptMessage = async () => {}; S._publishSystemMessage = async () => {}; S._ensureGmObservers = () => {};
S._isRequesterGm = () => true;
let record; HolonetStorage.getRecord = async () => record; HolonetStorage.saveRecord = async (m) => { record = m; };
const offer = (extra = {}) => ({ id: 'T1', kind: 'ownedAssetTransfer', status: 'pendingRecipient', fromActorId: 'S1', toActorId: 'B1', fromRecipientId: 'player:uSeller', toRecipientId: 'player:uBuyer', assets: [{ id: 'V1', uuid: 'Actor.V1', name: 'Ship' }], trade: { requestedCredits: 1000 }, ...extra });
const accept = () => { record = record ?? null; return S._gmResolveAssetTransfer({ thread: { id: 'TH' }, recordId: 'R1', action: 'accept-asset-transfer', requesterId: 'gm1', senderRecipientId: 'gm:gm1' }); };
const fresh = (o) => { actors = world(o); record = { id: 'R1', metadata: { assetTransfer: offer() } }; creditCalls = 0; failCredit = false; failOwnershipWrite = false; log.length = 0; };
const ownerKeys = (a) => Object.entries(a.ownership).filter(([k, v]) => k !== 'default' && v >= 3).map(([k]) => k).sort();

// 1. trade of a ship moves ownership with the credits
fresh(); assert.equal(await accept(), true);
assert.equal(actors.S1.system.credits, 1100); assert.equal(actors.B1.system.credits, 4000, 'credits moved');
assert.equal(actors.V1.system.ownedByActorId, 'B1'); assert.ok(ownerKeys(actors.V1).includes('uBuyer'), 'buyer user is OWNER of the ship');
ok('ship trade moves ownership with the credits');
// 2. seller keeps no owner permission; GM stays; seller no longer links the asset
assert.equal(actors.V1.ownership.uSeller, undefined, 'seller permission deleted, not merged'); assert.equal(actors.V1.ownership.gm1, 3, 'GM entry kept');
assert.equal(actors.S1.system.ownedActors.length, 0); assert.equal(actors.B1.system.ownedActors[0].id, 'V1');
ok('seller keeps no owner permission; GM stays; owner links moved');
// 3. what stays: provenance and crew roster are untouched (documented), the record shows the move
assert.equal(actors.V1.system.storeAcquisition.ownerActorId, 'S1', 'purchase provenance is evidence only and is not rewritten');
assert.equal(actors.V1.system.crewPositions.pilot.actorId, 'S1', 'crew roster is operational and is left for the new owner/GM to reassign');
assert.equal(actors.V1.flags[SYS].holonetAssetTransfer.toActorId, 'B1');
ok('crew roster and provenance stay; transfer marker recorded');
// 4. replay of the same transfer: no second move or credit
const creditsAfter = creditCalls; assert.equal(await accept(), false); assert.equal(creditCalls, creditsAfter, 'terminal transfer is refused'); assert.equal(actors.S1.system.credits, 1100);
record.metadata.assetTransfer.status = 'pendingRecipient'; assert.equal(await accept(), false, 'even a reopened record fails: the seller no longer owns the ship'); assert.equal(actors.S1.system.credits, 1100); assert.equal(actors.B1.system.credits, 4000);
ok('replayed trade does not transfer or charge twice');
// 5. concurrent double accept: one settles
fresh(); const [r1, r2] = await Promise.all([accept(), accept()]); assert.equal([r1, r2].filter(Boolean).length, 1); assert.equal(actors.B1.system.credits, 4000, 'charged once');
ok('simultaneous accepts settle once');
// 6. credit failure leaves ownership untouched
fresh(); failCredit = true; assert.equal(await accept(), false);
assert.equal(actors.V1.system.ownedByActorId, 'S1'); assert.equal(actors.V1.ownership.uSeller, 3); assert.equal(actors.V1.ownership.uBuyer, undefined); assert.equal(actors.S1.system.ownedActors.length, 1);
ok('credit failure: ownership and links unchanged');
// 7. ownership failure refunds the credits and restores ownership (atomic)
fresh(); failOwnershipWrite = true; assert.equal(await accept(), false);
assert.equal(actors.S1.system.credits, 100, 'seller credit leg refunded'); assert.equal(actors.B1.system.credits, 5000, 'buyer refunded');
assert.equal(actors.V1.system.ownedByActorId, 'S1'); assert.equal(actors.V1.ownership.uSeller, 3); assert.equal(actors.V1.ownership.uBuyer, undefined); assert.equal(actors.S1.system.ownedActors.length, 1); assert.equal(actors.B1.system.ownedActors.length, 0);
ok('ownership failure refunds credits and restores seller ownership');
// 8. a failure AFTER the ownership write (verification) rolls the buyer permission back off the asset
fresh(); const origLink = ActorEngine.applyMutationPlan; let calls = 0;
ActorEngine.applyMutationPlan = async (a, p) => { if (a.id === 'B1' && ++calls === 1) throw new Error('link write failed'); return origLink(a, p); };
assert.equal(await accept(), false); ActorEngine.applyMutationPlan = origLink;
assert.equal(actors.V1.ownership.uBuyer, undefined, 'buyer key removed by rollback (merge-safe)'); assert.equal(actors.S1.system.credits, 100);
ok('late failure rolls back without leaving the buyer on the asset');
// 9. GM-granted asset records: the seller is removed from assetOwnership too, so the records no longer contradict each other
fresh({ withAssetOwnership: true }); assert.equal(await accept(), true);
const ao = actors.V1.system.assetOwnership; assert.equal(ao.primaryOwnerActorId, 'B1'); assert.deepEqual(ao.ownerActorIds, ['B1']); assert.deepEqual(ao.accessActorIds, []);
ok('assetOwnership primary/co-owner/access lists no longer name the seller');
// 10. GM override: the Trade Console actions do not touch ownership
fresh(); record.metadata.assetTransfer.status = 'failed'; const snap = JSON.stringify(actors.V1);
await S._gmOverrideTradeConsoleState({ thread: { id: 'TH' }, recordId: 'R1', action: 'gm-mark-trade-reconciled', requesterId: 'gm1' }).catch(() => {});
assert.equal(JSON.stringify(actors.V1), snap, 'console override writes no ownership');
ok('GM override unaffected');
console.log('fc117-asset-trade-ownership OK');
