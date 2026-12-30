/**
 * Vehicle house-rule control wiring (FC-030).
 *
 * Presentation-layer binding only. Mechanics stay in the protected starship
 * authorities (scripts/engine/combat/starship/**), which own their own
 * `enabled` gate. This module asks the authority whether its rule is on and,
 * when it is off, tells the user instead of calling the authority and
 * letting it return silently. It never reimplements or bypasses a rule.
 *
 * AMEND-34: the authorities answer with a structured result (`ok`, `status`,
 * `reason`, `message`). A refusal is reported to the user with its `message`
 * (unless the authority already notified); a success adds no extra notification.
 */

export const VEHICLE_RULE_CONTROLS = Object.freeze({
  'advance-phase': { rule: 'turn', label: 'Vehicle Turn Controller', event: 'click' },
  'reset-turn': { rule: 'turn', label: 'Vehicle Turn Controller', event: 'click' },
  'set-maneuver': { rule: 'pilot', label: 'Enhanced Pilot maneuvers', event: 'click' },
  'set-order': { rule: 'commander', label: 'Enhanced Commander orders', event: 'click' },
  'power-adjust': { rule: 'engineer', label: 'Enhanced Engineer power allocation', event: 'click' },
  'shield-focus': { rule: 'shields', label: 'Enhanced Shields', event: 'click' },
  'shield-equalize': { rule: 'shields', label: 'Enhanced Shields', event: 'click' },
  'repair-subsystem': { rule: 'subsystems', label: 'Starship subsystems', event: 'click' }
});

function notifyRuleOff(deps, label) {
  const loc = deps.localize?.('SWSE.ActorUI.VehicleRuleOff');
  const base = loc && loc !== 'SWSE.ActorUI.VehicleRuleOff'
    ? loc
    : 'is a house rule and is switched off in this world.';
  deps.notify?.warn?.(`${label} ${base}`);
}

/** True for a structured refusal from a starship authority (never for a success or an unrelated return value). */
export function isVehicleRefusal(result) {
  return !!result && typeof result === 'object' && (result.ok === false || result.status === 'refused');
}

function notifyRefusal(deps, result) {
  if (result.notified) return;
  deps.notify?.warn?.(result.message || `This action could not be completed (${result.reason ?? 'refused'}).`);
}

/**
 * @param {HTMLElement} root
 * @param {Actor} actor
 * @param {object} deps
 * @param {Record<string, {enabled:boolean}>} deps.rules  rule key -> authority exposing `enabled`
 * @param {Record<string, Function>} deps.run  action -> async (actor, element) performing the authority call
 * @param {object} [deps.notify]  ui.notifications
 * @param {Function} [deps.localize]
 * @param {AbortSignal} [signal]
 */
export function bindVehicleRuleControls(root, actor, deps, signal) {
  if (!root || !actor) return;
  for (const [action, spec] of Object.entries(VEHICLE_RULE_CONTROLS)) {
    root.querySelectorAll(`[data-action="${action}"]`).forEach((el) => {
      el.addEventListener(spec.event, async (ev) => {
        ev.preventDefault();
        const authority = deps.rules?.[spec.rule];
        if (!authority?.enabled) {
          notifyRuleOff(deps, spec.label);
          return;
        }
        const result = await deps.run[action](actor, ev.currentTarget ?? el);
        if (isVehicleRefusal(result)) notifyRefusal(deps, result);
      }, signal ? { signal } : undefined);
    });
  }
}
