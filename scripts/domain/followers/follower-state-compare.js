/**
 * No-change detection for follower reconciliation. A reconciliation that writes a state the actor already has still costs a
 * recalculation and a sheet render on every client, so every writer compares first. Pure.
 */

/** Deep equality that ignores object key order (Foundry does not keep it). Array order counts. */
export function sameData(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a).filter((key) => a[key] !== undefined);
  if (keys.length !== Object.keys(b).filter((key) => b[key] !== undefined).length) return false;
  return keys.every((key) => sameData(a[key], b[key]));
}

/** An isolated copy: getFlag() returns the live object, and editing it would hide the change from the update. */
export const copyData = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/**
 * The update for an object-valued flag. Foundry merges objects on update, so a removed key has to be deleted by name or it
 * stays stored and is "removed" again on the next pass.
 */
export function objectFlagUpdate(current, next) {
  const out = { ...next };
  for (const key of Object.keys(current || {})) if (!(key in next)) out[`-=${key}`] = null;
  return out;
}
