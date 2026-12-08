/**
 * Skill check request / permission decision / result objects — Skill Engine V2, Stage B1 (B.4).
 *
 * Owner decision OD-3 (2026-12-08): these are the common request, permission and result contracts. Consumers read
 * `finalTotal` from a result, never a component, and never recompute or reroll a skill themselves.
 *
 * Pure constructors with validation. No actor reads, no rolls, no chat. Not imported by runtime code in Stage B1.
 */

import {
  FactProvenance,
  isCanonicalSkillKey,
  isValidFactId
} from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js";

export const SkillCheckMode = Object.freeze({ ROLL: 'roll', TAKE10: 'take10', TAKE20: 'take20' });

/**
 * What produces the check (master audit P0-177, 14D step 2). Only `skill` uses an actor's canonical skill total; ability,
 * Force-power, device and abstract-crew checks share the result envelope but keep their own published base authority.
 */
export const CheckKind = Object.freeze({ SKILL: 'skill', ABILITY: 'ability', FORCE_POWER: 'forcePower', DEVICE: 'device', ABSTRACT_CREW: 'abstractCrew' });

/** `pending` while a reroll or choice may still change it; outcome owners consume only `final` results (P0-184). */
export const ResultFinality = Object.freeze({ PENDING: 'pending', FINAL: 'final' });

export const SkillCheckOrigin = Object.freeze({
  SHEET: 'sheet',
  SHELL: 'shell',
  EXTRA_USE: 'extraUse',
  TALENT: 'talent',
  FORCE: 'force',
  VEHICLE: 'vehicle',
  CRAFTING: 'crafting',
  SKILL_CHALLENGE: 'skillChallenge',
  GM: 'gm'
});

export const TrainedState = Object.freeze({
  TRAINED: 'trained',
  CONSIDERED: 'considered-trained',
  UNTRAINED: 'untrained'
});

const MODES = new Set(Object.values(SkillCheckMode));
const CHECK_KINDS = new Set(Object.values(CheckKind));
const FINALITY = new Set(Object.values(ResultFinality));
const ORIGINS = new Set(Object.values(SkillCheckOrigin));
const PROVENANCE = new Set(Object.values(FactProvenance));
const TRAINED_STATES = new Set(Object.values(TrainedState));

let _seq = 0;
const nextId = (prefix) => `${prefix}-${Date.now().toString(36)}-${(++_seq).toString(36)}`;
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
};

/**
 * Normalize context facts. Each fact is { value, provenance }. A verified value is a prefill only (HP-Q1): when the caller
 * also supplies a declared value for the same fact, the declared value governs and the verified prefill is kept for audit.
 * @param {Record<string, {value:any, provenance:string, verifiedValue?:any}>} context
 */
function normalizeContext(context = {}) {
  if (context === null || typeof context !== 'object' || Array.isArray(context)) throw new TypeError('request.context must be an object of facts');
  const out = {};
  for (const [id, fact] of Object.entries(context)) {
    if (!isValidFactId(id)) throw new TypeError(`request.context: '${id}' is not a context-fact identifier`);
    if (!fact || typeof fact !== 'object' || !('value' in fact)) throw new TypeError(`request.context.${id} must be { value, provenance }`);
    if (!PROVENANCE.has(fact.provenance)) throw new TypeError(`request.context.${id}: unknown provenance '${fact.provenance}'`);
    out[id] = { value: fact.value, provenance: fact.provenance };
    if ('verifiedValue' in fact) out[id].verifiedValue = fact.verifiedValue;
  }
  return out;
}

/**
 * Build a SkillCheckRequest.
 * @param {object} data
 * @param {object} data.actor     - actor document that rolls (referenced, not copied)
 * @param {string} [data.checkKind] - skill (default) | ability | forcePower | device | abstractCrew
 * @param {string} [data.interactionId] - canonical interaction / application identity this check belongs to
 * @param {string} data.skill     - canonical skill key (required for skill checks)
 * @param {string} [data.skillUse] - canonical skill-use identity
 * @param {string} [data.mode]    - roll | take10 | take20
 * @param {number} [data.dc]
 * @param {object} [data.context] - named facts with provenance
 * @param {object} [data.options] - { forcePoint?, rerolls?, customModifier?: { value, reason } }
 * @param {string} data.origin    - entry point
 */
export function createSkillCheckRequest({ actor, checkKind = CheckKind.SKILL, interactionId = null, skill = null, skillUse = null, mode = SkillCheckMode.ROLL, dc = null, context = {}, options = {}, origin } = {}) {
  if (!CHECK_KINDS.has(checkKind)) throw new TypeError(`request.checkKind: '${checkKind}' is not one of ${[...CHECK_KINDS].join(', ')}`);
  // Device and abstract-crew checks have no rolling actor whose trained skills could be borrowed (P0-177).
  const needsActor = checkKind !== CheckKind.DEVICE && checkKind !== CheckKind.ABSTRACT_CREW;
  if (needsActor && (!actor || typeof actor !== 'object')) throw new TypeError('request.actor is required');
  if (checkKind === CheckKind.SKILL && !isCanonicalSkillKey(skill)) throw new TypeError(`request.skill: '${skill}' is not a canonical skill key`);
  if (checkKind !== CheckKind.SKILL && skill != null && !isCanonicalSkillKey(skill)) throw new TypeError(`request.skill: '${skill}' is not a canonical skill key`);
  if (interactionId != null && (typeof interactionId !== 'string' || !interactionId)) throw new TypeError('request.interactionId must be a canonical interaction identity');
  if (skillUse != null && (typeof skillUse !== 'string' || !skillUse)) throw new TypeError('request.skillUse must be a canonical skill-use identity');
  if (!MODES.has(mode)) throw new TypeError(`request.mode: '${mode}' is not one of ${[...MODES].join(', ')}`);
  if (dc != null && !(typeof dc === 'number' && Number.isFinite(dc))) throw new TypeError('request.dc must be a number');
  if (!ORIGINS.has(origin)) throw new TypeError(`request.origin: '${origin}' is not one of ${[...ORIGINS].join(', ')}`);
  const custom = options?.customModifier;
  if (custom != null && !(typeof custom.value === 'number' && Number.isFinite(custom.value) && typeof custom.reason === 'string' && custom.reason.trim())) {
    throw new TypeError('request.options.customModifier must be { value: number, reason: string }');
  }
  const data = { requestId: nextId('skreq'), checkKind, interactionId, skill, skillUse, mode, dc, origin, context: normalizeContext(context), options: { ...options } };
  deepFreeze(data);
  return Object.freeze({ actor: actor ?? null, ...data });
}

