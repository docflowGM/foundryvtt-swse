/**
 * FC-117 (owner ruling 2026-12-31: ownership moves with a traded ship or droid).
 *
 * PURE builder for the single Actor update that moves a traded droid/vehicle from the seller to the buyer. It adds no authority and performs no write:
 * the caller applies the result with ActorEngine.updateActor inside the Holonet trade's atomic settlement (credit leg + snapshot rollback).
 *
 * What "ownership moves" covers, using only fields that already exist (see droid-asset-owner.js for the four relations):
 *   - document permission map  : the buyer's owners (and any GM entry already present) are kept, every other entry - the seller's users included - is DELETED.
 *                                Foundry MERGES an `ownership` update, so a plain assignment would leave the seller as OWNER (the FC-117 defect).
 *   - current primary owner    : system.ownedByActorId/Name, system.assetOwnership.primaryOwnerActorId/Name, flags.<sys>.ownedByActorId, follower.ownerId,
 *                                npcProfile.owner.actorId - only where they exist or named the seller.
 *   - explicit co-owners/access: the seller is removed from assetOwnership.ownerActorIds and accessActorIds (leaving them would keep authority to fund/receive resale).
 * Left as is on purpose: storeAcquisition provenance (who BOUGHT it; evidence only) and system.crewPositions (an operational roster, not ownership).
 */
import { ownershipReplacement } from '/systems/foundryvtt-swse/scripts/engine/store/resale-authority.js';

const SYSTEM_ID = 'foundryvtt-swse';
const clean = v => (typeof v === 'string' ? v.trim() : '');
const clone = v => JSON.parse(JSON.stringify(v ?? null));

/** Document-permission map after the trade: the buyer's grants plus GM entries that were already on the asset. Pure. */
export function buildTradeTargetOwnership({ currentOwnership = {}, buyerOwnership = {}, isGmUser = () => false } = {}) {
  const out = { ...buyerOwnership };
  if (out.default === undefined) out.default = 0;
  for (const [key, level] of Object.entries(currentOwnership ?? {})) {
    if (key === 'default' || key.startsWith('-=')) continue;
    if (out[key] === undefined && isGmUser(key)) out[key] = level;
  }
  return out;
}

/**
 * @returns {object} an Actor update (dotted keys + `ownership` with deletions) for ActorEngine.updateActor
 */
export function buildAssetTradeOwnershipUpdate({ asset, sourceActor, targetActor, buyerOwnership, isGmUser, trade = {} } = {}) {
  const sellerId = clean(sourceActor?.id);
  const buyerId = clean(targetActor?.id);
  const buyerName = targetActor?.name ?? '';
  const targetOwnership = buildTradeTargetOwnership({ currentOwnership: asset?.ownership, buyerOwnership, isGmUser });
  const system = asset?.system ?? {};
  const flags = asset?.flags?.[SYSTEM_ID] ?? {};
  const update = {
    ownership: ownershipReplacement(asset?.ownership ?? {}, targetOwnership),
    'system.ownedByActorId': buyerId,
    'system.ownedByActorName': buyerName,
    [`flags.${SYSTEM_ID}.holonetAssetTransfer`]: { ...trade, fromActorId: sellerId, toActorId: buyerId }
  };

  const ao = system.assetOwnership;
  if (ao && typeof ao === 'object') {
    const withoutSeller = list => (Array.isArray(list) ? list : []).map(String).filter(id => id && id !== sellerId);
    update['system.assetOwnership'] = {
      ...clone(ao),
      primaryOwnerActorId: buyerId,
      primaryOwnerActorName: buyerName,
      ownerActorIds: Array.from(new Set([...withoutSeller(ao.ownerActorIds), buyerId])),
      accessActorIds: withoutSeller(ao.accessActorIds)
    };
  }
  if (clean(flags.ownedByActorId)) update[`flags.${SYSTEM_ID}.ownedByActorId`] = buyerId;
  if (clean(flags.follower?.ownerId) === sellerId) update[`flags.${SYSTEM_ID}.follower.ownerId`] = buyerId;
  if (clean(system.npcProfile?.owner?.actorId) === sellerId) update['system.npcProfile.owner.actorId'] = buyerId;
  return update;
}

/** After the write: is the stored state what the trade intended? Returns problems (empty = verified). Pure. */
export function verifyAssetTradeOwnership(asset, { sellerId, buyerId, buyerOwnership = {} } = {}) {
  const problems = [];
  if ((asset?.system?.ownedByActorId ?? null) !== buyerId) problems.push('the owner link was not moved to the buyer');
  for (const [key, level] of Object.entries(buyerOwnership)) {
    if (key === 'default') continue;
    if (Number(asset?.ownership?.[key] ?? 0) < Number(level)) problems.push(`buyer permission for ${key} is missing`);
  }
  const { single } = listIds(asset);
  if (single.some(id => id === sellerId)) problems.push('the seller is still a recorded owner');
  return problems;
}

function listIds(asset) {
  const s = asset?.system ?? {};
  const f = asset?.flags?.[SYSTEM_ID] ?? {};
  const single = [s.ownedByActorId, f.ownedByActorId, s.assetOwnership?.primaryOwnerActorId, s.npcProfile?.owner?.actorId, f.follower?.ownerId].map(clean).filter(Boolean);
  return { single };
}
