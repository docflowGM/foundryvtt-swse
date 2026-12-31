/**
 * Chargen completion + advancement eligibility — the ONE resolver every progression entry point and the finalizer consume.
 *
 * Why it exists: several surfaces treated `level > 0`, a class item, a custom name or filled ability scores as proof that
 * character creation was finished. None of those prove it (a character can display Level 1 mid-chargen), and an unfinished
 * character could therefore enter LevelupShell and be certified for a level it was never entitled to.
 *
 * Evidence precedence (first match decides the *completion* evidence; the ledger check then validates it):
 *   1. system.progression.chargenComplete === true                       (written by ProgressionMetadataPlanBuilder / finalizer)
 *   2. flags.foundryvtt-swse.progression.chargen.completed.completed === true   (finalizer receipt)  or  ...chargen.completedAt set
 *   3. flags.foundryvtt-swse.progression.chargenReconciliation.attested === true (GM-attested reconciliation; see below)
 *   4. legacy markers: flags.foundryvtt-swse.chargen.completed === true, system.swse.chargenComplete === true
 * NOT evidence: level, class items, name, ability scores, a level-up receipt (a level-up never proves chargen happened).
 *
 * States:
 *   complete          explicit evidence AND a consistent class-level ledger  -> may advance
 *   incomplete        no evidence of any kind                                -> chargen
 *   legacy-unverified no marker, but a consistent multi-level ledger and no open chargen session (pre-marker / imported
 *                     characters)                                            -> may advance; NEVER silently stamped; GM may attest
 *   conflict          evidence present but the ledger contradicts it, or an unfinished chargen session sits on an actor
 *                     that claims progress                                    -> refused; GM review/reconciliation
 *   exempt            actor types governed by their own authorities (NPC statblock/nonheroic/minion)  -> not judged here
 *
 * Pure: reads only the actor-shaped object it is given.
 */

export const CHARGEN_STATES = Object.freeze({
  COMPLETE: 'complete',
  INCOMPLETE: 'incomplete',
  LEGACY_UNVERIFIED: 'legacy-unverified',
  CONFLICT: 'conflict',
  EXEMPT: 'exempt'
});

const SCOPE = 'foundryvtt-swse';
const flagsOf = actor => actor?.flags?.[SCOPE] ?? {};
const getFlag = (actor, path) => {
  const viaApi = actor?.getFlag?.(SCOPE, path);
  if (viaApi !== undefined) return viaApi;
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), flagsOf(actor));
};
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const itemsOf = actor => Array.from(actor?.items ?? []);

/** The actor types this resolver judges. NPCs keep their own authority (npc-mode-adapter / statblock guards). */
export const isJudgedActorType = type => type === 'character' || type === 'droid';

export function collectCompletionEvidence(actor) {
  const evidence = [];
  const sys = actor?.system ?? {};
  if (sys.progression?.chargenComplete === true) evidence.push('system.progression.chargenComplete');
  const receipt = getFlag(actor, 'progression.chargen.completed');
  if (receipt === true || receipt?.completed === true) evidence.push('flags.progression.chargen.completed');
  if (getFlag(actor, 'progression.chargen.completedAt')) evidence.push('flags.progression.chargen.completedAt');
  if (getFlag(actor, 'progression.chargenReconciliation')?.attested === true) evidence.push('flags.progression.chargenReconciliation');
  if (getFlag(actor, 'chargen.completed') === true) evidence.push('flags.chargen.completed (legacy)');
  if (sys.swse?.chargenComplete === true) evidence.push('system.swse.chargenComplete (legacy)');
  return evidence;
}

/** Class-level ledger: the class items, the actor level and the progression ledger must agree. */
export function inspectClassLedger(actor) {
  const sys = actor?.system ?? {};
  const classItems = itemsOf(actor).filter(i => i?.type === 'class');
  const itemLevels = classItems.map(i => Math.max(1, num(i.system?.level) || 1));
  const itemSum = itemLevels.reduce((a, b) => a + b, 0);
  const level = num(sys.level ?? sys.details?.level?.value);
  const ledgerRaw = sys.progression?.classLevels;
  const ledgerSum = Array.isArray(ledgerRaw) ? ledgerRaw.reduce((a, e) => a + Math.max(0, num(e?.level)), 0) : null;
  const problems = [];
  if (level > 0 && classItems.length === 0) problems.push('LEVEL_WITHOUT_CLASS_ITEM');
  if (classItems.length > 0 && itemSum !== level) problems.push('CLASS_LEVELS_DISAGREE_WITH_ACTOR_LEVEL');
  if (ledgerSum !== null && ledgerSum > 0 && ledgerSum !== level) problems.push('PROGRESSION_LEDGER_DISAGREES_WITH_ACTOR_LEVEL');
  return { level, classItemCount: classItems.length, itemSum, ledgerSum, consistent: problems.length === 0, problems };
}

