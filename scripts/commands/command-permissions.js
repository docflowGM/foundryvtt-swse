/**
 * Permission policy for commands. Pure; the user/actor access is injected so it can be tested offline.
 * The same check must be repeated inside the authoritative operation (the dispatcher check is not the only gate).
 * OWNER_LEVEL mirrors CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER.
 */
export const OWNER_LEVEL = 3;

export function userIsGM(user) { return user?.isGM === true; }

export function actorOwnedBy(actor, user) {
  if (!actor || !user) return false;
  if (typeof actor.testUserPermission === 'function') return actor.testUserPermission(user, 'OWNER') === true;
  return Number(actor.ownership?.[user.id] ?? actor.ownership?.default ?? 0) >= OWNER_LEVEL;
}

/** @returns {{ok:boolean, reason?:string}} */
export function checkCommandPermission(def, { user, actors = [] } = {}) {
  if (!user) return { ok: false, reason: 'No user context.' };
  if (def.permission === 'gm') return userIsGM(user) ? { ok: true } : { ok: false, reason: 'This is a GM-only command.' };
  if (def.permission === 'owner' && !userIsGM(user)) {
    const denied = actors.filter((a) => !actorOwnedBy(a, user));
    if (denied.length) return { ok: false, reason: `You do not own: ${denied.map((a) => a.name).join(', ')}.` };
  }
  return { ok: true };
}
