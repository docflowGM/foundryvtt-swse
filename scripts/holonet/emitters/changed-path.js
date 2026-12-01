/**
 * Change-diff readers for the actor-update emitters (F-HOL-004).
 * Foundry's `updateActor` hook passes the EXPANDED diff ({ system: { hp: { value } } }); the emitters used to read flattened keys
 * (`changes['system.hp']`), which never match, so they never fired. These helpers read either shape and treat a value of 0 as a change.
 */
function expandedLookup(changes, path) {
  let node = changes;
  for (const part of String(path).split('.')) {
    if (node == null || typeof node !== 'object' || !(part in node)) return { found: false };
    node = node[part];
  }
  return { found: true, value: node };
}

/** True when `path` (dot notation) is present in the diff, expanded or flattened. */
export function hasChangedPath(changes, path) {
  if (!changes || typeof changes !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(changes, path)) return true;
  if (expandedLookup(changes, path).found) return true;
  // a flattened child of the path (e.g. 'system.hp.value' answers a question about 'system.hp')
  return Object.keys(changes).some((key) => key.startsWith(`${path}.`));
}

/** True when any of the dot paths changed. */
export function hasAnyChangedPath(changes, paths = []) {
  return paths.some((path) => hasChangedPath(changes, path));
}

/**
 * The owning actor id of a droid / starship asset (F-HOL-004). The canonical owner field is `system.ownedByActorId` (written by AssetGrantService,
 * the store acquisition and the GM approval grants). There is no legacy-field fallback: V2 is a clean cutover (D-22).
 */
export function ownerActorIdOf(actor) {
  return actor?.system?.ownedByActorId ?? null;
}
