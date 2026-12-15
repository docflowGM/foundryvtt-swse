/**
 * Skill-use acceleration (Skill Engine V2): declarative reader for `ACCELERATE_SKILL_ACTION` skill-use rules.
 *
 * Published rule (Gearhead, Knights of the Old Republic Campaign Guide p.33): once per encounter, Mechanics and Use Computer checks can be
 * made more quickly. A check requiring a full-round action can be attempted as a standard action, a standard action as a move action, a move
 * action as a swift action; a check requiring several swift actions needs one fewer; a check requiring more than a full round can be attempted
 * in one-half the time at a -10 penalty on the check.
 *
 * Hybrid Tabletop Adjudication Policy: the player DECLARES that they are using the feat for this check (`declaredContext`); the engine then
 * computes the reduced action cost and the check penalty, spends the reduced action through ActionEconomyConsumption, and records the
 * encounter use. Time spans are table-resolved: the engine states "half the normal time" and never tracks a clock.
 *
 * The base cost of a skill use is read from the Skill Use record's `actionTypeRaw` (its printed time/action text). Anything the text does not
 * identify unambiguously (GM-adjudicated, variable, reaction, "or more") is NOT accelerated (fail closed, no guess). Nothing here is keyed on
 * a feat name; any record declaring the rule type is read.
 */

export const ACCELERATE_RULE_TYPE = 'ACCELERATE_SKILL_ACTION';

