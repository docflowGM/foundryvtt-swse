/**
 * Level-up step adapters (Mode B).
 *
 * TEST TOOLING ONLY. Level-up reuses most chargen steps (feats, talents, skills, languages, Force, ability controls), so
 * those adapters are shared. What is specific to level-up lives here:
 *   - class: which class this level goes into, chosen by the catalog intent among the classes production offers as
 *     unlocked (never a locked or unoffered class; never prestige until prestige scenarios are defined, O-9);
 *   - levelup-review: HP gain resolution through the shell's own `roll-hp` action when production says it is needed;
 *   - class surveys: optional, not answered.
 * As everywhere, the adapters never decide legality. An unreachable intent is reported, never substituted.
 */

import { CHARGEN_ADAPTERS, failNoEffect, settle, subPick } from './chargen-adapters.mjs';
import { canonicalJson } from '../core/prng.mjs';

const ownedClassNames = (actor) => [...(actor?.items ?? [])].filter((i) => i?.type === 'class').map((i) => String(i.name));

/** Classes production offers as selectable in this level-up session (unlocked, not disabled). */
export function offeredClasses(stepData) {
  return (stepData?.classes ?? [])
    .filter((c) => c?.id && c.isLocked !== true && c.isAvailable !== false && c.disabled !== true && c.cardAction?.disabled !== true)
    .map((c) => ({ id: String(c.id), name: String(c.name), isPrestige: c.isPrestige === true }));
}

/**
 * Decide the candidate pool for this level from the catalog intent. Pure (exported for tests).
 * @returns {{ pool: Array, dimension: string, reason: string|null }}
 */
export function classPoolForIntent({ offered, owned, intent }) {
  const ownedSet = new Set(owned);
  if (intent?.takeNewClassThisLevel) {
    // A new heroic base class. Prestige needs deliberate positive scenarios (O-9) and is not chosen here.
    const pool = offered.filter((c) => !c.isPrestige && !ownedSet.has(c.name));
    return { pool, dimension: 'multiclassTarget', reason: pool.length ? null : 'COVERAGE_UNREACHED' };
  }
  const pool = offered.filter((c) => ownedSet.has(c.name));
  return { pool, dimension: 'continueClass', reason: pool.length ? null : 'NO_LEGAL_CANDIDATES' };
}

async function levelupClassAdapter(ctx) {
  const { port, scenario, trace } = ctx;
  const data = await port.stepData();
  const offered = offeredClasses(data);
  const owned = ownedClassNames(port.actor);
  const { pool, dimension, reason } = classPoolForIntent({ offered, owned, intent: scenario.intent });
  trace.note('levelup-class-context', { owned, offeredCount: offered.length, intent: { track: scenario.intent.track, takeNewClassThisLevel: !!scenario.intent.takeNewClassThisLevel } });
  if (reason) {
    trace.decide({ stepId: port.currentStepId(), slot: 'class', dimension, candidates: offered.map(({ id, name }) => ({ id, name })), selectedId: null, reason });
    return reason === 'COVERAGE_UNREACHED'
      ? { ok: false, reason, detail: `no unlocked base class the actor does not already have is offered (owned: ${owned.join(', ') || 'none'})` }
      : { ok: false, reason: 'FAIL_ELIGIBILITY', detail: `none of the actor's own classes (${owned.join(', ') || 'none'}) is offered for advancement` };
  }
  const pick = await subPick(ctx, 'class', dimension, pool.map(({ id, name }) => ({ id, name })));
  const decision = trace.toJSON().decisions.at(-1);
  const before = canonicalJson(port.session.draftSelections?.class ?? null);
  await port.commitItem(pick.id);
  await settle();
  const after = canonicalJson(port.session.draftSelections?.class ?? null);
  trace.effect(decision, { changed: before !== after });
  if (!port.session.draftSelections?.class) return failNoEffect({ ...decision, selectedName: pick.name }, 'level-up class');
  return { ok: true };
}

async function levelupReviewAdapter(ctx) {
  const { port, trace } = ctx;
  const plugin = port.currentPlugin();
  // SummaryStep machinery (LevelupReviewStep extends SummaryStep): _hpGainState says whether the house rules require the
  // player to resolve HP. Roll through the shell's own roll-hp action; "use maximum" is a player choice the bot never makes.
  const before = plugin?._hpGainState ?? null;
  if (before && before.resolved !== true && before.needsResolution !== false) {
    await port.action('roll-hp', {});
    await settle();
  }
  const hp = plugin?._hpGainState ?? null;
  trace.note('hp-gain', { method: hp?.method ?? null, gain: hp?.gain ?? null, rollTotal: hp?.rollTotal ?? null, hitDie: hp?.hitDie ?? null, conMod: hp?.conMod ?? null, autoMax: hp?.autoMax ?? null, resolved: hp?.resolved ?? null, ruleLabel: hp?.ruleLabel ?? null });
  if (hp && hp.resolved !== true) return { ok: false, reason: 'FAIL_DEAD_END', detail: 'level-up HP gain is still unresolved after roll-hp' };
  return { ok: true };
}

async function surveyAdapter(ctx) {
  ctx.trace.note('survey', { stepId: ctx.port.currentStepId(), policy: 'not answered (optional)' });
  return { ok: true };
}

export const LEVELUP_ADAPTERS = Object.freeze({
  ...CHARGEN_ADAPTERS,
  class: levelupClassAdapter,
  'base-class-survey': surveyAdapter,
  'prestige-survey': surveyAdapter,
  'levelup-review': levelupReviewAdapter,
  'general-talent': CHARGEN_ADAPTERS['class-talent'],
  'share-talent': CHARGEN_ADAPTERS['force-powers'],
  'medical-secrets': CHARGEN_ADAPTERS['force-powers'],
  summary: undefined
});

export function levelupAdapterFor(stepId) {
  if (LEVELUP_ADAPTERS[stepId]) return LEVELUP_ADAPTERS[stepId];
  if (/feat/.test(stepId)) return CHARGEN_ADAPTERS['general-feat'];
  if (/talent/.test(stepId)) return CHARGEN_ADAPTERS['class-talent'];
  return null;
}
