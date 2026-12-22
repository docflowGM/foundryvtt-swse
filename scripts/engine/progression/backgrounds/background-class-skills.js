import { KNOWLEDGE_SKILL_KEYS, expandClassSkillKeys, isKnowledgeWildcard } from '/systems/foundryvtt-swse/scripts/utils/skill-normalization.js';

const asArray = (value) => (Array.isArray(value) ? value : []);

function backgroundClassSkillRefs(context) {
  return [
    ...asArray(context?.classSkills),
    ...asArray(context?.ledger?.classSkills?.granted),
    ...asArray(context?.pendingChoices).flatMap((choice) => asArray(choice?.resolved)),
  ].filter(Boolean);
}

/**
 * The class skills a background actually granted, as canonical skill keys: the player's resolved choice, or every listed skill
 * under the grant-all house rule. Options that were not chosen are never included. A class skill is not a trained skill.
 *
 * "Knowledge (Any)" in a background is ONE Knowledge skill the player names (owner ruling BG-RQ-001), so an unnamed one grants nothing.
 * `saved: true` reads a ledger already stored on an actor: one saved before that ruling keeps the Knowledge skills it had.
 *
 * Accepts a pending background context or the ledger saved on the actor ({ ledger }).
 */
export function backgroundClassSkillKeys(context, { saved = false } = {}) {
  const refs = backgroundClassSkillRefs(context);
  return expandClassSkillKeys(saved ? refs : refs.filter((ref) => !isKnowledgeWildcard(ref)));
}

/**
 * The skills an occupation's +2 on untrained checks covers: all its relevant skills, where "Knowledge (Any)" is one named Knowledge skill
 * (owner ruling BG-RQ-002). The Knowledge skill taken as the class skill is that skill; otherwise the player names one (`named`), which
 * grants no class skill. Until one is named the entry stays "Knowledge (Any)". Never says anything about class skills or training.
 */
export function occupationUntrainedSkills(choice, named = null) {
  const listed = asArray(choice?.occupationUntrainedBonus?.applicableSkills);
  const classPick = asArray(choice?.resolved).find((skill) => !isKnowledgeWildcard(skill) && !listed.includes(skill)
    && KNOWLEDGE_SKILL_KEYS.includes(expandClassSkillKeys([skill])[0]));
  return listed.map((skill) => (isKnowledgeWildcard(skill) ? classPick || named || skill : skill));
}

/** Why a pending background cannot be applied yet: it has "Knowledge (Any)" but no Knowledge skill was named. Null when it can. */
export function unnamedKnowledgeIssue(context) {
  const unnamedBonus = (choice) => occupationUntrainedSkills(choice).some(isKnowledgeWildcard);
  if (!backgroundClassSkillRefs(context).some(isKnowledgeWildcard) && !asArray(context?.pendingChoices).some(unnamedBonus)) return null;
  const names = asArray(context.pendingChoices)
    .filter((choice) => asArray(choice?.resolved).some(isKnowledgeWildcard) || unnamedBonus(choice))
    .map((choice) => choice.sourceBackgroundName).filter(Boolean);
  return `Select ${names.join(' and ') || 'the background'} again and name one Knowledge skill.`;
}

/** Provenance rows for system.progression.classSkillSources. */
export function backgroundClassSkillSources(context, label, options = {}) {
  const names = (context?.selectedBackgrounds || context?.ledger?.selectedBackgrounds || []).map((bg) => bg?.name).filter(Boolean);
  return backgroundClassSkillKeys(context, options).map((key) => ({ id: key, key, name: label(key), source: 'background', backgroundName: names.join(', ') || null }));
}
