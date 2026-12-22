/**
 * Resolve a stable content key (`weapon-lightsaber`, `species-cathar`) to the document id it has in one compendium pack.
 * Packs keep the key in `flags.foundryvtt-swse.legacyId`; `pack.getDocument` only takes the document id.
 */
const NS = 'foundryvtt-swse';

/** @returns {Promise<string|null>} the document id, or null when the pack holds no document (or several) with that key. */
export async function findDocumentIdByContentKey(pack, contentKey) {
  if (!contentKey || typeof pack?.getIndex !== 'function') return null;
  const index = await pack.getIndex({ fields: [`flags.${NS}.legacyId`] });
  const matches = Array.from(index ?? []).filter((entry) => entry?.flags?.[NS]?.legacyId === contentKey);
  return matches.length === 1 ? matches[0]._id : null;
}
