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
  if (actionType !== 'take10') return result;

  const facts = context.facts ?? {};
  const exceptions = collectTakeXExceptions(actor);
  const lifted = new Set();
  for (const e of exceptions) {
    if (e.type === 'TAKE_10_ALLOWED' && (!e.skillKey || e.skillKey === skillKey) && e.evenWhenThreatenedOrRushed === true) { lifted.add('threatened'); lifted.add('rushed'); }
    if (e.type === 'TAKE_10_WHEN_RUSHED') lifted.add('rushed');
  }
  for (const circumstance of ['threatened', 'distracted', 'rushed']) {
    if (factValue(facts[circumstance]) && !lifted.has(circumstance)) {
      return refuse(`You cannot Take 10 while ${circumstance}.`, `Take10${circumstance[0].toUpperCase()}${circumstance.slice(1)}`);
    }
  }
  return result;
}
