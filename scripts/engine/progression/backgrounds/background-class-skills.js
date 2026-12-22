import { expandClassSkillKeys } from '/systems/foundryvtt-swse/scripts/utils/skill-normalization.js';

/**
 * The class skills a background actually granted, as canonical skill keys: the player's resolved choice, or every listed skill
 * under the grant-all house rule. Options that were not chosen are never included. A class skill is not a trained skill.
 *
 * Accepts a pending background context or the ledger saved on the actor ({ ledger }).
 */
export function backgroundClassSkillKeys(context) {
  if (!context) return [];
  return expandClassSkillKeys([
    ...(Array.isArray(context.classSkills) ? context.classSkills : []),
    ...(Array.isArray(context.ledger?.classSkills?.granted) ? context.ledger.classSkills.granted : []),
    ...(Array.isArray(context.pendingChoices) ? context.pendingChoices : [])
      .flatMap((choice) => (Array.isArray(choice?.resolved) ? choice.resolved : [])),
  ].filter(Boolean));
}

/** Provenance rows for system.progression.classSkillSources. */
export function backgroundClassSkillSources(context, label) {
  const names = (context?.selectedBackgrounds || context?.ledger?.selectedBackgrounds || []).map((bg) => bg?.name).filter(Boolean);
  return backgroundClassSkillKeys(context).map((key) => ({ id: key, key, name: label(key), source: 'background', backgroundName: names.join(', ') || null }));
}
