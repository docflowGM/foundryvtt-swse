/**
 * The steps around WeaponsEngine.attuneLightsaber: say why it cannot be done, charge the printed full-round action, and report the
 * outcome in words. The engine and ForcePointsService re-check everything themselves; nothing here replaces that gate.
 */
import { WeaponsEngine } from '/systems/foundryvtt-swse/scripts/engine/combat/weapons-engine.js';
import { ForcePointsService } from '/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js';
import { ActionEconomyConsumption } from '/systems/foundryvtt-swse/scripts/engine/combat/action/action-economy-consumption.js';

export const ATTUNEMENT_ABILITY = 'weapons:attuneLightsaber';
const REASONS = Object.freeze({
  missing: 'That lightsaber is no longer on this character.',
  not_lightsaber: 'Only a lightsaber can be attuned.',
  invalid_weapon: 'Only a lightsaber can be attuned.',
  not_builder: 'Only the character who built this lightsaber can attune it. It has no record of being built by this character; if it was, ask your GM to repair its record.',
  already_attuned: 'This lightsaber is already attuned.',
  no_force_points: 'You have no Force Point to spend.',
  attunement_error: 'The attunement could not be confirmed. Check the lightsaber and your Force Points before trying again.'
});

const flagsOf = (weapon) => weapon?.flags?.['foundryvtt-swse'] ?? {};
const current = (actor, weapon) => actor?.items?.get?.(weapon?.id) ?? null;
const inFlight = new Set();

/** Why this attunement cannot be offered, or '' when it can. */
export function attunementBlockedReason(actor, weapon) {
  const owned = current(actor, weapon);
  if (!owned) return REASONS.missing;
  if (owned.system?.subtype !== 'lightsaber') return REASONS.not_lightsaber;
  if (flagsOf(owned).builtBy !== actor.id) return REASONS.not_builder;
  if (flagsOf(owned).attunedBy) return REASONS.already_attuned;
  const verdict = ForcePointsService.authorizeSpend(actor, { useKind: 'ability-option', abilitySourceRef: ATTUNEMENT_ABILITY });
  return verdict.valid ? '' : verdict.message;
}

/** @returns {Promise<{success: boolean, message: string}>} */
export async function attuneLightsaberFromDialog(actor, weapon) {
  const key = `${actor?.id}:${weapon?.id}`;
  if (inFlight.has(key)) return { success: false, message: 'Attunement is already in progress.' };
  inFlight.add(key);
  try {
    const blocked = attunementBlockedReason(actor, weapon);
    if (blocked) return { success: false, message: blocked };
    const action = await ActionEconomyConsumption.spend(actor, 'full-round', { actionName: 'Attune Lightsaber', abilitySourceRef: ATTUNEMENT_ABILITY });
    if (action?.permitted === false) return { success: false, message: 'Attuning takes a full-round action, and you do not have one.' };
    const result = await WeaponsEngine.attuneLightsaber(actor, current(actor, weapon));
    if (result.success) return { success: true, message: 'The Force binds you to your lightsaber.' };
    // An unconfirmed write may have applied: the action is returned only when the lightsaber shows no attunement.
    if (flagsOf(current(actor, weapon)).attunedBy !== actor.id) await action?.rollback?.();
    return { success: false, message: result.reason === 'force_point_denied' ? result.message : (REASONS[result.reason] ?? REASONS.attunement_error) };
  } finally {
    inFlight.delete(key);
  }
}
