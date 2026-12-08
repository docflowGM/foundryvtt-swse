import { CANONICAL_SKILL_DEFS } from "/systems/foundryvtt-swse/scripts/utils/skill-normalization.js";
/**
 * Training rule: the ONE training answer for skill permission (Skill Engine V2, SE-R3).
 *
 * "Trained" is the considered-trained state of the derived skill row (DerivedCalculator: the raw trained flag, ranked mode, Logic
 * Upgrade and the talent grants it recognizes), never a caller's own reading of `system.skills[key].trained`. Whether untrained use is
 * permitted comes from the derived row too (`canUseUntrained`, which includes the droid untrained-skill list), falling back to the skill
 * definition. A skill application marked trained-only (`trainedOnly` on the Skill Use) requires training regardless of the skill.
 */
export function isConsideredTrained(actor, skillKey) {
  const derived = actor?.system?.derived?.skills?.[skillKey];
  if (derived && typeof derived.trained === 'boolean') return derived.trained;
  return actor?.system?.skills?.[skillKey]?.trained === true;
}

export function skillUseIsTrainedOnly(skillUse) {
  if (!skillUse) return false;
  const v = skillUse.trainedOnly ?? skillUse.system?.trainedOnly ?? skillUse._source?.system?.trainedOnly ?? skillUse.requiresTraining;
  return v === true || String(v).toLowerCase() === 'true';
}

/** An Aid Another check: declared on the request (`aidAnother`) or by the Skill Use being rolled. */
export function isAidAnotherCheck(context = {}) {
  const use = context.skillUse;
  return context.aidAnother === true || use?.aidAnother === true || use?.system?.aidAnother === true || use?._source?.system?.aidAnother === true;
}

export function trainingRule({ actor, skillKey, context = {} }, result) {
  const derived = actor?.system?.derived?.skills?.[skillKey];
  const raw = actor?.system?.skills?.[skillKey];
  if (!derived && !raw) return result; // unknown skill: other rules / the caller decide

  const skillDef = context.skillDef ?? globalThis.CONFIG?.SWSE?.skills?.[skillKey] ?? {};
  const allowedUntrained = typeof derived?.canUseUntrained === 'boolean' ? derived.canUseUntrained : skillDef.untrained !== false;
  const trained = isConsideredTrained(actor, skillKey);
  result.trained = trained;
  result.diagnostics.rulesTriggered.push('trainingRule');

  if (!trained && !allowedUntrained && (skillDef.untrainedAidAnother ?? CANONICAL_SKILL_DEFS[skillKey]?.untrainedAidAnother) === true && isAidAnotherCheck(context)) {
    // a published exception for the helper only (Mechanics: October 2008 errata); every other check of the skill still needs training
    result.warnings.push(`Untrained Aid Another on ${skillDef.label ?? skillKey} (published exception)`);
    return result;
  }
  if (!trained && !allowedUntrained) {
    result.allowed = false;
    result.reason = `${skillDef.label ?? skillKey} can only be used by a character trained in it.`;
    result.diagnostics.blockedBy = 'RequiresTraining';
    return result;
  }
  if (!trained && skillUseIsTrainedOnly(context.skillUse)) {
    result.allowed = false;
    result.reason = `${context.skillUse?.name ?? 'This application'} requires training in ${skillDef.label ?? skillKey}.`;
    result.diagnostics.blockedBy = 'ApplicationRequiresTraining';
    return result;
  }
  if (!trained) result.warnings.push('You are untrained in this skill');
  return result;
}
