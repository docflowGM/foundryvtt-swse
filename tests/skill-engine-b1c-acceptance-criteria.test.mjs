// Skill Engine V2 — contract acceptance criteria (owner list, Stage A section K.4) before any live consumer.
// Criteria 4-6 are tested here; 1-3 and 7-8 are tested in the B1 / B1b tests, and this file asserts those named checks still exist so the
// coverage map below cannot silently rot. Pure unit tests; non-mutating; no actor documents.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };

const S = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js');
const I = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-interaction-contract.js');

let n = 0;
const t = (name, fn) => { fn(); n++; };
const src = { identity: 'feat.example-source', documentType: 'feat', ruleId: 'example-source.rule-1' };
const env = (kind, extra) => ({ schema: 1, kind, source: src, scope: { skill: 'perception' }, ...extra });
const ok = (e) => assert.equal(S.validateSkillEffect(e).valid, true, JSON.stringify(S.validateSkillEffect(e).errors));
const bad = (e, re) => assert.match(S.validateSkillEffect(e).errors.join(' | '), re);

// ---- criterion 4: reroll and outcome trigger semantics -------------------------------------------------------------------------
t('4: reroll triggers are a closed vocabulary', () => {
  for (const trigger of Object.values(S.RerollTrigger)) ok(env('reroll', { outcome: 'mustAccept', trigger }));
  bad(env('reroll', { outcome: 'mustAccept', trigger: 'whenever' }), /trigger must be one of always, onFailure/);
  bad(env('reroll', { outcome: 'mustAccept' }), /trigger must be one of/);
});

// ---- criterion 5: resource costs and ownership ---------------------------------------------------------------------------------
t('5: a cost names its resource, a positive amount and an explicit payer; no default payer', () => {
  for (const paidBy of Object.values(S.CostPayer)) ok({ ...env('reroll', { outcome: 'keepBetter', trigger: 'always' }), cost: { resource: 'forcePoint', amount: 1, paidBy } });
  bad({ ...env('reroll', { outcome: 'keepBetter', trigger: 'always' }), cost: { resource: 'forcePoint', amount: 1 } }, /cost\.paidBy must be one of sourceOwner, operator, payer/);
  bad({ ...env('reroll', { outcome: 'keepBetter', trigger: 'always' }), cost: { resource: 'Force Point', amount: 1, paidBy: 'operator' } }, /lowerCamel resource identifier/);
  bad({ ...env('reroll', { outcome: 'keepBetter', trigger: 'always' }), cost: { resource: 'forcePoint', amount: 1, paidBy: 'operator', refund: true } }, /unknown cost field 'refund'/);
});

t('5: action costs are exactly the action-economy authority vocabulary', () => {
  const text = fs.readFileSync('scripts/engine/combat/action/action-economy-consumption.js', 'utf8');
  const labels = text.match(/const labels = \{([\s\S]*?)\};/)[1];
  const authority = [...labels.matchAll(/^\s*'?([a-z-]+)'?\s*:/gm)].map((m) => m[1]).sort();
  assert.deepEqual(Object.values(S.SkillActionCost).sort(), authority, 'SkillActionCost equals the normalized action types of ActionEconomyConsumption');
  ok(env('override', { actionCost: 'swift' }));
  bad(env('override', { actionCost: 'Swift Action' }), /actionCost must be one of/);
  assert.equal(I.validateSkillInteraction({ schema: 1, interactionId: 'perception.example', source: { kind: 'skillApplication', identity: 'perception.example' },
    checkPlan: { mode: 'single', checks: [{ stepId: 's', checkKind: 'skill', skill: 'perception' }] }, resultRoute: { kind: 'check-only' }, time: { actionCost: 'two swift' } }).errors.some((e) => /time\.actionCost must be one of/.test(e)), true);
  ok(env('override', { time: { publishedElapsedTime: '1 minute', gmAdjudicated: true } }));
  bad(env('override', { time: '1 minute' }), /DECISION-001/);
});

// ---- criterion 6: formula grammar and validation ------------------------------------------------------------------------------
t('6: grammar v1 accepts integers, facts, + - *, explicit floor division, min/max and parentheses', () => {
  for (const f of ['2', '-1', '@heroicLevel', 'floor(@heroicLevel / 2)', '10 + floor(@heroicLevel / 2)', '2 * @alliesWithFeat(feat.example-team)',
    'min(@heroicLevel, 5)', 'max(0, @heroicLevel - 1)', '(1 + @heroicLevel) * 2']) {
    assert.equal(S.parseSkillEffectFormula(f).valid, true, f);
  }
  assert.deepEqual(S.parseSkillEffectFormula('10 + floor(@heroicLevel / 2) + @wisMod').facts, ['heroicLevel', 'wisMod'], 'a formula lists the facts it needs');
});

t('6: grammar v1 rejects dice, bare division, bad facts, unknown functions and trailing input', () => {
  for (const f of ['1d20', '@heroicLevel / 2', 'floor(@heroicLevel / 0)', '@Heroic', 'abs(-2)', '2 +', '2 2', 'halfHeroicLevel', '@heroicLevel; x', '1.5']) {
    assert.equal(S.parseSkillEffectFormula(f).valid, false, f);
  }
  bad(env('bonus', { value: '1d6', type: 'competence' }), /value: formula '1d6'/);
  bad(env('override', { dc: 'DC 15' }), /dc: formula/);
  ok(env('bonus', { value: 'floor(@heroicLevel / 2)', type: 'untyped' }));
});

t('6: evaluation is integer arithmetic over supplied facts and fails closed on a missing fact', () => {
  assert.deepEqual(S.evaluateSkillEffectValue(3), { ok: true, value: 3, missing: [], errors: [] });
  assert.equal(S.evaluateSkillEffectValue('10 + floor(@heroicLevel / 2)', { heroicLevel: 7 }).value, 13);
  assert.equal(S.evaluateSkillEffectValue('-floor(@heroicLevel / 2)', { heroicLevel: 5 }).value, -2);
  assert.equal(S.evaluateSkillEffectValue('min(@x, 5) * 2', { x: 9 }).value, 10);
  const missing = S.evaluateSkillEffectValue('@heroicLevel + @wisMod', { heroicLevel: 4 });
  assert.deepEqual([missing.ok, missing.value, missing.missing], [false, null, ['wisMod']], 'a missing fact is never read as 0');
  assert.equal(S.evaluateSkillEffectValue('@x', { x: NaN }).ok, false);
  assert.equal(S.evaluateSkillEffectValue('1d6').ok, false);
});

// ---- coverage map for criteria tested elsewhere -------------------------------------------------------------------------------
t('coverage map: criteria 1-3 and 7-8 keep their named checks in the B1 / B1b tests', () => {
  const b1 = fs.readFileSync('tests/skill-engine-b1-contract.test.mjs', 'utf8');
  const b1b = fs.readFileSync('tests/skill-engine-b1b-interaction.test.mjs', 'utf8');
  const map = [
    ['1 context-fact identities and provenance', b1, /provenance/],
    ['2 published source identity and rule identity', b1, /ruleId/],
    ['3 skill and application scope', b1, /canonical skill key/],
    ['7 multi-check interaction support', b1b, /check plans: none has no checks, single has one, staged has two or more/],
    ['8 final results and idempotent outcome dispatch', b1b, /outcome dispatch key: final results only/]
  ];
  for (const [criterion, text, re] of map) assert.match(text, re, `criterion ${criterion}`);
});

console.log(`skill-engine contract acceptance criteria OK (${n})`);
