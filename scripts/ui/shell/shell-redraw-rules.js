/**
 * Which open shell surfaces repaint on which sync event (FC-104, FC-108).
 *
 * One table of pure rules shared by the two hosts that listen for sync events: the actor sheet shell (ShellHost) and
 * the GM Datapad. A rule only answers "should this surface repaint for this event"; the host decides how (debounced,
 * through its own requestSurfaceRender so scroll/UI state is preserved and renders coalesce). UI state only, no actor writes.
 */

const isGameEvent = (syncData = {}) => {
  const type = String(syncData?.type || '');
  return type.startsWith('game-') || syncData?.source === 'games';
};

/** Actor sheet shell: home and messenger repaint on any holonet sync (unchanged); games repaints on game events. */
export function sheetSurfaceRedrawsOnHolonetSync(surfaceId, syncData = {}) {
  if (surfaceId === 'home' || surfaceId === 'messenger') return true;
  if (surfaceId === 'games') return isGameEvent(syncData);
  return false;
}

/** Actor sheet shell surfaces that show data of the owner's other actors (followers) or the owner's own derived state. */
const SHEET_ACTOR_SURFACES = new Set(['allies', 'mentor']);

/**
 * FC-108: Allies and Mentor repaint when an actor update can change what they show.
 * `relation` is 'self' (the sheet's own actor) or 'related' (a follower/minion/beast assigned to it); unrelated actors never repaint.
 * Flag-only changes count for Allies (follower slots, assignments live in flags); cosmetic-free diffs do not.
 */
export function sheetSurfaceRedrawsOnActorUpdate(surfaceId, changes = {}, relation = 'unrelated') {
  if (!SHEET_ACTOR_SURFACES.has(surfaceId)) return false;
  if (relation !== 'self' && relation !== 'related') return false;
  if (!changes || typeof changes !== 'object') return false;
  const has = (v) => v && typeof v === 'object' && Object.keys(v).length > 0;
  if (surfaceId === 'mentor') return relation === 'self' && (has(changes.system) || has(changes.flags));
  return has(changes.system) || has(changes.flags) || 'name' in changes || 'img' in changes;
}

/** Is `updated` this owner's own actor, or an ally assigned to it (follower slot, assigned ally, beast owner)? */
export function actorUpdateRelation(owner, updated) {
  if (!owner?.id || !updated?.id) return 'unrelated';
  if (owner.id === updated.id) return 'self';
  const NS = 'foundryvtt-swse';
  const f = updated.flags?.[NS] ?? {};
  if (f.assignedAllyOwnerId === owner.id || f.beast?.ownerId === owner.id || updated.system?.npcProfile?.owner?.actorId === owner.id) return 'related';
  const slots = owner.flags?.[NS]?.followerSlots;
  if (Array.isArray(slots) && slots.some((s) => s && (s.actorId === updated.id || s.id === updated.id))) return 'related';
  return 'unrelated';
}

/** GM Datapad pages that show holonet-delivered records (new requests, approvals). */
const DATAPAD_HOLONET_PAGES = new Set(['home', 'approvals']);
/** GM Datapad pages that show actor values (hit points, credits). */
const DATAPAD_ACTOR_PAGES = new Set(['home', 'healing']);

export function datapadPageRedrawsOnHolonetSync(pageId, _syncData = {}) {
  return DATAPAD_HOLONET_PAGES.has(pageId);
}

/** `changes` is the diff passed to the updateActor hook; flag-only or cosmetic updates do not repaint. */
export function datapadPageRedrawsOnActorUpdate(pageId, changes = {}) {
  if (!DATAPAD_ACTOR_PAGES.has(pageId)) return false;
  return Boolean(changes && typeof changes === 'object' && changes.system && Object.keys(changes.system).length);
}
