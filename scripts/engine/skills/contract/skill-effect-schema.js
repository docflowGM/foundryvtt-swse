/**
 * SkillEffect v1 — shared mechanical-effect declaration schema (Skill Engine V2, Stage B1).
 *
 * Owner decision OD-3 (2026-12-08): SkillEffect v1 is the common contract. Feats, talents, species, equipment, conditions
 * and effects publish skill mechanics as SkillEffect lists; the Skill Engine is the single execution authority.
 * Architecture: docs/audits/skill-engine-v2-stage-a-architecture.md (B.3, B.5).
 *
 * This module only describes and validates declarations. It evaluates nothing, reads no actor and has no runtime import
 * until a later stage wires it in. It contains no source names: a declaration is valid or invalid by shape alone.
 * Clean cutover (OD-6): there is no translator from old carriers here or anywhere else.
 *
 * Bonus types and their stacking come from ModifierTypes (the existing authority); they are not redefined here.
 */

import { ModifierType } from "/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js";
import { CANONICAL_SKILL_DEFS } from "/systems/foundryvtt-swse/scripts/utils/skill-normalization.js";

export const SKILL_EFFECT_SCHEMA_VERSION = 1;

/** Declaration kinds (B.3). */
export const SkillEffectKind = Object.freeze({
  BONUS: 'bonus',
  PENALTY: 'penalty',
  TRAINED: 'trained',
  PERMISSION: 'permission',
  ABILITY_SUBSTITUTION: 'abilitySubstitution',
  SKILL_SUBSTITUTION: 'skillSubstitution',
  REROLL: 'reroll',
  REROLL_UPGRADE: 'rerollUpgrade',
  DIE_UPGRADE: 'dieUpgrade',
  OVERRIDE: 'override',
  AID: 'aid',
  OUTCOME: 'outcome'
});

/** Who supplied a context fact (B.5; Hybrid Tabletop Adjudication Policy). */
export const FactProvenance = Object.freeze({
  VERIFIED: 'verified',
  PLAYER_DECLARED: 'player-declared',
  GM_DECLARED: 'gm-declared'
});

/** Check modes a `permission` declaration can allow or deny. */
export const SkillActionMode = Object.freeze({
  TAKE10: 'take10',
  TAKE20: 'take20',
  UNTRAINED_USE: 'untrainedUse',
  RETRY: 'retry'
});

/** Circumstances a `permission` declaration may override. */
export const SkillCircumstance = Object.freeze({
  THREATENED: 'threatened',
  RUSHED: 'rushed',
  DISTRACTED: 'distracted'
});

/**
 * Usage-limit periods, matching the periods the existing usage trackers already record. A `day` is the GM-adjudicated in-world day
 * (master audit DECISION-001, P0-185), never the host's wall-clock date.
 */
export const SkillLimitPeriod = Object.freeze({ ROUND: 'round', TURN: 'turn', ENCOUNTER: 'encounter', DAY: 'day' });

export const RerollOutcome = Object.freeze({ KEEP_BETTER: 'keepBetter', MUST_ACCEPT: 'mustAccept' });
/** When a reroll may be used: on any result, or only after a failed check. */
export const RerollTrigger = Object.freeze({ ALWAYS: 'always', ON_FAILURE: 'onFailure' });

/**
 * Action costs: exactly the normalized vocabulary of the action-economy authority
 * (scripts/engine/combat/action/action-economy-consumption.js, normalizeActionType). Declarations use the normalized key; no fuzzy
 * matching here. A parity test keeps this list equal to that authority's.
 */
export const SkillActionCost = Object.freeze({
  FULL_ROUND: 'full-round', STANDARD: 'standard', MOVE: 'move', SWIFT: 'swift', REACTION: 'reaction', FREE: 'free', PASSIVE: 'passive'
});

