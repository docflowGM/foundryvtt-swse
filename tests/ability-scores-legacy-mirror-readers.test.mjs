/**
 * Yarek and Xyra'tek exports: `system.abilities` holds 10 for every ability while `system.attributes` holds the real scores. No rule may
 * read the stale block first. Real modules, export-shaped actors (attributes = base/racial/enhancement/temp only); not FOUNDRY_TESTED.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.window ??= globalThis;
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications ??= { api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
for (const l of ['log', 'info', 'debug', 'warn']) console[l] = () => {};
const S = '/systems/foundryvtt-swse/scripts/';
const SCORES = { str: 9, dex: 18, con: 14, int: 13, wis: 15, cha: 16 };
const actor = () => ({
  id: 'y', name: 'Yarek', type: 'character', items: [], flags: {},
  system: {
    level: 4,
    attributes: Object.fromEntries(Object.entries(SCORES).map(([k, v]) => [k, { base: v - (k === 'dex' ? 2 : 0), racial: k === 'dex' ? 2 : 0, enhancement: 0, temp: 0 }])),
    abilities: Object.fromEntries(Object.keys(SCORES).map((k) => [k, { base: 10, racial: 0, temp: 0, total: 10, mod: 0, value: 10 }])),
  },
});

test('the character summary, projection and hit-point fallbacks use the real scores', async () => {
  const { SummaryStep } = await import(`${S}apps/progression-framework/steps/summary-step.js`);
  const { ProjectionEngine } = await import(`${S}apps/progression-framework/shell/projection-engine.js`);
  const { ProgressionFinalizer: F } = await import(`${S}apps/progression-framework/shell/progression-finalizer.js`);
  const step = Object.create(SummaryStep.prototype);
  assert.deepEqual(step._getCurrentAttributeScores(actor()), SCORES);
  assert.equal(step._getConModifier(actor()), 2);
  assert.equal(step._getConModifier({ ...actor(), type: 'droid' }), 0);
  const projected = ProjectionEngine._projectAttributes({}, actor());
  assert.deepEqual(Object.fromEntries(Object.entries(projected).map(([k, v]) => [k, v.score])), SCORES, 'level-up projection');
  assert.equal(ProjectionEngine._projectAttributes({ attributes: { values: { str: 12 } } }, actor()).str.score, 12, 'a draft score wins');
  assert.equal(F._normalizeAttributeValues({}, actor()).cha, 16);
  assert.equal(F._computeStartingHP({ name: 'Scoundrel', system: { base_hp: 18 } }, {}, actor()).total, 20, 'Yarek level 1: 18 + Con 2');
});

test('level-up languages read the real Intelligence', async () => {
  const { LanguageStep } = await import(`${S}apps/progression-framework/steps/language-step.js`);
  assert.equal(Object.create(LanguageStep.prototype)._getActorAbilityScore(actor(), 'int'), 13);
});

test('suggestions, equipment scoring and the suggestion cache see the real scores', async () => {
  const { getAbilityScore, getAbilityMod } = await import(`${S}engine/suggestion/force-rule-adapter.js`);
  assert.equal(getAbilityScore(actor(), 'wis'), 15); assert.equal(getAbilityMod(actor(), 'cha'), 3);
  const { WeaponScoringEngine: W } = await import(`${S}engine/suggestion/equipment/weapon-scoring-engine.js`);
  assert.deepEqual(W._extractCharacterContext(actor()).attributes, { str: -1, dex: 4, con: 2, int: 1, wis: 2, cha: 3 });
  assert.ok(W._inferCombatRoles(actor()).includes('ranged-capable'));
});

test('Force capacity and trained-skill counts use the real modifier', async () => {
  const { ForceAuthorityEngine } = await import(`${S}engine/progression/engine/force-authority-engine.js`);
  const force = { ...actor(), items: [{ type: 'feat', name: 'Force Sensitivity' }, { type: 'feat', name: 'Force Training' }] };
  const key = ForceAuthorityEngine._getForceAbilityKey();
  assert.equal(await ForceAuthorityEngine.getForceCapacity(force), 2 + Math.floor((SCORES[key] - 10) / 2), key);
  const { ProgressionContentAuthority: P } = await import(`${S}engine/progression/content/progression-content-authority.js`);
  assert.equal(P.getClassSkillAllowance({ grants: { trainedSkills: 4 } }, null, actor()), 5);
  assert.equal(P.getClassSkillAllowance({ grants: { trainedSkills: 4 } }, { int: { modifier: 3 } }, actor()), 7, 'a draft modifier wins');
});

test('an actor that only has the old block still works', async () => {
  const { getAbilityScore } = await import(`${S}engine/suggestion/force-rule-adapter.js`);
  assert.equal(getAbilityScore({ system: { abilities: { dex: { total: 15, mod: 2 } } } }, 'dex'), 15);
});

// Protected Phase 5C files: listed here because changing them needs the owner's approval.
const PROTECTED_PENDING = ['scripts/engine/combat/reactions/reaction-registry.js'];
test('no rule reads the old block before the real one', () => {
  const files = execFileSync('git', ['ls-files', 'scripts/engine', 'scripts/apps', 'scripts/sheets'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.js'));
  const found = [];
  for (const f of files) {
    const text = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/abilities\?\.\[?['"\w]+\]?\??\.(?:mod|modifier|value|total|base)\s*(?:\?\?|\|\||,)\s*(?:\/\/.*)?\s*\(?(?:actor|this\.actor|system|character)?\??\.?(?:system)?\??\.?attributes\?\./.test(text)) found.push(f);
  }
  assert.deepEqual(found.filter((f) => !PROTECTED_PENDING.includes(f)), []);
});
