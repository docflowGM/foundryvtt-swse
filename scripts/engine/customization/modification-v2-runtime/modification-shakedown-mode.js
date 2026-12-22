/**
 * Full Modification Shakedown Mode (world setting `modificationV2ShakedownMode`, GM-configured, default OFF; owner decision 2026-12-22).
 *
 * When on, a GM may take EVERY installable typed definition through the ordinary Modification V2 install path (planner, slot authority,
 * TransactionEngine). Missing certification is no longer a refusal: a published value is used where one exists, and every value that is not
 * established must be ruled on by the GM for that install. Each ruling is recorded on the instance as a SHAKEDOWN TEST RULING. Nothing is certified by
 * this, no unknown becomes zero, and the setting is independent of the provisional and development workflows.
 */
export const SHAKEDOWN_SETTING = 'modificationV2ShakedownMode';
export const SHAKEDOWN_BASIS = 'SHAKEDOWN_GM_TEST';
export const SHAKEDOWN_LABEL = 'SHAKEDOWN TEST RULING';

export function isShakedownModeEnabled() {
  try { return globalThis.game?.settings?.get?.('foundryvtt-swse', SHAKEDOWN_SETTING) === true; } catch { return false; }
}
export default { SHAKEDOWN_SETTING, SHAKEDOWN_BASIS, SHAKEDOWN_LABEL, isShakedownModeEnabled };