function sessionReachedSummary(actor) {
  const session = getFlag(actor, 'progression.chargen.session');
  if (!session || typeof session !== 'object') return false;
  const step = String(session.currentStepId || session.lastStepId || '').toLowerCase();
  const done = new Set((Array.isArray(session.completedStepIds) ? session.completedStepIds : []).map(s => String(s).toLowerCase()));
  return step === 'summary' || done.has('summary');
}

function hasOpenChargenSession(actor) {
  const session = getFlag(actor, 'progression.chargen.session');
  if (!session || typeof session !== 'object') return false;
  const step = String(session.currentStepId || session.lastStepId || '').toLowerCase();
  return step !== 'summary' && step !== 'confirm' && step !== '';
}

/**
 * @returns {{state:string, canAdvance:boolean, route:'chargen'|'levelup'|'review'|'exempt', evidence:string[], problems:string[], ledger:object, reason:string}}
 */
export function resolveChargenCompletion(actor) {
  if (!actor) return { state: CHARGEN_STATES.INCOMPLETE, canAdvance: false, route: 'chargen', evidence: [], problems: ['NO_ACTOR'], ledger: null, reason: 'no actor' };
  if (!isJudgedActorType(actor.type)) {
    return { state: CHARGEN_STATES.EXEMPT, canAdvance: true, route: 'exempt', evidence: [], problems: [], ledger: null, reason: `${actor.type} progression is governed by its own authority` };
  }
  const evidence = collectCompletionEvidence(actor);
  const ledger = inspectClassLedger(actor);
  const openSession = hasOpenChargenSession(actor);
  const out = (state, canAdvance, route, problems, reason) => ({ state, canAdvance, route, evidence, problems, ledger, reason });

  if (evidence.length) {
    if (!ledger.consistent || ledger.level < 1) {
      return out(CHARGEN_STATES.CONFLICT, false, 'review', [...ledger.problems, ...(ledger.level < 1 ? ['COMPLETE_MARKER_WITHOUT_LEVEL'] : [])],
        'Chargen is marked complete but the class-level ledger contradicts it.');
    }
    return out(CHARGEN_STATES.COMPLETE, true, 'levelup', [], 'Chargen completion is recorded.');
  }

  // No explicit evidence.
  if (ledger.level <= 0) return out(CHARGEN_STATES.INCOMPLETE, false, 'chargen', [], 'New character: chargen has not been completed.');
  // Mid-chargen: the actor shows the default Level 1 but no class item has been committed yet, and a chargen session is
  // open and unfinished. That is the normal state of a character in creation, not a record conflict. Any other disagreement
  // still falls through to CONFLICT; nothing is stamped or rewritten.
  // The session may be parked at the summary step when finalization runs, so any saved chargen session counts here.
  const hasChargenSession = !!getFlag(actor, 'progression.chargen.session') && typeof getFlag(actor, 'progression.chargen.session') === 'object';
  if (hasChargenSession && ledger.classItemCount === 0 && ledger.level === 1 && ledger.problems.length === 1 && ledger.problems[0] === 'LEVEL_WITHOUT_CLASS_ITEM') {
    return out(CHARGEN_STATES.INCOMPLETE, false, 'chargen', ['OPEN_CHARGEN_SESSION'], 'An unfinished chargen session exists for this character.');
  }
  if (!ledger.consistent) {
    return out(CHARGEN_STATES.CONFLICT, false, 'review', ledger.problems, 'Level and class records disagree and no chargen completion is recorded.');
  }
  if (openSession) return out(CHARGEN_STATES.INCOMPLETE, false, 'chargen', ['OPEN_CHARGEN_SESSION'], 'An unfinished chargen session exists for this character.');
  // Pre-marker characters finalized by older builds: a saved chargen session parked at the final summary plus a class item
  // (same conservative test session-storage uses). Never stamped here.
  if (sessionReachedSummary(actor) && ledger.classItemCount > 0) {
    return out(CHARGEN_STATES.LEGACY_UNVERIFIED, true, 'levelup', ['NO_COMPLETION_MARKER'], 'Finalized before completion markers existed; advancement allowed, completion not asserted.');
  }
  // A consistent ledger spanning several levels cannot be produced by the chargen finalizer alone: it is a pre-marker or
  // imported character. Level 1 with no marker is exactly what an unfinished chargen looks like, so it is NOT trusted.
  if (ledger.level >= 2 && ledger.classItemCount > 0) {
    return out(CHARGEN_STATES.LEGACY_UNVERIFIED, true, 'levelup', ['NO_COMPLETION_MARKER'], 'No completion marker (legacy or imported character); advancement allowed, completion not asserted.');
  }
  return out(CHARGEN_STATES.INCOMPLETE, false, 'chargen', [], 'Level 1 without a completion marker is treated as unfinished chargen.');
}

