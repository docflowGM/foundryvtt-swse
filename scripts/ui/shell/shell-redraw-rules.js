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
