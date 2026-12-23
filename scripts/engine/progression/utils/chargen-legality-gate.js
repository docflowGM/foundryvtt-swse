/**
 * Chargen legality gate — the finalizer's INDEPENDENT check that every mandatory chargen entitlement was actually satisfied.
 *
 * The UI can be bypassed (navigation races, a failed hydration, a profile apply, a stale session); finalization must not rely on the
 * step list the player happened to see. This gate reads only the canonical session draft and the existing entitlement authorities
 * (getChargenGeneralFeatCount, countClassFeatureChoicesAtLevel, resolveTrainedSkillAllowance, ActiveStepComputer applicability). It
 * invents no rules: it never waives an entitlement because a lookup produced nothing, and it does not add mandatory choices the rules
 * do not require (e.g. training FEWER skills than the allowance stays optional — see swse-rules-decisions-pending.md, PG-RD-001).
 *
 * Pure: all async/registry-dependent facts arrive through `facts` so the gate is testable offline.
 */

import { getChargenGeneralFeatCount } from '/systems/foundryvtt-swse/scripts/engine/progression/feats/chargen-feat-entitlement.js';
import { unnamedKnowledgeIssue } from '/systems/foundryvtt-swse/scripts/engine/progression/backgrounds/background-class-skills.js';
import { countClassFeatureChoicesAtLevel } from '/systems/foundryvtt-swse/scripts/engine/progression/utils/levelup-event-context.js';

export const CHARGEN_LEGALITY_CODES = Object.freeze({
  CLASS_MISSING: 'CHARGEN_CLASS_MISSING',
  CLASS_UNRESOLVED: 'CHARGEN_CLASS_UNRESOLVED',
  SPECIES_MISSING: 'CHARGEN_SPECIES_MISSING',
  BACKGROUND_KNOWLEDGE_UNNAMED: 'CHARGEN_BACKGROUND_KNOWLEDGE_UNNAMED',
  GENERAL_FEAT_MISSING: 'CHARGEN_GENERAL_FEAT_MISSING',
  CLASS_FEAT_MISSING: 'CHARGEN_CLASS_FEAT_MISSING',
  CLASS_TALENT_MISSING: 'CHARGEN_CLASS_TALENT_MISSING',
  FEAT_DUPLICATE: 'CHARGEN_FEAT_DUPLICATE',
  TALENT_DUPLICATE: 'CHARGEN_TALENT_DUPLICATE',
  SKILLS_EXCEED_ALLOWANCE: 'CHARGEN_SKILLS_EXCEED_ALLOWANCE',
  ENTITLEMENT_UNVERIFIABLE: 'CHARGEN_ENTITLEMENT_UNVERIFIABLE',
  SKILL_NOT_TRAINABLE: 'CHARGEN_SKILL_NOT_TRAINABLE',
});

const asArray = (v) => (Array.isArray(v) ? v : []);
const keyOf = (e) => String(e?.id ?? e?._id ?? e?.name ?? '').trim();
const choiceOf = (e) => JSON.stringify(e?.system?.selectedChoice ?? e?.system?.selectedChoices ?? e?.selectedChoice ?? null);

function isClassFeat(feat) {
  const slotType = String(feat?.slotType || '').toLowerCase();
  const source = String(feat?.source || '').toLowerCase();
  return slotType === 'class' || source.includes('class') || source.includes('multiclass-starting-feat');
}

/**
 * @param {object} input
 * @param {object} input.draft                session.draftSelections
 * @param {object} [input.actor]
 * @param {string} [input.subtype]
 * @param {object} [input.facts]
 * @param {object|null} [input.facts.classModel]            resolved class model (null = unresolved)
 * @param {boolean|null} [input.facts.classFeatApplicable]  does the class owe a starting-feat pick? (null = could not be established)
 * @param {boolean|null} [input.facts.classTalentApplicable]
 * @param {number|null} [input.facts.skillAllowance]
 * @param {string[]} [input.facts.untrainableSkills]        names of trained picks no current source makes a class skill
 * @returns {{ ok:boolean, issues:Array<{code:string, stepId:string|null, message:string}>, firstStepId:string|null }}
 */
