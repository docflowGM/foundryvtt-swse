/**
 * Which actor's turn just ended (F-TAL-003).
 *
 * Foundry's `combatTurn` hook arguments are (combat, updateData, updateOptions): updateData carries only { round, turn }, never a combatant or actor. A
 * listener that reads `arg2.combatant` / `arg2.actor` therefore never finds anyone. The project's established pattern (force-power-hooks) is the
 * `updateCombat` hook plus `combat.previous`, which names the combatant whose turn just ended. Pure leaf: no imports.
 * @param {Combat} combat
 * @returns {Actor|null}
 */
export function previousCombatantActor(combat) {
  const previous = combat?.previous;
  const id = previous?.combatantId;
  if (!id) return null;
  return combat.combatants?.get?.(id)?.actor ?? null;
}

/** True when an `updateCombat` diff means the turn or round advanced. */
export function turnAdvanced(changed) {
  return changed?.turn !== undefined || changed?.round !== undefined;
}
