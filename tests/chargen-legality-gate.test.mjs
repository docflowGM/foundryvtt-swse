import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// P0-B: finalization independently establishes that mandatory chargen entitlements were satisfied.
globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {} };
globalThis.document = globalThis.document || { readyState: 'complete', addEventListener() {}, createElement() { return {}; } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
const { assessChargenLegality: gate, CHARGEN_LEGALITY_CODES: C } = await import('../scripts/engine/progression/utils/chargen-legality-gate.js');

const soldierModel = { id: 'soldier', name: 'Soldier', levelProgression: [{ level: 1, features: [{ type: 'feat_choice', name: 'Bonus Feat' }, { type: 'talent_choice' }] }] };
const feat = (id, extra = {}) => ({ id, name: id, ...extra });
const soldierDraft = (over = {}) => ({
  class: { id: 'soldier', name: 'Soldier' }, species: { name: 'Zeltron' }, attributes: { values: { int: 10 } },
  feats: [feat('power-attack', { slotType: 'class' }), feat('weapon-focus', { slotType: 'heroic' })],
  talents: [{ id: 'armor-specialist', name: 'Armor Specialist' }], skills: { selected: ['endurance'] }, ...over,
});
const facts = (over = {}) => ({ classModel: soldierModel, classFeatApplicable: true, classTalentApplicable: true, ...over });
const codes = (r) => r.issues.map((i) => i.code);

test('a complete Soldier (1 general feat + class feat + class talent) passes', () => {
  const r = gate({ draft: soldierDraft(), facts: facts() });
  assert.deepEqual(r.issues, []); assert.equal(r.ok, true);
});

test('missing General Feat blocks finalization and points at the general-feat step; class feat does not count as the general feat', () => {
  const r = gate({ draft: soldierDraft({ feats: [feat('power-attack', { slotType: 'class' })] }), facts: facts() });
  assert.equal(r.ok, false); assert.deepEqual(codes(r), [C.GENERAL_FEAT_MISSING]); assert.equal(r.firstStepId, 'general-feat');
});

test('Human receives two general feats; one is not enough', () => {
  const draft = soldierDraft({ species: { name: 'Human' } });
  assert.deepEqual(codes(gate({ draft, facts: facts() })), [C.GENERAL_FEAT_MISSING]);
  draft.feats.push(feat('dodge', { slotType: 'heroic' }));
  assert.equal(gate({ draft, facts: facts() }).ok, true);
});

test('missing class starting feat / class talent block, each at its own step', () => {
  const noClassFeat = gate({ draft: soldierDraft({ feats: [feat('weapon-focus', { slotType: 'heroic' })] }), facts: facts() });
  assert.deepEqual(codes(noClassFeat), [C.CLASS_FEAT_MISSING]); assert.equal(noClassFeat.firstStepId, 'class-feat');
  const noTalent = gate({ draft: soldierDraft({ talents: [] }), facts: facts() });
  assert.deepEqual(codes(noTalent), [C.CLASS_TALENT_MISSING]); assert.equal(noTalent.firstStepId, 'class-talent');
});

test('missing class, unresolved class, or missing species block', () => {
  assert.ok(codes(gate({ draft: soldierDraft({ class: null }), facts: facts({ classModel: null, classFeatApplicable: false, classTalentApplicable: false }) })).includes(C.CLASS_MISSING));
  assert.ok(codes(gate({ draft: soldierDraft(), facts: facts({ classModel: null }) })).includes(C.CLASS_UNRESOLVED));
  assert.ok(codes(gate({ draft: soldierDraft({ species: null }), facts: facts() })).includes(C.SPECIES_MISSING));
});

test('an entitlement that cannot be verified is a refusal, never an assumption of satisfied', () => {
  const r = gate({ draft: soldierDraft(), facts: facts({ classFeatApplicable: null, classTalentApplicable: null }) });
  assert.deepEqual(codes(r), [C.ENTITLEMENT_UNVERIFIABLE, C.ENTITLEMENT_UNVERIFIABLE]);
});

test('duplicates are rejected; the same feat with different choices is allowed', () => {
  const dup = gate({ draft: soldierDraft({ feats: [...soldierDraft().feats, feat('weapon-focus', { slotType: 'heroic' })] }), facts: facts() });
  assert.ok(codes(dup).includes(C.FEAT_DUPLICATE));
  const choiceA = feat('skill-focus', { slotType: 'heroic', system: { selectedChoice: 'stealth' } });
  const choiceB = feat('skill-focus', { slotType: 'heroic', system: { selectedChoice: 'perception' } });
  assert.ok(!codes(gate({ draft: soldierDraft({ species: { name: 'Human' }, feats: [feat('power-attack', { slotType: 'class' }), choiceA, choiceB] }), facts: facts() })).includes(C.FEAT_DUPLICATE));
});

test('optional choices stay optional: no trained skills, no background, no Force selections', () => {
  assert.equal(gate({ draft: soldierDraft({ skills: null, background: null }), facts: facts() }).ok, true);
});

test('trained skills beyond the allowance are refused; fewer remain optional', () => {
  const over = gate({ draft: soldierDraft({ skills: { selected: ['a', 'b', 'c'] } }), facts: facts({ skillAllowance: 2 }) });
  assert.deepEqual(codes(over), [C.SKILLS_EXCEED_ALLOWANCE]);
  assert.equal(gate({ draft: soldierDraft({ skills: { selected: ['a'] } }), facts: facts({ skillAllowance: 2 }) }).ok, true);
});

test('FINALIZER: a bypassed mandatory selection is refused before anything is compiled or applied (no partial grants)', async () => {
  const { ProgressionFinalizer } = await import('../scripts/apps/progression-framework/shell/progression-finalizer.js');
  let compiled = false; let applied = false;
  const rc = ProgressionFinalizer._compileMutationPlan; const ra = ProgressionFinalizer._applyMutationPlan;
  ProgressionFinalizer._compileMutationPlan = async () => { compiled = true; throw new Error('must not compile'); };
  ProgressionFinalizer._applyMutationPlan = async () => { applied = true; return {}; };
  const realAssess = ProgressionFinalizer._assessChargenEntitlements;
  try {
    // Real path, stubbing only the registry-backed fact gathering: the General Feat step was bypassed.
    ProgressionFinalizer._assessChargenEntitlements = async (state) => gate({ draft: state.progressionSession.draftSelections, facts: facts() });
    const actor = { id: 'new1', type: 'character', name: 'T', system: {}, items: [] };
    const session = { subtype: 'actor', subtypeAdapter: null, draftSelections: soldierDraft({ feats: [feat('power-attack', { slotType: 'class' })], survey: { startingCreditsResolved: true } }) };
    const res = await ProgressionFinalizer.finalize({ mode: 'chargen', sessionId: 's1', actor, progressionSession: session }, actor);
    assert.equal(res.success, false); assert.equal(res.committed, false); assert.equal(res.chargenIncomplete, true);
    assert.equal(res.code, 'CHARGEN_ENTITLEMENT_INCOMPLETE'); assert.equal(res.firstStepId, 'general-feat');
    assert.equal(compiled, false); assert.equal(applied, false);
  } finally {
    ProgressionFinalizer._assessChargenEntitlements = realAssess; ProgressionFinalizer._compileMutationPlan = rc; ProgressionFinalizer._applyMutationPlan = ra;
  }
});