export function assessChargenLegality({ draft = {}, actor = null, subtype = null, facts = {} } = {}) {
  const issues = [];
  const add = (code, stepId, message) => issues.push({ code, stepId, message });
  const isDroid = subtype === 'droid' || !!draft.droid;

  // Class (identity + resolution)
  if (!draft.class) add(CHARGEN_LEGALITY_CODES.CLASS_MISSING, 'class', 'No class has been selected.');
  else if (!facts.classModel) add(CHARGEN_LEGALITY_CODES.CLASS_UNRESOLVED, 'class', 'The selected class could not be resolved to a certified class record.');

  // Species (droids use the droid builder instead)
  if (!isDroid && !draft.species && !draft.pendingSpeciesContext) add(CHARGEN_LEGALITY_CODES.SPECIES_MISSING, 'species', 'No species has been selected.');

  // A background's "Knowledge (Any)" is one Knowledge skill the player names (BG-RQ-001)
  const unnamedKnowledge = unnamedKnowledgeIssue(draft.pendingBackgroundContext ?? draft.background?.pendingContext);
  if (unnamedKnowledge) add(CHARGEN_LEGALITY_CODES.BACKGROUND_KNOWLEDGE_UNNAMED, 'background', unnamedKnowledge);

  const feats = asArray(draft.feats);
  const talents = asArray(draft.talents);

  // General feat entitlement (separate from the class starting feat)
  const requiredGeneral = getChargenGeneralFeatCount({ draft, actor, subtype });
  const general = feats.filter((f) => !isClassFeat(f));
  if (general.length < requiredGeneral) {
    add(CHARGEN_LEGALITY_CODES.GENERAL_FEAT_MISSING, 'general-feat',
      `${requiredGeneral - general.length} general feat selection${requiredGeneral - general.length === 1 ? '' : 's'} still required (${general.length}/${requiredGeneral}).`);
  }

  // Class starting-feat entitlement
  if (facts.classFeatApplicable === null) add(CHARGEN_LEGALITY_CODES.ENTITLEMENT_UNVERIFIABLE, 'class-feat', 'The class starting-feat entitlement could not be verified.');
  else if (facts.classFeatApplicable === true && feats.filter(isClassFeat).length < 1) {
    add(CHARGEN_LEGALITY_CODES.CLASS_FEAT_MISSING, 'class-feat', 'The class starting feat has not been selected.');
  }

  // Class talent entitlement (level 1 class-table award)
  if (facts.classTalentApplicable === null) add(CHARGEN_LEGALITY_CODES.ENTITLEMENT_UNVERIFIABLE, 'class-talent', 'The class talent entitlement could not be verified.');
  else if (facts.classTalentApplicable === true && facts.classModel) {
    const owed = countClassFeatureChoicesAtLevel(facts.classModel, 1, 'talent_choice');
    if (talents.length < owed) add(CHARGEN_LEGALITY_CODES.CLASS_TALENT_MISSING, 'class-talent', `${owed - talents.length} class talent selection${owed - talents.length === 1 ? '' : 's'} still required (${talents.length}/${owed}).`);
  }

  // Recorded exactly once
  const dupes = (list) => { const seen = new Set(); const out = []; for (const e of list) { const k = `${keyOf(e)}::${choiceOf(e)}`; if (keyOf(e) && seen.has(k)) out.push(keyOf(e)); seen.add(k); } return out; };
  const featDupes = dupes(feats); if (featDupes.length) add(CHARGEN_LEGALITY_CODES.FEAT_DUPLICATE, 'general-feat', `A feat is recorded more than once: ${[...new Set(featDupes)].join(', ')}.`);
  const talentDupes = dupes(talents); if (talentDupes.length) add(CHARGEN_LEGALITY_CODES.TALENT_DUPLICATE, 'class-talent', `A talent is recorded more than once: ${[...new Set(talentDupes)].join(', ')}.`);

  // Trained skills: never MORE than the allowance (training fewer stays optional until a ruling)
  const trained = asArray(draft.skills?.selected ?? draft.skills?.trained ?? (Array.isArray(draft.skills) ? draft.skills : []));
  if (Number.isFinite(facts.skillAllowance) && trained.length > facts.skillAllowance) {
    add(CHARGEN_LEGALITY_CODES.SKILLS_EXCEED_ALLOWANCE, 'skills', `${trained.length} skills are trained but only ${facts.skillAllowance} are allowed.`);
  }

  // Creation is not finished: every trained pick must still be legal after a class, species or background change (BG-RQ-003)
  if (asArray(facts.untrainableSkills).length) {
    add(CHARGEN_LEGALITY_CODES.SKILL_NOT_TRAINABLE, 'skills', `No longer a class skill, choose a replacement: ${facts.untrainableSkills.join(', ')}.`);
  }

  return { ok: issues.length === 0, issues, firstStepId: issues.find((i) => i.stepId)?.stepId ?? null };
}

export default { assessChargenLegality, CHARGEN_LEGALITY_CODES };
