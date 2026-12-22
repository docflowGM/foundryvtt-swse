import { DSPEngine } from "/systems/foundryvtt-swse/scripts/engine/darkside/dsp-engine.js";
import { DarkSideScoreAccessPolicy } from "/systems/foundryvtt-swse/scripts/engine/darkside/dark-side-score-access-policy.js";

/**
 * Dark Side Score panel view-model — extracted from PanelContextBuilder so
 * the segment-building/authorization logic is a single, lightweight,
 * dependency-thin production function that both the sheet builder and
 * tests exercise directly, rather than a test-only mirror of it.
 */

/**
 * DSP segment color by position on the track, scaled to the maximum: green (0) -> yellow-green (~25%) -> yellow (~50%) ->
 * orange (~75%) -> dark red (max). Hue falls linearly 120 -> 0; lightness lifts through the middle (so yellow reads as yellow, not
 * olive) and drops at the end for a dark-red endpoint. Every position keeps its color whatever the current score.
 * @param {number} index - Segment index (0-based)
 * @param {number} maxDSP - Maximum DSP value
 * @returns {string} HSL color string
 */
export function getDSPColor(index, maxDSP) {
  const ratio = maxDSP > 0 ? Math.min(1, Math.max(0, index / maxDSP)) : 0;
  const hue = Math.round(120 - (120 * ratio));
  const saturation = 78;
  const lightness = Math.round(40 + 12 * Math.sin(Math.PI * ratio) - 14 * ratio);
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

/**
 * Build the 0..max inclusive segment array for the Dark Side Score track.
 * @param {number} value - Current DSP value
 * @param {number} max - Maximum DSP value
 * @param {(index: number, max: number) => string} [colorResolver]
 * @returns {{index: number, filled: boolean, current: boolean, color: string}[]}
 */
export function buildDarkSideSegments(value, max, colorResolver = getDSPColor) {
  const segments = [];
  for (let i = 0; i <= max; i++) {
    segments.push({
      index: i,
      filled: i <= value,
      // Dark Side Points actually gained (1..score); position 0 is "no Dark Side Points", never a point gained.
      reached: i >= 1 && i <= value,
      current: i === value,
      color: colorResolver(i, max)
    });
  }
  return segments;
}

/**
 * Build the full darkSidePanel contract object: value, max, segments,
 * danger, canEdit, readOnlyReason.
 *
 * @param {Actor} actor
 * @param {object} [options]
 * @param {boolean} [options.sheetEditable=true]
 * @param {object} [options.user] - defaults to game.user
 * @returns {object} darkSidePanel contract
 */
export function buildDarkSidePanelContext(actor, { sheetEditable = true, user = game?.user } = {}) {
  const value = DSPEngine.getValue(actor);
  const max = DSPEngine.getMax(actor);
  const accessOptions = { user, sheetEditable };

  return {
    value,
    max,
    // A score above the maximum is shown as such (no rules change here: DSPEngine does not cap increases).
    overMax: value > max,
    segments: buildDarkSideSegments(value, max),
    danger: value >= max - 2,
    canEdit: DarkSideScoreAccessPolicy.canEdit(actor, accessOptions),
    readOnlyReason: DarkSideScoreAccessPolicy.getReadOnlyReason(actor, accessOptions)
  };
}
