// Summary step shakedown (owner, 2026-12-21): one readiness contract (badge, footer, Confirm all from validate(), never render timing);
// a blank name is not blocking (finalization keeps the actor's name); "Knowledge(all skills, taken individually)" displays as "Knowledge"
// (display only; Soldier keeps "Knowledge (Tactics)"); an optional portrait is staged in the draft and applied only by the finalizer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; window.addEventListener ??= () => {}; window.removeEventListener ??= () => {};
globalThis.document ??= { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), addEventListener() {}, body: { appendChild() {} }, head: { appendChild() {} } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.foundry = globalThis.foundry ?? {}; globalThis.foundry.utils = globalThis.foundry.utils ?? {};
globalThis.foundry.utils.randomID ??= () => 'x'; globalThis.foundry.utils.deepClone ??= (v) => JSON.parse(JSON.stringify(v));
globalThis.foundry.applications = globalThis.foundry.applications ?? { api: { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => B } };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() {} };
const { SummaryStep } = await import('../scripts/apps/progression-framework/steps/summary-step.js');

const mkStep = ({ credits = { needsResolution: false, resolved: true }, cls = { name: 'Scoundrel' } } = {}) => {
  const step = Object.create(SummaryStep.prototype);
  Object.assign(step, { _activeMode: 'chargen', _startingLevel: 1, _creditsState: credits, _hpGainState: {}, _isReviewComplete: false, _characterName: '', _portraitImg: '',
    _summary: { class: cls, species: "Twi'lek", attributes: { str: 8 }, feats: [{}], hpCalculation: { total: 20 } } });
  step._calculateRequiredFeats = () => 1;
  step._hasCharacterName = () => false; step._getResolvedCharacterName = () => '';
  return step;
};

test('readiness: Ready even before the DOM marks the review complete (no render-timing dependency); badge = footer = Confirm', () => {
  const step = mkStep();
  const r = step.getFinalizationReadiness();
  assert.equal(r.ready, true); assert.equal(r.label, 'Ready to create character');
  assert.equal(step.getSelection().isComplete, true, 'footer agrees');
  assert.deepEqual(step.getBlockingIssues(), [], 'Confirm agrees');
});

test('readiness: unresolved credits or a missing class block, with a specific label; a blank name does not', () => {
  const credits = mkStep({ credits: { needsResolution: true, resolved: false } });
  const r = credits.getFinalizationReadiness();
  assert.equal(r.ready, false); assert.match(r.label, /1 item to resolve/);
  assert.ok(r.validation.errors.some((e) => /starting credits/i.test(e)));
  assert.equal(credits.getSelection().isComplete, false);
  assert.equal(mkStep({ cls: null }).getFinalizationReadiness().ready, false);
  assert.equal(mkStep().getFinalizationReadiness().ready, true, 'blank name keeps the actor name: not blocking');
});

test('Knowledge wildcard class skill displays as "Knowledge" (display only); Soldier keeps Knowledge (Tactics)', async () => {
  const step = mkStep();
  step._hasForceSensitivityForLedger = () => false;
  step._collectTrainedSkillKeysForLedger = () => new Set(); step._collectFocusedSkillKeysForLedger = () => new Set();
  const labels = (skills) => { const orig = SummaryStep.prototype._buildClassSkillLedger; return orig.call(step, { species: { classSkills: skills } }).map((r) => r.label); };
  const scoundrel = labels(['Deception', 'Knowledge(all skills, taken individually)', 'Stealth']);
  assert.ok(scoundrel.includes('Knowledge'), JSON.stringify(scoundrel)); assert.ok(!scoundrel.some((l) => /individually/i.test(l)));
  const { getSkillLabel, getSkillAbility } = await import('/systems/foundryvtt-swse/scripts/engine/progression/skills/skill-display.js');
  assert.equal(getSkillLabel('Knowledge(all skills, taken individually)'), 'Knowledge'); assert.equal(getSkillAbility('Knowledge(all skills, taken individually)'), 'int');
  assert.ok(labels(['Knowledge (Tactics)']).some((l) => /tactics/i.test(l) && l !== 'Knowledge'), 'Soldier keeps Knowledge (Tactics)');
});

test('portrait: staged in the draft (business items), never written to the actor before Confirm; the finalizer applies it', async () => {
  const commits = [];
  const step = mkStep();
  step._resolveSpeciesPortraitFromSummary = () => 'species.webp';
  const shell = { actor: { img: 'icons/svg/mystery-man.svg', update: () => { throw new Error('no actor write before Confirm'); } },
    progressionSession: { draftSelections: { survey: {} }, getSelection: () => ({}), commitSelection: (_stepId, k, v) => commits.push([k, v]) }, requestRender() {} };
  step._stableStringify = (v) => JSON.stringify(v);
  step._setStagedPortrait('worlds/x/portraits/yarek.webp', shell);
  assert.equal(step._summary.portrait, 'worlds/x/portraits/yarek.webp'); assert.equal(step._summary.portraitStaged, true);
  assert.ok(commits.some(([k, v]) => k === 'survey' && v.portraitImg === 'worlds/x/portraits/yarek.webp'), 'staged in the survey business items');
  step._setStagedPortrait('', shell);
  assert.equal(step._summary.portrait, 'species.webp', 'clearing falls back to the actor / species portrait');
  const fin = fs.readFileSync(new URL('../scripts/apps/progression-framework/shell/progression-finalizer.js', import.meta.url), 'utf8');
  assert.match(fin, /const stagedPortrait = typeof summary\.portraitImg === 'string'[\s\S]*if \(stagedPortrait\) \{\s*set\.img = stagedPortrait;/, 'finalizer applies the staged portrait in its atomic plan');
  const tpl = fs.readFileSync(new URL('../templates/apps/progression-framework/details-panel/summary-business-details.hbs', import.meta.url), 'utf8');
  assert.match(tpl, /data-action="summary-choose-portrait"/); assert.match(tpl, /\(optional\)/);
});
