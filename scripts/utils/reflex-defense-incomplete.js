/**
 * P5C-RATCHET-AMEND-39: the one shared test for a DERIVED Reflex defense record that must not decide a hit.
 * `sizeUnresolved` (AMEND-36: no recorded size) or `incomplete` (e.g. incompleteReasons includes 'shield-class-unresolved').
 * Pure and dependency-free so rolls, sheets and combat readers can all use it without an upward import.
 */
export function isReflexDefenseIncomplete(defense) {
  return defense?.sizeUnresolved === true || defense?.incomplete === true;
}
