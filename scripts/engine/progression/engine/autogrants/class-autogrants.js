/**
 * SWSE Class Auto-Grants
 * Defines starting feats and proficiencies automatically granted by each class
 */

import { ProgressionRules } from '/systems/foundryvtt-swse/scripts/engine/progression/ProgressionRules.js';

export const ClassAutoGrants = {
  'Jedi': [
    'Force Sensitivity',
    'Weapon Proficiency (Lightsabers)',
    'Weapon Proficiency (Simple Weapons)'
  ],
  'Soldier': [
    'Armor Proficiency (Light)',
    'Armor Proficiency (Medium)',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Rifles)',
    'Weapon Proficiency (Simple Weapons)'
  ],
  'Scout': [
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Rifles)',
    'Weapon Proficiency (Simple Weapons)',
    'Shake It Off*'
  ],
  'Scoundrel': [
    'Point-Blank Shot',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Simple Weapons)'
  ],
  'Noble': [
    'Linguist*',
    'Weapon Proficiency (Pistols)',
    'Weapon Proficiency (Simple Weapons)'
  ]
};

/**
 * Get auto-granted feats for a class
 * @param {string} className - Name of the class
 * @returns {string[]} - Array of feat names to auto-grant
 */
export function getClassAutoGrants(className) {
  return ClassAutoGrants[className] || [];
}

const classKey = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Whether taking this class grants its whole starting-feat package. A class definition lists what CAN be acquired, never what was:
 * only the first class does (or a new class under the Extra Starting Feats house rule). RAW multiclassing picks one feat.
 */
export function receivesClassStartingPackage(actor, classSelection) {
  const owned = [
    ...Array.from(actor?.items ?? []).filter((item) => item?.type === 'class' && Number(item.system?.level ?? 1) > 0)
      .flatMap((item) => [item.name, item.system?.classId]),
    ...(Array.isArray(actor?.system?.progression?.classLevels) ? actor.system.progression.classLevels : [])
      .filter((entry) => Number(entry?.level ?? 1) > 0)
      .flatMap((entry) => [entry.class, entry.className, entry.classId]),
  ].map(classKey).filter(Boolean);
  if (!owned.length) return true;
  const taken = [classSelection?.name, classSelection?.className, classSelection?.id, classSelection?.classId,
    typeof classSelection === 'string' ? classSelection : null].map(classKey).filter(Boolean);
  if (taken.some((key) => owned.includes(key))) return false;
  return ProgressionRules.multiclassFullStartingFeatsEnabled?.() === true;
}