const norm = (v) => String(v ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
const read = (use, key) => use?.[key] ?? use?.system?.[key] ?? use?._source?.system?.[key] ?? use?._source?.[key];

/** Rules declared on the actor's items (any item carrying `abilityMeta.skillUseRules`). */
export function collectAccelerationRules(actor) {
  const out = [];
  for (const item of actor?.items ?? []) {
    // A disabled feat grants nothing (same convention as SkillFeatResolver.getSkillItems).
    if (item?.system?.disabled === true) continue;
    const list = item?.system?.abilityMeta?.skillUseRules;
    for (const rule of Array.isArray(list) ? list : []) {
      if (rule?.type === ACCELERATE_RULE_TYPE) out.push({ ...rule, sourceId: item.id ?? null, sourceName: item.name ?? null });
    }
  }
  return out;
}

/**
 * What a skill use costs, from its printed action/time text. Returns { kind, count? } with kind one of
 * 'swift' | 'move' | 'standard' | 'fullRound' | 'multiSwift' | 'longer' | 'unknown'.
 */
export function classifySkillUseBaseCost(skillUse) {
  const raw = String(read(skillUse, 'actionTypeRaw') ?? read(skillUse, 'time') ?? '').trim().toLowerCase();
  if (!raw) return { kind: 'unknown', raw };
  const multi = /^(\d+)\s*swift actions?$/.exec(raw);
  if (multi && Number(multi[1]) >= 2) return { kind: 'multiSwift', count: Number(multi[1]), raw };
  if (/^swift( action)?$/.test(raw)) return { kind: 'swift', raw };
  if (/^move( action)?$/.test(raw)) return { kind: 'move', raw };
  if (/^standard( action)?( while grabbed)?$/.test(raw)) return { kind: 'standard', raw };
  if (/^full-round( action)?$/.test(raw)) return { kind: 'fullRound', raw };
  if (/\d\s*(minutes?|mins?|hours?|days?|weeks?|months?)\b|\b(minute|hour|day|month)s?\b/.test(raw) && !/\bor more\b/.test(raw)) return { kind: 'longer', raw };
  return { kind: 'unknown', raw };
}

const STEP = Object.freeze({ fullRound: 'standard', standard: 'move', move: 'swift' });
const LABEL = Object.freeze({ standard: 'Standard Action', move: 'Move Action', swift: 'Swift Action', fullRound: 'Full-Round Action' });

export function encounterUseKey(rule) {
  return `skill-use-acceleration-${rule.sourceId ?? norm(rule.sourceName)}`;
}

/**
 * Plan for accelerating this skill use, or null when no declared rule applies. Pure: spends and records nothing.
 * `encounterUsed` is the caller's answer to the once-per-encounter question (true = already used this encounter).
 */
export function planSkillUseAcceleration(actor, skillUse, skillKey, { encounterUsed = false } = {}) {
  const key = norm(skillKey);
  const base = classifySkillUseBaseCost(skillUse);
  for (const rule of collectAccelerationRules(actor)) {
    if (!(rule.skills ?? []).some((s) => norm(s) === key)) continue;
    if (rule.oncePer === 'encounter' && encounterUsed) continue;
    const common = { sourceId: rule.sourceId, sourceName: rule.sourceName, ruleId: rule.id ?? null, skillKey, oncePer: rule.oncePer ?? null, featureKey: encounterUseKey(rule), from: base.kind };
    if (STEP[base.kind]) {
      const to = STEP[base.kind];
      return { ...common, to, spend: [{ type: to, count: 1 }], checkPenalty: 0, halfTime: false, label: `${LABEL[base.kind]} becomes ${LABEL[to]}` };
    }
    if (base.kind === 'multiSwift') {
      const reduced = base.count - Number(rule.multiSwiftReduction ?? 1);
      if (reduced < 1) continue;
      return { ...common, to: 'swift', spend: [{ type: 'swift', count: reduced }], checkPenalty: 0, halfTime: false, label: `${base.count} Swift Actions become ${reduced} Swift Action${reduced === 1 ? '' : 's'}` };
    }
    if (base.kind === 'longer') {
      const penalty = Number(rule.longTaskCheckPenalty ?? NaN);
      if (!Number.isFinite(penalty)) continue;
      return { ...common, to: 'longer', spend: [], checkPenalty: penalty, halfTime: true, label: `Half the normal time (${base.raw}) at ${penalty >= 0 ? '+' : ''}${penalty} on the check` };
    }
    // swift (nothing faster is printed) and unknown costs: not accelerated
  }
  return null;
}

/**
 * Spend the reduced action(s) before the check, roll, then record the encounter use. A refused spend rolls nothing and refunds earlier legs;
 * a check that does not complete refunds the spends and leaves the use available. Spending and the use tracker are injected
 * (production: ActionEconomyConsumption.spend and EncounterUseTracker).
 */
export async function executeAcceleratedSkillUse({ actor, plan, spend, perform, tracker = null, inCombat = false } = {}) {
  if (!plan || typeof perform !== 'function' || typeof spend !== 'function') throw new Error('Accelerated skill use requires plan, action spender and executor');
  const receipts = [];
  let recorded = false;
  const refund = async () => {
    const failed = [];
    for (const receipt of receipts.reverse()) {
      try { if ((await receipt.rollback?.()) === false) failed.push('refused'); } catch (err) { failed.push(err?.message ?? 'unknown'); }
    }
    return failed;
  };
  try {
    for (const leg of plan.spend) {
      for (let i = 0; i < leg.count; i++) {
        const receipt = await spend(actor, leg.type, { source: plan.sourceName, actionName: plan.label, index: i + 1, total: leg.count });
        if (receipt?.committed !== true && !(receipt?.noOp === true && receipt?.reason === 'out-of-combat')) throw new Error(`${plan.sourceName} action expenditure was not committed`);
        if (receipt?.committed === true) receipts.push(receipt);
      }
    }
    // The once-per-encounter limit is recorded only in an active encounter; outside combat the table tracks it.
    // Recorded BEFORE the roll so a refused or failed write rolls nothing and the check is never reported as processed without a recorded use.
    const track = plan.oncePer === 'encounter' && inCombat && !!tracker;
    if (track) {
      let marked = false;
      try { marked = (await tracker.markUsed(actor, plan.featureKey, { oncePer: 'encounter' })) === true; } catch (_err) { marked = false; }
      if (!marked) throw new Error(`${plan.sourceName} encounter use could not be recorded; accelerated check not performed`);
      recorded = true;
    }
    const result = await perform();
    if (!result) throw new Error(`${plan.sourceName} skill check did not complete; action refund required`);
    return result;
  } catch (error) {
    if (recorded) { try { await tracker.clearUse?.(actor, plan.featureKey); } catch (_err) { /* use stays recorded; GM review via the thrown error */ } }
    const failed = await refund();
    if (failed.length) throw new Error(`${plan.sourceName} action rollback INDETERMINATE; GM review required`, { cause: error });
    throw error;
  }
}
