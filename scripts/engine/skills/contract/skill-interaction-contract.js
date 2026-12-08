/**
 * SkillInteraction — the skill-mediated action being attempted (Skill Engine V2, Stage B1b).
 *
 * Layering approved by the owner (2026-12-08, Stage B1 review): an interaction says WHAT is attempted, BY WHOM, AGAINST WHAT, with
 * WHICH checks and WHERE the result goes; SkillEffect declarations say what sources contribute; a SkillCheckResult resolves one check;
 * domain owners apply outcomes. Reduced from the master audit's v0.3 `SkillInteractionContract` (Checkpoint 13 §2A) to the fields
 * consumers need. Architecture: docs/audits/skill-engine-v2-stage-a-architecture.md, sections J.6 and K.
 *
 * Pure constructors with validation. No actor reads, rolls, chat or writes. Staged module: not imported by runtime code until Stage C1
 * (temporary architecture-ratchet exception, section K.2).
 */

import {
  CheckKind,
  createSkillCheckRequest,
  ResultFinality
} from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-check-contract.js";
import { isCanonicalSkillKey, SkillActionCost } from "/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js";

export const SKILL_INTERACTION_SCHEMA_VERSION = 1;

/** What started the interaction. Display names never identify a source; `identity` does. */
export const InteractionSourceKind = Object.freeze({
  SKILL_APPLICATION: 'skillApplication',
  FEAT: 'feat',
  TALENT: 'talent',
  SPECIES: 'species',
  EQUIPMENT: 'equipment',
  FORCE_POWER: 'forcePower',
  WORKFLOW: 'workflow',
  GM: 'gm'
});

/** `none`: zero checks (a passive grant); `single`: one check; `staged`: two or more ordered checks (master audit 14D, CP13 checkPlan). */
export const CheckPlanMode = Object.freeze({ NONE: 'none', SINGLE: 'single', STAGED: 'staged' });

/** Where a final result goes (CP13 §2A). Only `owner-effect` and `workflow` reach a domain owner, and only from a final result. */
export const ResultRoute = Object.freeze({
  CHECK_ONLY: 'check-only',
  GM_ADJUDICATED: 'gm-adjudicated',
  OWNER_EFFECT: 'owner-effect',
  WORKFLOW: 'workflow'
});

/** Role bindings (SCHEMA-D018): operator, assistants, target, asset owner and payer are separate; Foundry document permission is not proof. */
const ROLE_KEYS = Object.freeze(['operator', 'assistants', 'target', 'assetOwner', 'payer']);
const DOC_TYPES = new Set(['actor', 'item', 'vehicle', 'token', 'asset']);
const IDENTITY = /^[a-z0-9][a-z0-9._:-]*$/;
const SOURCE_KINDS = new Set(Object.values(InteractionSourceKind));
const PLAN_MODES = new Set(Object.values(CheckPlanMode));
const ROUTES = new Set(Object.values(ResultRoute));
const CHECK_KINDS = new Set(Object.values(CheckKind));

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
};
let _seq = 0;
const nextId = () => `skint-${Date.now().toString(36)}-${(++_seq).toString(36)}`;

function validateBinding(b, path, errors) {
  if (b == null) return;
  if (!isObj(b) || !DOC_TYPES.has(b.documentType) || !isNonEmptyString(b.id)) errors.push(`${path} must be { documentType: ${[...DOC_TYPES].join('|')}, id }`);
}

function validateRoles(roles, errors) {
  if (roles == null) return;
  if (!isObj(roles)) return errors.push('roles must be an object');
  for (const key of Object.keys(roles)) if (!ROLE_KEYS.includes(key)) errors.push(`roles.${key} is not a role (${ROLE_KEYS.join(', ')})`);
  validateBinding(roles.operator, 'roles.operator', errors);
  validateBinding(roles.target, 'roles.target', errors);
  validateBinding(roles.assetOwner, 'roles.assetOwner', errors);
  validateBinding(roles.payer, 'roles.payer', errors);
  if (roles.assistants != null) {
    if (!Array.isArray(roles.assistants)) errors.push('roles.assistants must be a list');
    else roles.assistants.forEach((a, i) => validateBinding(a, `roles.assistants[${i}]`, errors));
  }
}

function validateStep(step, i, seen, errors) {
  const at = `checkPlan.checks[${i}]`;
  if (!isObj(step)) return errors.push(`${at} must be an object`);
  if (!isNonEmptyString(step.stepId) || !IDENTITY.test(step.stepId)) errors.push(`${at}.stepId must be an identity key`);
  else if (seen.has(step.stepId)) errors.push(`${at}.stepId '${step.stepId}' is duplicated`);
  if (!CHECK_KINDS.has(step.checkKind)) errors.push(`${at}.checkKind must be one of ${[...CHECK_KINDS].join(', ')}`);
  if (step.checkKind === CheckKind.SKILL && !isCanonicalSkillKey(step.skill)) errors.push(`${at}.skill must be a canonical skill key for a skill check`);
  if (step.skillUse != null && !(isNonEmptyString(step.skillUse) && IDENTITY.test(step.skillUse))) errors.push(`${at}.skillUse must be a canonical skill-use identity`);
  if (step.opposedBy != null && !(isObj(step.opposedBy) && isCanonicalSkillKey(step.opposedBy.skill))) errors.push(`${at}.opposedBy must be { skill } with a canonical skill key`);
  for (const dep of step.dependsOn ?? []) if (!seen.has(dep)) errors.push(`${at}.dependsOn '${dep}' must name an earlier step`);
  if (isNonEmptyString(step.stepId)) seen.add(step.stepId);
}

