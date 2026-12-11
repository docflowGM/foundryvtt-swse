/**
 * Once-per-encounter action talents (F10) whose ONLY deterministic parts are the printed action cost and the encounter limit.
 * Certified text (packs/talents.db):
 *  - Surge (Scum and Villainy p.17): "Once per encounter, you can use a swift action to move up to your speed."
 *  - Make a Break for It (Scum and Villainy): "Once per encounter, while on or in a vehicle, you can move up to one-half your speed or move the vehicle
 *    up to one-half its speed if you are the pilot, as a swift action. This movement does not provoke attacks of opportunity."
 *  - Weak Point (KotOR Campaign Guide p.28): "Once per encounter, you can use a swift action to ignore the Damage Reduction of a single target within
 *    your line of sight for the rest of your turn."
 *  - Seize Object (Legacy Era Campaign Guide p.29): "Once per encounter as a move action, you can attempt to seize a held, carried, or worn object from an
 *    adjacent target by making a Disarm attack, with a +10 bonus on your attack roll. ..."
 * The movement, the damage-reduction bypass and the Disarm attack are resolved at the table with the published rules; the chat card says so and
 * Foundry never claims it applied them. Pack action cards for Make a Break for It list a MOVE action (certified text: swift): the gate charges the
 * certified cost. Shared gate: scripts/engine/feats/encounter-action-gate.js.
 */
import { useEncounterAction, canUseEncounterAction, ENCOUNTER_ACTION_IO, hasItem } from "/systems/foundryvtt-swse/scripts/engine/feats/encounter-action-gate.js";

export const ENCOUNTER_ACTION_TALENTS = Object.freeze({
  'Surge': { key: 'talent:surge', label: 'Surge', actionType: 'swift', requires: [], tableResolved: ['move up to your speed'] },
  'Make a Break for It': {
    key: 'talent:make-a-break-for-it', label: 'Make a Break for It', actionType: 'swift',
    requires: [{ key: 'aboardVehicle', label: 'You are on or in a vehicle' }],
    tableResolved: ['move up to half your speed, or the vehicle up to half its speed if you are the pilot; the movement does not provoke attacks of opportunity']
  },
  'Weak Point': {
    key: 'talent:weak-point', label: 'Weak Point', actionType: 'swift',
    requires: [{ key: 'targetInLineOfSight', label: 'The single target is within your line of sight' }],
    tableResolved: ['ignore that target\'s Damage Reduction for the rest of your turn']
  },
  'Seize Object': {
    key: 'talent:seize-object', label: 'Seize Object', actionType: 'move',
    requires: [{ key: 'adjacentTarget', label: 'The target is adjacent' }, { key: 'freeHand', label: 'You have a free hand' }, { key: 'notInPlaceOfDisarm', label: 'This is not used in place of the disarm action' }],
    tableResolved: ['make the Disarm attack with a +10 bonus on the attack roll; on success you hold the object', 'you cannot conceal the use of this talent from the target']
  }
});

export class EncounterActionTalentActions {
  static can(actor, talentName, io = ENCOUNTER_ACTION_IO) {
    const def = ENCOUNTER_ACTION_TALENTS[talentName];
    if (!def || !hasItem(actor, 'talent', talentName)) return { allowed: false, reason: 'no-talent' };
    return { allowed: canUseEncounterAction(actor, def.key, io).available, reason: 'already-used-this-encounter' };
  }

  static async use(actor, talentName, { declared = {}, io = ENCOUNTER_ACTION_IO } = {}) {
    const def = ENCOUNTER_ACTION_TALENTS[talentName];
    if (!def || !hasItem(actor, 'talent', talentName)) return { success: false, reason: 'no-talent' };
    return useEncounterAction(actor, def, { declared, io });
  }
}

export default EncounterActionTalentActions;