/**
 * Build a PermissionDecision.
 * @param {object} data
 * @param {boolean} data.allowed
 * @param {string[]} [data.reasons]
 * @param {string} data.trainedState
 * @param {string|null} [data.trainedSource] - required for considered-trained
 * @param {boolean} [data.modeAllowed]
 * @param {string|null} [data.modeExceptionSource]
 * @param {Array<{resource:string, amount:number, source:string}>} [data.costs]
 */
export function createPermissionDecision({ allowed, reasons = [], trainedState, trainedSource = null, modeAllowed = true, modeExceptionSource = null, costs = [] } = {}) {
  if (typeof allowed !== 'boolean') throw new TypeError('decision.allowed must be boolean');
  if (!TRAINED_STATES.has(trainedState)) throw new TypeError(`decision.trainedState: '${trainedState}' is not one of ${[...TRAINED_STATES].join(', ')}`);
  if (trainedState === TrainedState.CONSIDERED && !trainedSource) throw new TypeError('decision.trainedSource is required for considered-trained');
  if (!allowed && reasons.length === 0) throw new TypeError('decision.reasons must explain a refusal');
  return deepFreeze({ allowed, reasons: [...reasons], trainedState, trainedSource, modeAllowed: modeAllowed !== false, modeExceptionSource, costs: costs.map(c => ({ ...c })) });
}

/**
 * Build a SkillCheckResult. `attempts` is the reroll lineage in order; the final attempt is the one that stands
 * (the last attempt unless a keep-better reroll kept an earlier one, which the caller marks with `kept: true`).
 * @param {object} data
 * @param {object} data.request    - SkillCheckRequest
 * @param {object} data.decision   - PermissionDecision
 * @param {{ total:number, entries:object[] }} data.ledger - resolved ledger (resolveSkillLedger)
 * @param {Array<{ natural:number|null, dieTotal:number, takeX?:number|null, kept?:boolean, source?:string }>} data.attempts
 * @param {object[]} [data.outcomes] - riders for domain owners (only on a final result)
 * @param {string} [data.finality] - 'final' (default) or 'pending' while a reroll or choice is still open
 */
export function createSkillCheckResult({ request, decision, ledger, attempts, outcomes = [], finality = ResultFinality.FINAL } = {}) {
  if (!FINALITY.has(finality)) throw new TypeError(`result.finality: '${finality}' is not one of ${[...FINALITY].join(', ')}`);
  if (finality === ResultFinality.PENDING && outcomes.length > 0) throw new TypeError('result: outcomes are dispatched only from a final result');
  if (!request?.requestId) throw new TypeError('result.request must be a SkillCheckRequest');
  if (!decision || typeof decision.allowed !== 'boolean') throw new TypeError('result.decision must be a PermissionDecision');
  if (!decision.allowed) throw new TypeError('result: a refused check produces no result');
  if (!ledger || typeof ledger.total !== 'number' || !Array.isArray(ledger.entries)) throw new TypeError('result.ledger must be a resolved ledger');
  if (!Array.isArray(attempts) || attempts.length === 0) throw new TypeError('result.attempts must hold at least one attempt');
  for (const a of attempts) if (typeof a.dieTotal !== 'number' || !Number.isFinite(a.dieTotal)) throw new TypeError('result.attempts[].dieTotal must be a number');

  const keptIdx = attempts.findIndex(a => a.kept === true);
  const finalIndex = keptIdx >= 0 ? keptIdx : attempts.length - 1;
  const finalAttempt = attempts[finalIndex];
  const finalTotal = finalAttempt.dieTotal + ledger.total;
  const dc = request.dc;
  const success = typeof dc === 'number' ? finalTotal >= dc : null;
  const margin = typeof dc === 'number' ? finalTotal - dc : null;
  const provenance = Object.fromEntries(Object.entries(request.context).map(([k, f]) => [k, f.provenance]));

  return deepFreeze({
    checkId: nextId('skchk'),
    requestId: request.requestId,
    finality,
    checkKind: request.checkKind,
    interactionId: request.interactionId,
    skill: request.skill,
    skillUse: request.skillUse,
    mode: request.mode,
    origin: request.origin,
    decision,
    ledger,
    bonus: ledger.total,
    attempts: attempts.map(a => ({ ...a })),
    finalIndex,
    finalTotal,
    dc,
    success,
    margin,
    outcomes: outcomes.map(o => ({ ...o })),
    provenance
  });
}
