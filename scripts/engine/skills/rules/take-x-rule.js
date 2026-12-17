/**
 * Take 10 / Take 20 legality (owner ruling AUD-RQ-SKL-001; Core Rulebook p.60 Take 10, p.77 Use the Force, Special).
 *
 * Take 10 is not allowed when threatened, distracted or rushed, or when using a skill untrained, unless a specific published rule makes
 * an exception. Use the Force may take 10 under those normal conditions and may never take 20. Circumstances are facts the player or GM
 * declares (Hybrid Tabletop Adjudication Policy): `context.facts.{threatened,distracted,rushed}` as `{ value, provenance }` or booleans.
 *
 * Exceptions are read from structured declarations only (no display-name matching):
 *   - TAKE_10_ALLOWED { skillKey, evenWhenThreatenedOrRushed } (Wary Sentries): threatened and rushed do not prevent Take 10 on that skill;
 *   - TAKE_10_WHEN_RUSHED (Quick Skill): rushed does not prevent Take 10.
 * Published skill and application prohibitions (master skill audit, visually verified printed text):
 *   - Acrobatics checks can never Take 10 or Take 20 (Core p.63);
 *   - a Skill Use record may carry `take10: false` / `take20: false` (Increase Vehicle Speed, no Take 10, Core p.72; accelerated
 *     climbing, no Take 20, Core p.64). The record is the declaration; nothing is inferred from display names.
 * Other Take 20 conditions (time, consequences of failure) are table-adjudicated and are not decided here.
 */
export const SKILL_TAKE_X_PROHIBITIONS = Object.freeze({
  acrobatics: Object.freeze({ take10: 'Core p.63', take20: 'Core p.63' })
});

function skillUseProhibits(skillUse, mode) {
  if (!skillUse || typeof skillUse !== 'object') return false;
  return skillUse[mode] === false || skillUse.system?.[mode] === false;
}
const factValue = (f) => (f && typeof f === 'object' && 'value' in f ? f.value === true : f === true);

export function collectTakeXExceptions(actor) {
  const out = [];
  for (const item of actor?.items ?? []) {
    if (item?.system?.disabled === true) continue; // a disabled feat grants no exception
    const meta = item?.system?.abilityMeta ?? {};
    for (const list of [meta.rules, meta.teamworkRules, meta.skillUseRules]) {
      for (const rule of Array.isArray(list) ? list : []) {
        if (rule?.type === 'TAKE_10_ALLOWED' || rule?.type === 'TAKE_10_WHEN_RUSHED') out.push({ ...rule, sourceId: item.id, sourceName: item.name });
      }
    }
  }
  return out;
}

export function takeXRule({ actor, skillKey, actionType, context = {} }, result) {
  if (actionType !== 'take10' && actionType !== 'take20') return result;
  result.diagnostics.rulesTriggered.push('takeXRule');
  const refuse = (reason, code) => { result.allowed = false; result.reason = reason; result.diagnostics.blockedBy = code; return result; };

  if (actionType === 'take20' && skillKey === 'useTheForce') return refuse('Use the Force checks can never Take 20.', 'UseTheForceNoTake20');
  const mode = actionType === 'take10' ? 'Take 10' : 'Take 20';
  if (SKILL_TAKE_X_PROHIBITIONS[skillKey]?.[actionType]) {
    return refuse(`${skillKey === 'acrobatics' ? 'Acrobatics' : skillKey} checks can never ${mode} (${SKILL_TAKE_X_PROHIBITIONS[skillKey][actionType]}).`, `${actionType === 'take10' ? 'Take10' : 'Take20'}ProhibitedForSkill`);
  }
  if (skillUseProhibits(context.skillUse, actionType)) {
    const label = context.skillUse?.label ?? context.skillUse?.name ?? context.skillUse?.application ?? context.skillUse?.system?.application ?? 'This skill use';
    return refuse(`${label} cannot ${mode}.`, `${actionType === 'take10' ? 'Take10' : 'Take20'}ProhibitedForSkillUse`);
  }
  if (actionType === 'take10' && result.trained === false) return refuse('You cannot Take 10 on a skill you are using untrained.', 'Take10Untrained');
  const facts = context.facts ?? {};
  const exceptions = collectTakeXExceptions(actor);

  // Quick Skill (KOTOR CG p.34): ONE use per encounter, shared by its two alternatives (Take 10 when rushed; Take 20 in half the time).
  // The engine reports the use (`result.encounterUse`); the canonical caller records it (skill-encounter-use.js). The half-time Take 20 is
  // a declared context (`facts.quickSkill`); the elapsed time is table-adjudicated and never tracked. Identity is the one declared rule.
  const quickSkill = exceptions.find((e) => e.type === 'TAKE_10_WHEN_RUSHED');
  const quickSkillUse = quickSkill ? { featureKey: `skill-quick-skill-${quickSkill.sourceId ?? quickSkill.sourceName}`, sourceId: quickSkill.sourceId ?? null, sourceName: quickSkill.sourceName ?? 'Quick Skill', oncePer: 'encounter' } : null;
  if (actionType === 'take20') {
    if (factValue(facts.quickSkill)) {
      if (!quickSkillUse) return refuse('Quick Skill is not available to this character.', 'QuickSkillUnavailable');
      if (result.trained === false) return refuse('Quick Skill applies only to a trained skill.', 'QuickSkillUntrained');
      result.encounterUse = quickSkillUse;
    }
    return result;
  }
  if (actionType !== 'take10') return result;

  const lifted = new Set();
  let rushedLiftedByOther = false;
  for (const e of exceptions) {
    if (e.type === 'TAKE_10_ALLOWED' && (!e.skillKey || e.skillKey === skillKey) && e.evenWhenThreatenedOrRushed === true) { lifted.add('threatened'); lifted.add('rushed'); rushedLiftedByOther = true; }
    if (e.type === 'TAKE_10_WHEN_RUSHED') lifted.add('rushed');
  }
  // Quick Skill's use is spent only when its exception is what permits a rushed Take 10.
  if (quickSkillUse && factValue(facts.rushed) && !rushedLiftedByOther) result.encounterUse = quickSkillUse;
  for (const circumstance of ['threatened', 'distracted', 'rushed']) {
    if (factValue(facts[circumstance]) && !lifted.has(circumstance)) {
      return refuse(`You cannot Take 10 while ${circumstance}.`, `Take10${circumstance[0].toUpperCase()}${circumstance.slice(1)}`);
    }
  }
  return result;
}