/** Who pays a declaration's cost: the owner of the source document, or an interaction role (skill-interaction-contract roles). */
export const CostPayer = Object.freeze({ SOURCE_OWNER: 'sourceOwner', OPERATOR: 'operator', PAYER: 'payer' });
/** `onNatural` reads the natural die of the FINAL attempt (master audit P0-206: a modified total of 20 is not a natural 20). */
export const OutcomeTrigger = Object.freeze({ ON_SUCCESS: 'onSuccess', ON_FAILURE: 'onFailure', BY_MARGIN: 'byMargin', ON_NATURAL: 'onNatural' });

const ABILITIES = Object.freeze(['str', 'dex', 'con', 'int', 'wis', 'cha']);
const KINDS = new Set(Object.values(SkillEffectKind));
const TYPES = new Set(Object.values(ModifierType));
const MODES = new Set(Object.values(SkillActionMode));
const CIRCUMSTANCES = new Set(Object.values(SkillCircumstance));
const PERIODS = new Set(Object.values(SkillLimitPeriod));
const REROLL_OUTCOMES = new Set(Object.values(RerollOutcome));
const OUTCOME_TRIGGERS = new Set(Object.values(OutcomeTrigger));
const REROLL_TRIGGERS = new Set(Object.values(RerollTrigger));
const ACTION_COSTS = new Set(Object.values(SkillActionCost));
const COST_PAYERS = new Set(Object.values(CostPayer));
/** Resource identifiers: lowerCamel, e.g. `forcePoint`. The resource's owning subsystem spends it; this contract only names it. */
const RESOURCE_ID = /^[a-z][A-Za-z0-9]*$/;
/** Fact identifiers: lowerCamel name, optional single parameter, e.g. `threatened`, `alliesWithFeat(<identity>)`. */
const FACT_ID = /^[a-z][A-Za-z0-9]*(\([A-Za-z0-9_.:-]+\))?$/;
/** Canonical identity keys (skill-use identities, source identities): lower-case slug segments. */
const IDENTITY = /^[a-z0-9][a-z0-9._:-]*$/;
const ENVELOPE_FIELDS = new Set(['schema', 'kind', 'source', 'scope', 'when', 'limit', 'cost']);

const PAYLOAD_FIELDS = Object.freeze({
  bonus: ['value', 'type', 'scaling', 'circumstance'],
  penalty: ['value', 'type'],
  trained: ['treatAs'],
  permission: ['mode', 'effect', 'overrides'],
  abilitySubstitution: ['from', 'to'],
  skillSubstitution: ['fromSkill', 'toSkill', 'treatAsTrained'],
  reroll: ['outcome', 'trigger'],
  rerollUpgrade: ['outcome'],
  dieUpgrade: ['steps'],
  override: ['dc', 'actionCost', 'time'],
  aid: ['amount', 'requires'],
  outcome: ['trigger', 'margin', 'natural', 'rider']
});

/** True when the key names a canonical skill (CANONICAL_SKILL_DEFS is the identity authority for skill keys). */
export function isCanonicalSkillKey(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(CANONICAL_SKILL_DEFS, key);
}