function validateCheckPlan(plan, errors) {
  if (!isObj(plan) || !PLAN_MODES.has(plan.mode)) return errors.push(`checkPlan.mode must be one of ${[...PLAN_MODES].join(', ')}`);
  const checks = plan.checks ?? [];
  if (!Array.isArray(checks)) return errors.push('checkPlan.checks must be a list');
  if (plan.mode === CheckPlanMode.NONE && checks.length !== 0) errors.push('a none plan has no checks');
  if (plan.mode === CheckPlanMode.SINGLE && checks.length !== 1) errors.push('a single plan has exactly one check');
  if (plan.mode === CheckPlanMode.STAGED && checks.length < 2) errors.push('a staged plan has two or more checks');
  const seen = new Set();
  checks.forEach((s, i) => validateStep(s, i, seen, errors));
}

function validateRoute(route, errors) {
  if (!isObj(route) || !ROUTES.has(route.kind)) return errors.push(`resultRoute.kind must be one of ${[...ROUTES].join(', ')}`);
  const needsOwner = route.kind === ResultRoute.OWNER_EFFECT || route.kind === ResultRoute.WORKFLOW;
  if (needsOwner && !(isNonEmptyString(route.ownerCapability) && IDENTITY.test(route.ownerCapability))) {
    errors.push('resultRoute.ownerCapability (a registered domain capability identity) is required for owner-effect and workflow routes');
  }
  if (!needsOwner && route.ownerCapability != null) errors.push(`resultRoute.ownerCapability is not used by a ${route.kind} route`);
}

function validateTime(time, errors) {
  if (time == null) return;
  if (!isObj(time)) return errors.push('time must be an object');
  const costs = Object.values(SkillActionCost);
  if (time.actionCost != null && !costs.includes(time.actionCost)) errors.push(`time.actionCost must be one of ${costs.join(', ')}`);
  // DECISION-001: published elapsed time is display metadata; the GM adjudicates its passage. No timers, no world-clock advance.
  if (time.publishedElapsedTime != null && time.gmAdjudicated !== true) errors.push('time.publishedElapsedTime requires gmAdjudicated: true (DECISION-001)');
}

/**
 * Validate an interaction definition.
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSkillInteraction(def) {
  const errors = [];
  if (!isObj(def)) return { valid: false, errors: ['interaction must be an object'] };
  if (def.schema !== SKILL_INTERACTION_SCHEMA_VERSION) errors.push(`schema must be ${SKILL_INTERACTION_SCHEMA_VERSION}`);
  if (!isNonEmptyString(def.interactionId) || !IDENTITY.test(def.interactionId)) errors.push('interactionId must be a canonical identity key');
  const src = def.source;
  if (!isObj(src) || !SOURCE_KINDS.has(src.kind)) errors.push(`source.kind must be one of ${[...SOURCE_KINDS].join(', ')}`);
  else if (src.kind !== InteractionSourceKind.GM && !(isNonEmptyString(src.identity) && IDENTITY.test(src.identity))) errors.push('source.identity must be a canonical identity key');
  validateRoles(def.roles, errors);
  validateCheckPlan(def.checkPlan, errors);
  validateRoute(def.resultRoute, errors);
  validateTime(def.time, errors);
  const allowed = new Set(['schema', 'interactionId', 'source', 'roles', 'checkPlan', 'resultRoute', 'time']);
  for (const key of Object.keys(def)) if (!allowed.has(key)) errors.push(`unknown field '${key}'`);
  return { valid: errors.length === 0, errors };
}

/**
 * Create one invocation of an interaction (immutable). Throws on an invalid definition.
 * @param {object} def - interaction definition (validateSkillInteraction)
 */
export function createSkillInteraction(def) {
  const { valid, errors } = validateSkillInteraction(def);
  if (!valid) throw new TypeError(`invalid skill interaction: ${errors.join('; ')}`);
  return deepFreeze({ invocationId: nextId(), ...structuredClone(def) });
}

/**
 * Build the SkillCheckRequest for one step of an interaction. The step decides the check kind, skill and skill use; the caller supplies
 * the rolling actor, mode, DC and declared context.
 */
export function requestForStep(interaction, stepId, { actor = null, mode, dc = null, context = {}, options = {}, origin } = {}) {
  const step = interaction?.checkPlan?.checks?.find(s => s.stepId === stepId);
  if (!step) throw new TypeError(`interaction ${interaction?.interactionId}: no step '${stepId}'`);
  return createSkillCheckRequest({
    actor,
    checkKind: step.checkKind,
    interactionId: interaction.interactionId,
    skill: step.skill ?? null,
    skillUse: step.skillUse ?? null,
    mode,
    dc,
    context,
    options,
    origin
  });
}

/**
 * Idempotency key for dispatching an outcome to a domain owner. Only a final result of one of this interaction's checks can be dispatched;
 * the same invocation, step and check always give the same key, so a replayed card or a double click cannot apply an outcome twice
 * (master audit P0-184, T-157). The owner records the key with its receipt.
 */
export function outcomeDispatchKey(interaction, stepId, result) {
  const route = interaction?.resultRoute?.kind;
  if (route !== ResultRoute.OWNER_EFFECT && route !== ResultRoute.WORKFLOW) throw new TypeError(`interaction ${interaction?.interactionId}: a ${route} route dispatches nothing`);
  if (!interaction.checkPlan.checks.some(s => s.stepId === stepId)) throw new TypeError(`interaction ${interaction.interactionId}: no step '${stepId}'`);
  if (result?.finality !== ResultFinality.FINAL) throw new TypeError('only a final result can be dispatched');
  if (result.interactionId !== interaction.interactionId) throw new TypeError('result belongs to a different interaction');
  return `${interaction.interactionId}:${interaction.invocationId}:${stepId}:${result.checkId}`;
}
