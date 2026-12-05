/**
 * Vehicle crew position display data.
 * Presentation-only: position labels and the skills each position lists. Crew assignment authority is
 * VehicleCrewAssignmentService (system.crewPositions); skill and attack math lives in the crew skill router.
 * Removed (VC-11): duplicate skill-bonus calculation, a zeroed maneuver placeholder, an unsourced
 * "level 5+ can fill multiple positions" rule, and an unused roster builder, none of which had a caller.
 */

export class VehicleCrewPositions {
  /**
   * Position requirements mapping
   * Defines which skills and actions are available for each crew position
   */
  static POSITION_SKILLS = {
    pilot: {
      required: ['pilot'],
      beneficial: ['useTheForce'],
      display: 'Pilot'
    },
    copilot: {
      required: ['pilot'],
      beneficial: [],
      display: 'Copilot'
    },
    gunner: {
      required: ['mechanics', 'useComputer'],
      beneficial: [],
      display: 'Gunner'
    },
    shields: {
      required: ['useComputer', 'mechanics'],
      beneficial: [],
      display: 'Shield Operator'
    },
    engineer: {
      required: ['useComputer', 'mechanics'],
      beneficial: [],
      display: 'Engineer'
    },
    commander: {
      required: [],
      beneficial: ['knowledge_tactics', 'perception'],
      display: 'Commander'
    }
  };

  /**
   * Format skill name for display
   * @private
   */
  static _formatSkillName(skillKey) {
    const nameMap = {
      'pilot': 'Pilot',
      'useTheForce': 'Use the Force',
      'useComputer': 'Use Computer',
      'mechanics': 'Mechanics',
      'knowledge_tactics': 'Knowledge (Tactics)',
      'perception': 'Perception'
    };

    return nameMap[skillKey] || skillKey.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  /**
   * Get position display name
   * @param {string} position - Position key
   * @returns {string} Display name
   */
  static getPositionDisplayName(position) {
    return this.POSITION_SKILLS[position]?.display || position;
  }
}

export default VehicleCrewPositions;
