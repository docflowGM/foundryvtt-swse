/**
 * Dice Console category launchers. These only choose a canonical workflow and hand the actor to it: the runners are the same ones
 * /swse uses (bound by the roll owners), so the pre-roll dialog, calculation and chat card all come from the existing authority.
 * Nothing here calculates a modifier or rolls dice.
 */
export const MECHANICAL_KINDS = Object.freeze(['initiative', 'skill', 'ability']);
export const ABILITY_OPTIONS = Object.freeze([['str', 'Strength'], ['dex', 'Dexterity'], ['con', 'Constitution'], ['int', 'Intelligence'], ['wis', 'Wisdom'], ['cha', 'Charisma']]
  .map(([key, label]) => Object.freeze({ key, label })));

export function skillOptionsFor(actor) {
  return Object.entries(actor?.system?.skills ?? {})
    .map(([key, s]) => ({ key, label: s?.label ?? key }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

const canRoll = (actor, user) => user?.isGM === true || actor?.testUserPermission?.(user, 'OWNER') === true;

/** @returns {Promise<{status:'ok'|'cancelled'|'no-actor'|'denied'|'bad-key'|'unsupported'|'unavailable', message?:string}>} */
export async function launchMechanicalRoll({ kind, key = null, actor, user, rollers } = {}) {
  if (!MECHANICAL_KINDS.includes(kind)) return { status: 'unsupported', message: `No mechanical roll workflow for "${kind}".` };
  if (!actor) return { status: 'no-actor', message: 'No actor: select a token or assign a character.' };
  if (!canRoll(actor, user)) return { status: 'denied', message: `You do not own ${actor.name}.` };
  if (kind === 'skill' && !skillOptionsFor(actor).some((o) => o.key === key)) return { status: 'bad-key', message: `Unknown skill "${key ?? ''}".` };
  if (kind === 'ability' && !ABILITY_OPTIONS.some((o) => o.key === key)) return { status: 'bad-key', message: `Unknown ability "${key ?? ''}".` };
  const runner = rollers?.[kind];
  if (typeof runner !== 'function') return { status: 'unavailable', message: 'That roll workflow is not available in this session.' };
  const out = await runner(actor, kind === 'initiative' ? undefined : key);
  return { status: out?.cancelled === true ? 'cancelled' : 'ok' };
}