export function isValidFactId(id) {
  return typeof id === 'string' && FACT_ID.test(id);
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

function validateSource(source, errors) {
  if (!isObj(source)) return errors.push('source must be an object');
  if (!isNonEmptyString(source.identity) || !IDENTITY.test(source.identity)) errors.push('source.identity must be a canonical identity key');
  if (!isNonEmptyString(source.documentType)) errors.push('source.documentType is required');
  // Identity of a declaration is canonical identity + ruleId (+ owned item id at runtime), never a display name (master audit 15E.1).
  if (!isNonEmptyString(source.ruleId) || !IDENTITY.test(source.ruleId)) errors.push('source.ruleId must be a stable published-mechanic identity');
  if (source.itemId != null && !isNonEmptyString(source.itemId)) errors.push('source.itemId must be a string when present');
}

function validateScope(scope, errors) {
  if (!isObj(scope)) return errors.push('scope must be an object');
  const skills = Array.isArray(scope.skill) ? scope.skill : [scope.skill];
  if (skills.length === 0 || !skills.every(isCanonicalSkillKey)) errors.push('scope.skill must be a canonical skill key or a non-empty list of them');
  if (scope.skillUse != null && !(isNonEmptyString(scope.skillUse) && IDENTITY.test(scope.skillUse))) errors.push('scope.skillUse must be a canonical skill-use identity');
  if (scope.application != null && !isNonEmptyString(scope.application)) errors.push('scope.application must be a string when present');
}

function validateWhen(when, errors) {
  if (when == null) return;
  if (!Array.isArray(when)) return errors.push('when must be a list of context-fact conditions');
  when.forEach((c, i) => {
    if (!isObj(c) || !isValidFactId(c.fact)) errors.push(`when[${i}].fact must be a context-fact identifier`);
    if (isObj(c) && 'equals' in c && 'atLeast' in c) errors.push(`when[${i}] may use equals or atLeast, not both`);
    if (isObj(c) && 'atLeast' in c && !isFiniteNumber(c.atLeast)) errors.push(`when[${i}].atLeast must be a number`);
  });
}

function validateLimit(limit, errors) {
  if (limit == null) return;
  if (!isObj(limit) || !PERIODS.has(limit.per)) errors.push(`limit.per must be one of ${[...PERIODS].join(', ')}`);
  if (isObj(limit) && limit.uses != null && !(Number.isInteger(limit.uses) && limit.uses > 0)) errors.push('limit.uses must be a positive integer');
}

function validateCost(cost, errors) {
  if (cost == null) return;
  if (!isObj(cost) || !(isNonEmptyString(cost.resource) && RESOURCE_ID.test(cost.resource))) errors.push('cost.resource is required (a lowerCamel resource identifier)');
  if (isObj(cost) && !(Number.isInteger(cost.amount) && cost.amount > 0)) errors.push('cost.amount must be a positive integer');
  // Ownership is explicit: no default payer is assumed (K.4 criterion 5).
  if (isObj(cost) && !COST_PAYERS.has(cost.paidBy)) errors.push(`cost.paidBy must be one of ${[...COST_PAYERS].join(', ')}`);
  if (isObj(cost)) for (const key of Object.keys(cost)) if (!['resource', 'amount', 'paidBy'].includes(key)) errors.push(`unknown cost field '${key}'`);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Formula grammar v1 (K.4 criterion 6). A declared value is an integer or a formula string in this closed grammar:
//   formula := ['-'] term (('+' | '-') term)*
//   term    := factor ('*' factor)*
//   factor  := INTEGER | '@' FACT_ID | 'floor(' formula '/' POSITIVE_INTEGER ')' | ('min(' | 'max(') formula ',' formula ')' | '(' formula ')'
// Integers only; division exists only inside floor(), so every rounding is written explicitly by the declaration. FACT_ID is a
// context-fact identifier (isValidFactId). Nothing is evaluated with eval/Function. A missing or non-finite fact fails closed: it is never
// read as 0. Dice formulas are not SkillEffect values (the roll-expression authority owns those).
// ---------------------------------------------------------------------------------------------------------------------------------

function tokenizeFormula(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ') { i++; continue; }
    if (/[0-9]/.test(c)) { const m = src.slice(i).match(/^[0-9]+/)[0]; tokens.push({ t: 'int', v: Number(m) }); i += m.length; continue; }
    if (c === '@') {
      const m = src.slice(i + 1).match(/^[a-z][A-Za-z0-9]*(\([A-Za-z0-9_.:-]+\))?/);
      if (!m) throw new Error(`invalid fact reference at ${i}`);
      tokens.push({ t: 'fact', v: m[0] }); i += 1 + m[0].length; continue;
    }
    const fn = src.slice(i).match(/^(floor|min|max)\(/);
    if (fn) { tokens.push({ t: 'fn', v: fn[1] }); i += fn[0].length; continue; }
    if ('+-*/(),'.includes(c)) { tokens.push({ t: c }); i++; continue; }
    throw new Error(`unexpected '${c}' at ${i}`);
  }
  return tokens;
}

function parseFormulaTokens(tokens) {
  let p = 0;
  const peek = () => tokens[p];
  const take = (t) => { if (peek()?.t !== t) throw new Error(`expected '${t}'`); return tokens[p++]; };
  function formula() {
    let node = peek()?.t === '-' ? (p++, { op: 'neg', a: term() }) : term();
    while (peek()?.t === '+' || peek()?.t === '-') { const op = tokens[p++].t; node = { op, a: node, b: term() }; }
    return node;
  }
  function term() {
    let node = factor();
    while (peek()?.t === '*') { p++; node = { op: '*', a: node, b: factor() }; }
    return node;
  }
  function factor() {
    const tok = peek();
    if (!tok) throw new Error('unexpected end of formula');
    if (tok.t === 'int') { p++; return { int: tok.v }; }
    if (tok.t === 'fact') {
      if (!isValidFactId(tok.v)) throw new Error(`invalid fact '${tok.v}'`);
      p++; return { fact: tok.v };
    }
    if (tok.t === '(') { p++; const n = formula(); take(')'); return n; }
    if (tok.t === 'fn') {
      p++;
      const a = formula();
      if (tok.v === 'floor') {
        take('/');
        const d = take('int');
        if (d.v <= 0) throw new Error('floor() divisor must be a positive integer');
        take(')');
        return { op: 'floor', a, d: d.v };
      }
      take(',');
      const b = formula();
      take(')');
      return { op: tok.v, a, b };
    }
    throw new Error(`unexpected '${tok.t}'`);
  }
  const ast = formula();
  if (p !== tokens.length) throw new Error(`unexpected '${peek().t}' after formula`);
  return ast;
}

function collectFacts(node, out) {
  if (!node) return out;
  if (node.fact) out.add(node.fact);
  collectFacts(node.a, out);
  collectFacts(node.b, out);
  return out;
}

/**
 * Parse a SkillEffect formula (grammar v1 above).
 * @param {string} formula
 * @returns {{ valid: boolean, facts: string[], errors: string[] }} `facts` lists every context fact the formula needs.
 */
export function parseSkillEffectFormula(formula) {
  if (!isNonEmptyString(formula)) return { valid: false, facts: [], errors: ['formula must be a non-empty string'] };
  try {
    const ast = parseFormulaTokens(tokenizeFormula(formula.trim()));
    return { valid: true, facts: [...collectFacts(ast, new Set())].sort(), errors: [], ast };
  } catch (err) {
    return { valid: false, facts: [], errors: [`formula '${formula}': ${err.message}`] };
  }
}

/**
 * Evaluate a declared value: an integer, or a grammar-v1 formula against supplied context facts.
 * @param {number|string} value
 * @param {Record<string, number>} facts  numeric context-fact values keyed by fact identifier
 * @returns {{ ok: boolean, value: number|null, missing: string[], errors: string[] }}
 */
export function evaluateSkillEffectValue(value, facts = {}) {
  if (Number.isInteger(value)) return { ok: true, value, missing: [], errors: [] };
  const parsed = parseSkillEffectFormula(value);
  if (!parsed.valid) return { ok: false, value: null, missing: [], errors: parsed.errors };
  const missing = parsed.facts.filter((f) => !Number.isFinite(facts?.[f]));
  if (missing.length) return { ok: false, value: null, missing, errors: [`missing context facts: ${missing.join(', ')}`] };
  const ev = (n) => {
    if ('int' in n) return n.int;
    if (n.fact) return facts[n.fact];
    switch (n.op) {
      case 'neg': return -ev(n.a);
      case '+': return ev(n.a) + ev(n.b);
      case '-': return ev(n.a) - ev(n.b);
      case '*': return ev(n.a) * ev(n.b);
      case 'floor': return Math.floor(ev(n.a) / n.d);
      case 'min': return Math.min(ev(n.a), ev(n.b));
      case 'max': return Math.max(ev(n.a), ev(n.b));
      default: throw new Error(`unknown node ${n.op}`);
    }
  };
  return { ok: true, value: ev(parsed.ast), missing: [], errors: [] };
}

function validateValue(v, field, errors) {
  if (Number.isInteger(v)) return;
  if (!isNonEmptyString(v)) return errors.push(`${field} must be an integer or a formula string`);
  for (const msg of parseSkillEffectFormula(v).errors) errors.push(`${field}: ${msg}`);
}

function validateOverrideTime(time, errors) {
  // DECISION-001: published elapsed time is display metadata; the GM adjudicates its passage (same shape as the interaction contract).
  if (!isObj(time) || !isNonEmptyString(time.publishedElapsedTime) || time.gmAdjudicated !== true) {
    errors.push('time must be { publishedElapsedTime, gmAdjudicated: true } (DECISION-001)');
  }
}

/**
 * Signed semantics (AUD-RQ-SKL-004, owner ruling from Core p.241 "Stacking Bonuses"): a bonus is positive and a penalty is negative. A
 * negative value under a named bonus type is ambiguous and is refused here, never resolved by magnitude later. Restriction values are caps
 * and dexterityLoss is a meta-modifier: neither is declared as a bonus. A formula's sign is checked when the ledger entry is created.
 */
const NOT_BONUS_TYPES = new Set(['penalty', 'restriction', 'dexterityLoss']);

function validatePayload(e, errors) {
  switch (e.kind) {
    case 'bonus':
    case 'penalty':
      validateValue(e.value, 'value', errors);
      if (!TYPES.has(e.type)) errors.push(`type must be a ModifierTypes type (${[...TYPES].join(', ')})`);
      if (e.kind === 'bonus') {
        if (NOT_BONUS_TYPES.has(e.type)) errors.push(`a bonus cannot have type '${e.type}' (declare a penalty effect, or the cap/meta authority)`);
        if (Number.isInteger(e.value) && e.value <= 0) errors.push('a bonus value is positive; declare an actual penalty as a penalty effect (AUD-RQ-SKL-004)');
        // Circumstance bonuses stack only across genuinely different circumstances (Core p.241): the circumstance is named, not inferred
        // from the source document.
        if (e.type === 'circumstance' && !isValidFactId(e.circumstance)) errors.push('a circumstance bonus must name its circumstance (a context-fact identifier)');
        if (e.type !== 'circumstance' && e.circumstance != null) errors.push('circumstance is only used by circumstance bonuses');
      } else {
        if (e.type !== 'penalty') errors.push("a penalty effect has type 'penalty' (all penalties stack, Core p.241)");
        if (Number.isInteger(e.value) && e.value >= 0) errors.push('a penalty value is negative');
      }
      if (e.kind === 'bonus' && e.scaling != null) {
        const s = e.scaling;
        if (!isObj(s) || !isValidFactId(s.fact) || !isFiniteNumber(s.per) || (s.max != null && !isFiniteNumber(s.max))) {
          errors.push('scaling must be { fact, per, max? } with a context-fact identifier and numbers');
        }
      }
      break;
    case 'trained':
      if (e.treatAs !== 'trained') errors.push("treatAs must be 'trained'");
      break;
    case 'permission':
      if (!MODES.has(e.mode)) errors.push(`mode must be one of ${[...MODES].join(', ')}`);
      if (e.effect !== 'allow' && e.effect !== 'deny') errors.push("effect must be 'allow' or 'deny'");
      if (e.overrides != null && !(Array.isArray(e.overrides) && e.overrides.every(c => CIRCUMSTANCES.has(c)))) {
        errors.push(`overrides must list circumstances from ${[...CIRCUMSTANCES].join(', ')}`);
      }
      break;
    case 'abilitySubstitution':
      if (!ABILITIES.includes(e.from) || !ABILITIES.includes(e.to) || e.from === e.to) errors.push('from and to must be two different ability keys');
      break;
    case 'skillSubstitution':
      if (!isCanonicalSkillKey(e.fromSkill) || !isCanonicalSkillKey(e.toSkill) || e.fromSkill === e.toSkill) errors.push('fromSkill and toSkill must be two different canonical skill keys');
      // Substitution never implies training (master audit P0-203); a source that also grants training says so explicitly.
      if (e.treatAsTrained != null && typeof e.treatAsTrained !== 'boolean') errors.push('treatAsTrained must be boolean when present');
      break;
    case 'reroll':
      if (!REROLL_OUTCOMES.has(e.outcome)) errors.push(`outcome must be one of ${[...REROLL_OUTCOMES].join(', ')}`);
      if (!REROLL_TRIGGERS.has(e.trigger)) errors.push(`trigger must be one of ${[...REROLL_TRIGGERS].join(', ')}`);
      break;
    case 'rerollUpgrade':
      if (!REROLL_OUTCOMES.has(e.outcome)) errors.push(`outcome must be one of ${[...REROLL_OUTCOMES].join(', ')}`);
      break;
    case 'dieUpgrade':
      if (!(Number.isInteger(e.steps) && e.steps > 0)) errors.push('steps must be a positive integer');
      break;
    case 'override':
      if (e.dc == null && e.actionCost == null && e.time == null) errors.push('override needs at least one of dc, actionCost, time');
      if (e.dc != null) validateValue(e.dc, 'dc', errors);
      if (e.actionCost != null && !ACTION_COSTS.has(e.actionCost)) errors.push(`actionCost must be one of ${[...ACTION_COSTS].join(', ')}`);
      if (e.time != null) validateOverrideTime(e.time, errors);
      break;
    case 'aid':
      if (!Number.isInteger(e.amount)) errors.push('amount must be an integer');
      if (e.requires != null && !(Array.isArray(e.requires) && e.requires.every(isValidFactId))) errors.push('requires must list context-fact identifiers');
      break;
    case 'outcome':
      if (!OUTCOME_TRIGGERS.has(e.trigger)) errors.push(`trigger must be one of ${[...OUTCOME_TRIGGERS].join(', ')}`);
      if (e.trigger === 'byMargin' && !isFiniteNumber(e.margin)) errors.push('margin must be a number for byMargin outcomes');
      if (e.trigger === 'onNatural' && !(Number.isInteger(e.natural) && e.natural >= 1 && e.natural <= 20)) errors.push('natural must be a d20 face (1-20) for onNatural outcomes');
      if (!isObj(e.rider) || !isNonEmptyString(e.rider.owner) || !isNonEmptyString(e.rider.effect)) errors.push('rider must be { owner, effect, ... } naming the domain owner that applies it');
      break;
    default:
      break;
  }
}

/**
 * Validate one SkillEffect declaration.
 * @param {object} effect
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSkillEffect(effect) {
  const errors = [];
  if (!isObj(effect)) return { valid: false, errors: ['effect must be an object'] };
  if (effect.schema !== SKILL_EFFECT_SCHEMA_VERSION) errors.push(`schema must be ${SKILL_EFFECT_SCHEMA_VERSION}`);
  if (!KINDS.has(effect.kind)) {
    errors.push(`kind must be one of ${[...KINDS].join(', ')}`);
    return { valid: false, errors };
  }
  validateSource(effect.source, errors);
  validateScope(effect.scope, errors);
  validateWhen(effect.when, errors);
  validateLimit(effect.limit, errors);
  validateCost(effect.cost, errors);
  validatePayload(effect, errors);
  const allowed = new Set([...ENVELOPE_FIELDS, ...PAYLOAD_FIELDS[effect.kind]]);
  for (const key of Object.keys(effect)) if (!allowed.has(key)) errors.push(`unknown field '${key}' for kind '${effect.kind}'`);
  return { valid: errors.length === 0, errors };
}

/**
 * Validate a declaration list. Errors are prefixed with the entry index.
 * @param {object[]} effects
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSkillEffects(effects) {
  if (!Array.isArray(effects)) return { valid: false, errors: ['skill effects must be a list'] };
  const errors = [];
  effects.forEach((e, i) => { for (const msg of validateSkillEffect(e).errors) errors.push(`[${i}] ${msg}`); });
  return { valid: errors.length === 0, errors };
}
