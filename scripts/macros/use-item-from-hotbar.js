/**
 * Hotbar item use (FC-088).
 * Routes a hotbar press to existing canonical paths only. No new use rules:
 * item types without an existing use path produce an explicit warning.
 */
export async function useHotbarItem(item) {
  const actor = item?.actor;
  if (!actor) {
    ui.notifications?.warn?.('This item is not owned by an actor.');
    return null;
  }

  if (item.type === 'poison') {
    return actor.useItem(item);
  }

  if (item.type === 'weapon') {
    const sheet = actor.sheet;
    if (typeof sheet?._runCanonicalAttackWithPreroll !== 'function') {
      ui.notifications?.warn?.(`${item.name}: attack is unavailable from the hotbar for this actor; use the sheet.`);
      return null;
    }
    return sheet._runCanonicalAttackWithPreroll(item, { source: 'hotbar' });
  }

  ui.notifications?.warn?.(`${item.name} has no hotbar use yet; open the actor sheet.`);
  return null;
}
