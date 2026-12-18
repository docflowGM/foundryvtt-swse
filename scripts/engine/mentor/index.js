/**
 * MENTOR JUDGMENT ENGINE - Main Entry Point
 *
 * Exports all mentor judgment subsystems:
 * - Intensity Atoms: Weighted factors for confidence judgment
 * - Decision Logger: Structured judgment capture
 * - Reason Renderer: Explanation formatting
 *
 * This is an ENGINE-LAYER module. It has no side-effects on import
 * and can be used headlessly (no UI required).
 *
 * INTEGRATION:
 * - Called from SuggestionService to explain suggestions
 * - Optional: UI can consume explanations for tooltips/panels
 * - Never influences suggestion scoring or selection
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
