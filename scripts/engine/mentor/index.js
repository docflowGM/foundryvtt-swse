/**
 * MENTOR JUDGMENT ENGINE - Entry Point (barrel)
 *
 * Re-exports:
 * - Intensity atoms: the live exports of mentor-intensity-atoms.js (constants and level/scale helpers)
 * - Reason renderer: explanation formatting (mentor-reason-renderer.js)
 *
 * NOT re-exported: mentor-decision-logger.js (non-operational dev tooling; see the note below).
 *
 * STATUS: this barrel currently has NO importers. SuggestionService and the mentor modules import the specific modules
 * they use. Intensity is computed by MentorReasonSelector, not here. Preserved as an entry point, not a runtime dependency.
 *
 * This is an ENGINE-LAYER module with no side-effects on import.
 */

// Intensity atoms: the live exports of mentor-intensity-atoms.js. (calculateIntensity / isValidAtom / filterValidFactors /
// INTENSITY_LEVEL_LIST were referenced here but never existed; intensity is computed by MentorReasonSelector.)
export {
  INTENSITY_ATOMS,
  INTENSITY_ATOM_LIST,
  INTENSITY_LEVELS,
  INTENSITY_SCALE,
  getIntensityLevel,
  getIntensityScale,
  isValidIntensityAtom
} from "/systems/foundryvtt-swse/scripts/engine/mentor/mentor-intensity-atoms.js";

// Decision logging (mentor-decision-logger.js) is intentionally NOT re-exported: it is dev tooling that depends on a
// never-implemented calculateIntensity(factors) scoring function (owner decision pending; see
// docs/audits/architecture-remediation-tracker.md, "Mentor/Archetype ownership"). Importing it would fail module linking.

// Reason rendering: explanation formatting
export {
  formatReasoning,
  formatShort,
  formatVerbose,
  formatDebug,
  hasSignificantIntensity,
  getIntensityDescription
} from "/systems/foundryvtt-swse/scripts/engine/mentor/mentor-reason-renderer.js";
