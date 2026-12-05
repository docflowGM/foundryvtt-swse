import { patchDocument } from "/systems/foundryvtt-swse/scripts/core/document-api-v13.js";
import { ActorEngine } from "/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js";

/**
 * F-TAL-001: write state onto an item. An item OWNED by an actor goes through ActorEngine.updateOwnedItems (governed context + recalculation, so
 * attack/damage readers see the new state); an unowned item has no actor to govern and is updated directly.
 * @param {Item} item
 * @param {object} updates dotted-path update data, e.g. { 'flags.foundryvtt-swse.forceItem': {...} }
 */
export async function updateOwnedItemState(item, updates) {
  const owner = item?.actor ?? item?.parent ?? null;
  if (owner?.items && item.id) return ActorEngine.updateOwnedItems(owner, [{ _id: item.id, ...updates }]);
  // unowned item (no actor to govern): the shared document wrapper performs the direct update
  return patchDocument(item, updates);
}