/** Convenience for routing: true when ordinary level-up must NOT be offered. */
export const requiresChargenOrReview = actor => !resolveChargenCompletion(actor).canAdvance;

/**
 * Finalizer-side assertion for a level-up transaction. Returns `{ ok, code, message }`; callers refuse BEFORE any
 * ActorEngine mutation. A level-up that is a documented reconciliation session is not allowed to bypass this.
 */
export function assertLevelUpEligible(actor) {
  const r = resolveChargenCompletion(actor);
  if (r.canAdvance) return { ok: true, resolution: r };
  const code = r.state === CHARGEN_STATES.CONFLICT ? 'CHARGEN_RECORD_CONFLICT' : 'CHARGEN_NOT_COMPLETE';
  const message = r.state === CHARGEN_STATES.CONFLICT
    ? 'This character\'s progression records are inconsistent (level vs class levels). Level-up is blocked until a GM reviews it.'
    : 'Complete character creation before leveling up.';
  return { ok: false, code, message, resolution: r };
}

/**
 * Finalizer-side assertion for a CHARGEN transaction (the mirror of assertLevelUpEligible). Creation may only be finalized for a character that has
 * not finished it: any state other than INCOMPLETE (complete, legacy-unverified, conflict) is refused so a finished character cannot regenerate
 * starting credits, Force Points or HP by re-entering creation. EXEMPT actor types keep their own authorities.
 */
export function assertChargenReentryAllowed(actor) {
  const r = resolveChargenCompletion(actor);
  if (r.state === CHARGEN_STATES.INCOMPLETE || r.state === CHARGEN_STATES.EXEMPT) return { ok: true, resolution: r };
  return { ok: false, code: 'CHARGEN_ALREADY_COMPLETE', message: 'Character creation is already finished for this character; it cannot be run again. Use level-up, or ask a GM to review the records.', resolution: r };
}

/** Surface options that mark a distinct, approved workflow (not ordinary level-up): follower creation, GM repair, free-add. */
const NON_LEVELUP_MODES = new Set(['follower', 'reconcile', 'freeAdd']);

/**
 * Central surface guard. Called for every request to open the `progression` (level-up) surface, whoever asked
 * (sheet button, attribute/class/species shortcut, Holopad Home/Training, command, API, direct navigation).
 *   -> { action: 'allow' }
 *   -> { action: 'redirect', surfaceId: 'chargen', options }   incomplete character: continue creation instead
 *   -> { action: 'block', message }                            inconsistent records: GM review, never auto-routed
 */
export function resolveSurfaceGuard(actor, surfaceId, options = {}) {
  if (surfaceId !== 'progression') return { action: 'allow' };
  if (NON_LEVELUP_MODES.has(options?.mode) || options?.progressionMode === 'follower') return { action: 'allow' };
  const r = resolveChargenCompletion(actor);
  if (r.canAdvance) return { action: 'allow', resolution: r };
  if (r.state === CHARGEN_STATES.CONFLICT) {
    return { action: 'block', message: 'This character\'s progression records are inconsistent. Level-up is blocked until a GM reviews it.', resolution: r };
  }
  return { action: 'redirect', surfaceId: 'chargen', options: { ...options, source: options?.source ?? 'sheet', mode: undefined }, resolution: r };
}

/** The sheet/home button model: label + surface for the primary progression action. */
export function resolveProgressionAction(actor) {
  const r = resolveChargenCompletion(actor);
  if (r.route === 'levelup' || r.route === 'exempt') return { surfaceId: 'progression', label: 'Level Up', resolution: r };
  if (r.route === 'review') return { surfaceId: 'review', label: 'Review Character Record', resolution: r };
  return { surfaceId: 'chargen', label: r.ledger?.level > 0 || r.problems.includes('OPEN_CHARGEN_SESSION') ? 'Continue Character Creation' : 'Chargen', resolution: r };
}

/**
 * FC-145: decide what dropping a class item on an actor sheet does. A class drop never grants a level; it enters the
 * normal Level Up workflow, which owns XP, eligibility, permissions and finalization. If Level Up is unavailable the
 * drop is refused and the actor is left unchanged.
 *   -> { action: 'open-levelup', surfaceId: 'progression' }
 *   -> { action: 'refuse', message }
 */
export function resolveClassDropAction(actor, { user = globalThis.game?.user } = {}) {
  const canEdit = actor?.isOwner === true || user?.isGM === true;
  if (!canEdit) return { action: 'refuse', message: 'You do not have permission to level up this character.' };
  const eligibility = assertLevelUpEligible(actor);
  if (!eligibility.ok) return { action: 'refuse', message: eligibility.message };
  return { action: 'open-levelup', surfaceId: 'progression' };
}
