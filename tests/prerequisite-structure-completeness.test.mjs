/**
 * P0 canonical prerequisite integrity: a compiled prerequisite structure must carry every feat / talent / trained-skill clause its own
 * text names. Incomplete structures were certified COMPILED (Echani Training without Martial Arts I, Martial Arts II/III without the
 * earlier Martial Arts feats, Sniper without Point-Blank Shot / Precise Shot, ...) and the runtime evaluated them permissively. The
 * index builder now demotes them; the runtime then evaluates the full prerequisite text (offline; production AbilityEngine).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './helpers/session-harness.mjs'; // installs the shared Foundry shims the registries need
import { installPackShim, installFetchShim } from './helpers/pack-shim.mjs';

installPackShim();
installFetchShim();
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const { textStructureDisagreements } = await import('../tools/lib/prq-facts.mjs');
const { AbilityEngine } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/AbilityEngine.js');
// The text path resolves feat/talent names through the registries, exactly as in Foundry after init.
const { FeatRegistry } = await import('/systems/foundryvtt-swse/scripts/registries/feat-registry.js');
await FeatRegistry.initialize();
const lines = (f) => fs.readFileSync(new URL(`../packs/${f}.db`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const feats = lines('feats'); const talents = lines('talents');
const index = JSON.parse(fs.readFileSync(new URL('../data/generated/canonical-prerequisite-index.json', import.meta.url), 'utf8'));
// Foundry installs the generated index at init; install it here so COMPILED records take the compiled path exactly as at runtime.
const { installCanonicalPrerequisiteIndex } = await import('/systems/foundryvtt-swse/scripts/engine/progression/prerequisites/canonical-prerequisite-index.js');
assert.equal(installCanonicalPrerequisiteIndex(index), true);
const refs = { feats: new Set(feats.map((r) => r.name.toLowerCase())), talents: new Set(talents.map((r) => r.name.toLowerCase())) };
const featDoc = (name) => { const r = feats.find((f) => f.name === name); assert.ok(r, name); return { ...r, uuid: `Compendium.foundryvtt-swse.feats.Item.${r._id}` }; };
let n = 0;
const actor = ({ feats: owned = [], dex = 14, str = 14, bab = 0, trained = [] } = {}) => ({
  id: `prq-${++n}`, name: 'Tester', type: 'character',
  items: owned.map((name, i) => ({ id: `o${n}-${i}`, type: 'feat', name, system: {} })),
  system: { attributes: { str: { base: str }, dex: { base: dex }, con: { base: 10 }, int: { base: 10 }, wis: { base: 10 }, cha: { base: 10 } },
    bab, baseAttackBonus: bab, skills: Object.fromEntries(trained.map((k) => [k, { trained: true }])), progression: {} },
});

test('no COMPILED index entry omits a feat, talent or trained skill its own text names', () => {
  const offenders = Object.values(index.entries).filter((e) => e.state === 'COMPILED' && textStructureDisagreements(e.text, e.structure, refs).length);
  assert.deepEqual(offenders.map((e) => `${e.domain}:${e.name}`), []);
});

test('the reported records are no longer certified complete', () => {
  for (const name of ['Echani Training', 'Martial Arts II', 'Martial Arts III', 'Sniper', 'Deadly Sniper', 'Dual Weapon Mastery II']) {
    const e = Object.values(index.entries).find((x) => x.domain === 'feat' && x.name === name);
    assert.notEqual(e.state, 'COMPILED', name);
  }
});

test('Echani Training requires Martial Arts I (and Dexterity 13)', () => {
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ dex: 14 }), featDoc('Echani Training'), {}).legal, false, 'no Martial Arts I');
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ dex: 12, feats: ['Martial Arts I'] }), featDoc('Echani Training'), {}).legal, false, 'Dex 12');
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ dex: 14, feats: ['Martial Arts I'] }), featDoc('Echani Training'), {}).legal, true, 'both met');
});

test('Martial Arts II / III require the earlier Martial Arts feats as well as BAB', () => {
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 3 }), featDoc('Martial Arts II'), {}).legal, false);
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 3, feats: ['Martial Arts I'] }), featDoc('Martial Arts II'), {}).legal, true);
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 6, feats: ['Martial Arts I'] }), featDoc('Martial Arts III'), {}).legal, false, 'no Martial Arts II');
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 6, feats: ['Martial Arts I', 'Martial Arts II'] }), featDoc('Martial Arts III'), {}).legal, true);
});

test('Sniper chain: Sniper needs Point-Blank Shot and Precise Shot; Deadly Sniper needs Sniper', () => {
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 4 }), featDoc('Sniper'), {}).legal, false);
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 4, feats: ['Point-Blank Shot', 'Precise Shot'] }), featDoc('Sniper'), {}).legal, true);
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ bab: 4, feats: ['Point-Blank Shot', 'Precise Shot'], trained: ['stealth'] }), featDoc('Deadly Sniper'), {}).legal, false, 'no Sniper');
});

test('a complete compiled structure is still evaluated from its structure (Force Training: Force Sensitivity + trained Use the Force)', () => {
  const e = Object.values(index.entries).find((x) => x.domain === 'feat' && x.name === 'Force Training');
  assert.equal(e.state, 'COMPILED');
  const ok = AbilityEngine.evaluateAcquisition(actor({ feats: ['Force Sensitivity'], trained: ['useTheForce'] }), featDoc('Force Training'), {});
  assert.equal(ok.legal, true, JSON.stringify(ok.missingPrereqs));
  assert.equal(ok.evaluation?.details?.canonicalIndex?.state, 'COMPILED', 'evaluated from the compiled structure');
  // The structure spells the skill "usetheforce"; actors and chargen key it "useTheForce" -- both must match (regression: always refused).
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ feats: ['Force Sensitivity'] }), featDoc('Force Training'), { selectedSkills: ['useTheForce'] }).legal, true, 'pending chargen training');
  const untrained = AbilityEngine.evaluateAcquisition(actor({ feats: ['Force Sensitivity'] }), featDoc('Force Training'), {});
  assert.equal(untrained.legal, false);
  assert.deepEqual(untrained.missingPrereqs, ['Requires training in Use the Force']);
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ trained: ['useTheForce'] }), featDoc('Force Training'), {}).legal, false, 'no Force Sensitivity');
});

test('fail closed: an unparsed clause never grants eligibility while the canonical feat registry is not loaded', () => {
  const orig = { isInitialized: FeatRegistry.isInitialized, getAll: FeatRegistry.getAll, getByName: FeatRegistry.getByName };
  Object.assign(FeatRegistry, { isInitialized: () => false, getAll: () => [], getByName: () => null }); // registry not loaded yet
  try {
    const r = AbilityEngine.evaluateAcquisition(actor({ dex: 14, feats: ['Martial Arts I'] }), featDoc('Echani Training'), {});
    assert.equal(r.legal, false);
  } finally { Object.assign(FeatRegistry, orig); }
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ dex: 14, feats: ['Martial Arts I'] }), featDoc('Echani Training'), {}).legal, true);
});

test('compiled skill leaves resolve the canonical skill id: readable message, and a trained actor passes (Resurgence: Trained in Endurance)', async () => {
  const { skillDisplayLabel, canonicalizeSkillKey } = await import('/systems/foundryvtt-swse/scripts/utils/skill-normalization.js');
  assert.equal(canonicalizeSkillKey('6d2ac22d9fcf402f'), 'stealth');
  assert.equal(skillDisplayLabel('6d2ac22d9fcf402f'), 'Stealth');
  assert.equal(skillDisplayLabel('useTheForce'), 'Use the Force');
  const e = Object.values(index.entries).find((x) => x.domain === 'feat' && x.name === 'Resurgence');
  assert.equal(e.state, 'COMPILED');
  const untrained = AbilityEngine.evaluateAcquisition(actor(), featDoc('Resurgence'), {});
  assert.equal(untrained.legal, false);
  assert.equal(untrained.evaluation?.details?.canonicalIndex?.state, 'COMPILED', 'evaluated from the compiled structure');
  assert.deepEqual(untrained.missingPrereqs, ['Requires training in Endurance']);
  assert.equal(AbilityEngine.evaluateAcquisition(actor({ trained: ['endurance'] }), featDoc('Resurgence'), {}).legal, true, 'trained in Endurance');
  assert.equal(AbilityEngine.evaluateAcquisition(actor(), featDoc('Resurgence'), { selectedSkills: ['endurance'] }).legal, true, 'pending Endurance training counts');
});

test('finalization refuses a feat whose prerequisite chain is missing (Echani Training without Martial Arts I), and accepts the completed chain', async () => {
  const { validateFinalProgressionPrerequisites } = await import('/systems/foundryvtt-swse/scripts/engine/progression/validation/finalization-prerequisite-validator.js');
  const echani = featDoc('Echani Training');
  const run = (owned, draft) => {
    const a = actor({ dex: 14, feats: owned });
    a.system.level = 1; a.flags = {};
    const session = { sessionId: `s-${a.id}`, mode: 'chargen', actor: a, draftSelections: draft, getSelection: (k) => draft[k] };
    return validateFinalProgressionPrerequisites({ actor: a, progressionSession: session, mode: 'chargen' });
  };
  const refused = await run([], { feats: [{ id: echani._id, name: echani.name, uuid: echani.uuid }] });
  assert.equal(refused.ok, false, JSON.stringify(refused.details));
  assert.ok(refused.errors.some((e) => /Echani Training/.test(e) && /Martial Arts I/.test(e)), JSON.stringify(refused.errors));
  const accepted = await run(['Martial Arts I'], { feats: [{ id: echani._id, name: echani.name, uuid: echani.uuid }] });
  assert.equal(accepted.ok, true, JSON.stringify(accepted.errors));
});

test('species-exclusive feats stay species-gated (Nikto Survival)', () => {
  const nikto = actor(); nikto.system.species = 'Nikto'; nikto.system.details = { species: 'Nikto' };
  const human = actor(); human.system.species = 'Human'; human.system.details = { species: 'Human' };
  assert.equal(AbilityEngine.evaluateAcquisition(human, featDoc('Nikto Survival'), {}).legal, false);
  assert.equal(AbilityEngine.evaluateAcquisition(actor(), featDoc('Nikto Survival'), { selectedSpecies: 'Nikto' }).legal, true, 'pending species Nikto');
});
