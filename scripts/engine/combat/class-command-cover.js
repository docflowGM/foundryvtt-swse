/**
 * SWSE Core: Crime Lord / Officer Command Cover.
 *
 * A +1 COVER bonus to Reflex per adjacent ally, capped by half the relevant
 * prestige class level (maximum +5). Cover bonuses do not stack.
 *
 * Spatial eligibility is GM/player adjudicated, never inferred from token
 * geometry. The declared count lives in combatStatus, not derived defenses.
 */
const arrayOf = collection => {
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection?.contents)) return collection.contents;
  return collection && typeof collection[Symbol.iterator] === 'function'
    ? Array.from(collection) : [];
};
const isClass = (item, name) => item?.type === 'class'
  && (String(item?.name || '').toLowerCase() === name
    || String(item?.system?.classId || '').toLowerCase() === name.replace(/ /g,'-'));
function classLevel(actor, name) {
  const candidates = arrayOf(actor?.items).filter(item => isClass(item,name.toLowerCase()));
  if (candidates.length !== 1) return 0;
  const n = Number(candidates[0].system?.level);
  return Number.isInteger(n) && n > 0 ? n : 0;
}
function ownsFeature(actor, featureKey) {
  return arrayOf(actor?.items).some(item => item?.type === 'feat'
    && item?.system?.sourceType === 'class-feature'
    && item?.system?.featureKey === featureKey);
}
export function commandCoverLimit(actor) {
  const candidates = [
    ['Officer','officer.commandCover'],
    ['Crime Lord','crimeLord.commandCover'],
  ];
  return candidates.reduce((best,[name,key]) => {
    if (!ownsFeature(actor,key)) return best;
    const level = classLevel(actor,name);
    return Math.max(best,Math.min(5,Math.floor(level/2)));
  },0);
}
/**
 * The table declares how many allies qualify. This system never calculates
 * adjacency from tokens, grid size, elevation, distance or walls.
 */
export function evaluateCommandCover({ defender, adjacentAllies = null } = {}) {
  const cap = commandCoverLimit(defender);
  if (!cap) return { bonus: 0, adjacentAllies: 0, cap };
  if (!Number.isInteger(adjacentAllies) || adjacentAllies < 0 || adjacentAllies > 99) {
    return { bonus: 0, adjacentAllies: 0, cap, unresolved: true };
  }
  return { bonus: Math.min(cap, adjacentAllies), adjacentAllies, cap };
}

/** Read only a GM/player declaration; never infer nearby allies from the scene. */
export function declaredCommandCoverBonus(defender, { adjacentAllies = null } = {}) {
  if (!defender) return 0;
  let declared = adjacentAllies;
  if (declared === null) {
    let status = null;
    try { status = defender.getFlag?.('foundryvtt-swse', 'combatStatus'); } catch (_err) { /* fall back to raw flag */ }
    status ??= defender.flags?.['foundryvtt-swse']?.combatStatus ?? {};
    declared = status.commandCoverAdjacentAllies;
  }
  return evaluateCommandCover({ defender, adjacentAllies: declared }).bonus;
}

/** Legacy name retained for older integrations. It never looks at tokens. */
export const sceneCommandCoverBonus = declaredCommandCoverBonus;
