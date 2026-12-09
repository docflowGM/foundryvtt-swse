// Skill Engine V2 Stage B1 — contract modules (SkillEffect v1 schema, typed ledger, request/decision/result).
// Owner decisions OD-3 / OD-4 (2026-12-08). Pure unit tests; non-mutating; no actor documents.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };

const S = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js');
const L = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js');
const { STACKING_RULES } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');

let n = 0;
const t = (name, fn) => { fn(); n++; };
const src = { identity: 'feat.example-source', documentType: 'feat', ruleId: 'example-source.rule-1' };
const env = (kind, extra) => ({ schema: 1, kind, source: src, scope: { skill: 'perception' }, ...extra });

// ---- SkillEffect v1 schema -------------------------------------------------------------------------------------------
t('one valid declaration per kind', () => {
  const samples = [
    env('bonus', { value: 2, type: 'competence' }),
    env('bonus', { value: 1, type: 'competence', scaling: { fact: 'alliesWithFeat(feat.example-team)', per: 1, max: 5 } }),
    env('penalty', { value: -5, type: 'penalty' }),
    env('bonus', { value: 2, type: 'circumstance', circumstance: 'higherGround' }),
    env('trained', { treatAs: 'trained' }),
    env('permission', { mode: 'take10', effect: 'allow', overrides: ['threatened'] }),
    env('abilitySubstitution', { from: 'cha', to: 'int' }),
    env('skillSubstitution', { fromSkill: 'perception', toSkill: 'useTheForce' }),
    env('reroll', { outcome: 'keepBetter', trigger: 'always' }),
    env('rerollUpgrade', { outcome: 'keepBetter' }),
    env('dieUpgrade', { steps: 1 }),
    env('override', { dc: 15 }),
    env('aid', { amount: 4, requires: ['alliesWithFeat(feat.example-team)'] }),
    env('outcome', { trigger: 'byMargin', margin: 5, rider: { owner: 'healing', effect: 'bonusHitPoints' } }),
    env('outcome', { trigger: 'onNatural', natural: 20, rider: { owner: 'forcePoints', effect: 'gainForcePoint' } }),
    env('skillSubstitution', { fromSkill: 'perception', toSkill: 'mechanics', treatAsTrained: false })
  ];
  assert.equal(new Set(samples.map(s => s.kind)).size, Object.keys(S.SkillEffectKind).length, 'every kind sampled');
  for (const s of samples) assert.deepEqual(S.validateSkillEffect(s), { valid: true, errors: [] }, `${s.kind} should validate`);
  assert.equal(S.validateSkillEffects(samples).valid, true);
});

t('envelope rules: schema, kind, source, scope, when, limit, cost', () => {
  const bad = (e, re) => { const r = S.validateSkillEffect(e); assert.equal(r.valid, false); assert.ok(r.errors.some(m => re.test(m)), `${re} in ${r.errors}`); };
  bad({ ...env('bonus', { value: 1, type: 'competence' }), schema: 2 }, /schema must be 1/);
  bad(env('fancyBonus', {}), /kind must be one of/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), source: { identity: 'Has Spaces', documentType: 'feat', ruleId: 'r' } }, /source\.identity/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), source: { identity: 'feat.example-source', documentType: 'feat' } }, /source\.ruleId/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), scope: { skill: 'Perception' } }, /canonical skill key/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), scope: { skill: 'knowledge' } }, /canonical skill key/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), when: [{ fact: 'Threatened!' }] }, /context-fact identifier/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), limit: { per: 'week' } }, /limit\.per/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), cost: { resource: 'forcePoint', amount: 0 } }, /cost\.amount/);
  bad({ ...env('bonus', { value: 1, type: 'competence' }), skillCheckBonuses: [] }, /unknown field 'skillCheckBonuses'/);
});

t('payload rules', () => {
  const bad = (e, re) => { const r = S.validateSkillEffect(e); assert.equal(r.valid, false); assert.ok(r.errors.some(m => re.test(m)), `${re} in ${r.errors}`); };
  bad(env('bonus', { value: 2, type: 'luck' }), /ModifierTypes type/);
  bad(env('bonus', { value: null, type: 'competence' }), /integer or a formula/);
  bad(env('bonus', { value: 1.5, type: 'competence' }), /integer or a formula/);
  bad(env('permission', { mode: 'take30', effect: 'allow' }), /mode must be one of/);
  bad(env('permission', { mode: 'take10', effect: 'allow', overrides: ['bored'] }), /overrides/);
  bad(env('abilitySubstitution', { from: 'int', to: 'int' }), /two different ability keys/);
  bad(env('skillSubstitution', { fromSkill: 'perception', toSkill: 'perception' }), /two different canonical skill keys/);
  bad(env('reroll', { outcome: 'best', trigger: 'always' }), /outcome must be one of/);
  bad(env('override', {}), /at least one of dc, actionCost, time/);
  bad(env('outcome', { trigger: 'onSuccess', rider: { effect: 'x' } }), /rider must be/);
  bad(env('outcome', { trigger: 'onNatural', natural: 21, rider: { owner: 'o', effect: 'e' } }), /d20 face/);
  bad(env('skillSubstitution', { fromSkill: 'perception', toSkill: 'mechanics', treatAsTrained: 'yes' }), /treatAsTrained must be boolean/);
});

t('bonus types are exactly the ModifierTypes authority (no parallel type list); penalty, cap and meta types are not bonuses', () => {
  for (const type of Object.keys(STACKING_RULES)) {
    const extra = type === 'circumstance' ? { circumstance: 'higherGround' } : {};
    const v = S.validateSkillEffect(env('bonus', { value: 1, type, ...extra }));
    if (['penalty', 'restriction', 'dexterityLoss'].includes(type)) assert.match(v.errors.join(' | '), /a bonus cannot have type/, `${type} refused as a bonus`);
    else assert.equal(v.valid, true, `${type} accepted: ${v.errors}`);
  }
  const bad = (e, re) => { const r = S.validateSkillEffect(e); assert.equal(r.valid, false); assert.ok(r.errors.some(m => re.test(m)), `${re} in ${r.errors}`); };
  bad(env('bonus', { value: 1, type: 'restriction' }), /a bonus cannot have type 'restriction'/);
  bad(env('bonus', { value: 1, type: 'luck' }), /ModifierTypes type/);
  bad(env('bonus', { value: -2, type: 'competence' }), /a bonus value is positive/);
  bad(env('bonus', { value: 2, type: 'circumstance' }), /must name its circumstance/);
  bad(env('bonus', { value: 2, type: 'competence', circumstance: 'higherGround' }), /only used by circumstance bonuses/);
  bad(env('penalty', { value: -2, type: 'competence' }), /a penalty effect has type 'penalty'/);
  bad(env('penalty', { value: 2, type: 'penalty' }), /a penalty value is negative/);
});

t('all seven Knowledge fields are canonical skill keys (CANONICAL_SKILL_DEFS)', () => {
  for (const k of ['knowledgeBureaucracy', 'knowledgeGalacticLore', 'knowledgeLifeSciences', 'knowledgePhysicalSciences', 'knowledgeSocialSciences', 'knowledgeTactics', 'knowledgeTechnology']) {
    assert.equal(S.isCanonicalSkillKey(k), true, k);
  }
});

// ---- Typed ledger: one stacking pass through the existing authority ----------------------------------------------------
t('competence highest-only, untyped stacks, suppression is explained (spec S1 numbers)', () => {
  const r = L.resolveSkillLedger([
    L.createLedgerEntry({ sourceId: 'a', type: 'competence', value: 2 }),
    L.createLedgerEntry({ sourceId: 'b', type: 'competence', value: 3 }),
    L.createLedgerEntry({ sourceId: 'c', type: 'untyped', value: 1 })
  ]);
  assert.equal(r.total, 4);
  assert.deepEqual(r.entries.map(e => [e.sourceId, e.applied, e.suppressedBy]), [['a', false, 'b'], ['b', true, null], ['c', true, null]]);
});

// Circumstance stacking by circumstance identity (Core p.241, AUD-RQ-SKL-004) needs the B2 change to the stacking authority: it is spec
// S8. Here only what is source-correct AND true today: genuinely different circumstances from different sources stack.
t('different circumstances from different sources stack; a circumstance entry names its circumstance', () => {
  const r = L.resolveSkillLedger([
    L.createLedgerEntry({ sourceId: 'x', type: 'circumstance', value: 2, circumstance: 'higherGround' }),
    L.createLedgerEntry({ sourceId: 'y', type: 'circumstance', value: 2, circumstance: 'aimedLastRound' })
  ]);
  assert.equal(r.total, 4);
  assert.throws(() => L.createLedgerEntry({ sourceId: 'x', type: 'circumstance', value: 2 }), /names its circumstance/);
});

t('signed semantics at the ledger boundary (AUD-RQ-SKL-004)', () => {
  assert.throws(() => L.createLedgerEntry({ sourceId: 'a', type: 'competence', value: -2 }), /negative 'competence' value is ambiguous/);
  assert.throws(() => L.createLedgerEntry({ sourceId: 'a', type: 'penalty', value: 2 }), /a penalty is not positive/);
  assert.equal(L.createLedgerEntry({ sourceId: 'ability', type: 'untyped', value: -1 }).value, -1, 'a negative ability modifier stays a signed untyped contribution');
  const r = L.resolveSkillLedger([
    L.createLedgerEntry({ sourceId: 's', type: 'circumstance', value: 2, circumstance: 'higherGround' }),
    L.createLedgerEntry({ sourceId: 's', ruleId: 'example.rule-p', type: 'penalty', value: -3 })
  ]);
  assert.equal(r.total, -1, 'a circumstance bonus and an independent penalty both apply');
});

t('duplicate application of one mechanical effect is removed before stacking; conflicts fail closed', () => {
  const dup = () => L.createLedgerEntry({ sourceId: 'item-1', ruleId: 'example.rule-1', type: 'untyped', value: 2 });
  const r = L.resolveSkillLedger([dup(), dup(), L.createLedgerEntry({ sourceId: 'item-1', ruleId: 'example.rule-2', type: 'untyped', value: 1 })]);
  assert.equal(r.total, 3, 'the same rule from the same source applies once; a different rule from that source still applies');
  assert.deepEqual(r.entries.map((e) => e.suppressedBy), [null, 'duplicate', null]);
  assert.equal(L.resolveSkillLedger([
    L.createLedgerEntry({ sourceId: 'a', type: 'untyped', value: 2 }), L.createLedgerEntry({ sourceId: 'a', type: 'untyped', value: 2 })
  ]).total, 4, 'entries without a rule identity are never merged by guesswork');
  assert.throws(() => L.resolveSkillLedger([dup(), L.createLedgerEntry({ sourceId: 'item-1', ruleId: 'example.rule-1', type: 'untyped', value: 5 })]), /conflicting entries/);
});

t('ledger entries are validated and immutable; facts carry provenance', () => {
  assert.throws(() => L.createLedgerEntry({ sourceId: 'a', type: 'luck', value: 1 }), /not a ModifierTypes type/);
  assert.throws(() => L.createLedgerEntry({ sourceId: 'a', type: 'untyped', value: NaN }), /finite number/);
  assert.throws(() => L.createLedgerEntry({ sourceId: 'a', type: 'untyped', value: 1, facts: [{ fact: 'threatened', provenance: 'rumor' }] }), /provenance/);
  const e = L.createLedgerEntry({ sourceId: 'a', type: 'untyped', value: 1, facts: [{ fact: 'threatened', provenance: 'gm-declared' }] });
  assert.ok(Object.isFrozen(e) && Object.isFrozen(e.facts));
});

// ---- Request / decision / result: retired 2026-12-09 (owner architecture ruling) ----------------------------------------
// The staged skill-check-contract.js was never wired; the cutover's live authorities replaced it. Its assertions now live in:
//   finality and reroll lineage -> skill-engine-cutover-final-result; idempotent outcome consumption -> skill-engine-cutover-immediate-result;
//   considered-trained source and refusal reasons -> skill-engine-s2-considered-trained-gate (SkillEnforcementEngine);
//   canonical skill key and fact provenance -> the SkillEffect schema checks above.
t('ledger entries keep the declaration ruleId for provenance', () => {
  assert.equal(L.createLedgerEntry({ sourceId: 'item-1', ruleId: 'example-source.rule-1', type: 'competence', value: 2 }).ruleId, 'example-source.rule-1');
});

// ---- Stage B1 boundary: contract modules are not yet wired into runtime -----------------------------------------------
// Skill Engine hard cutover: the contract is live. Its runtime consumers are exactly the declared skill authorities (the derived skill
// total, the skill check, and the feat resolver's candidate view); any new importer is an explicit cutover decision, added here.
t('the contract modules have exactly the declared live consumers', () => {
  const out = execFileSync('git', ['grep', '-l', 'engine/skills/contract/', '--', 'scripts', 'system.json'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const outside = out.filter(p => !p.startsWith('scripts/engine/skills/contract/')).sort();
  assert.deepEqual(outside, ['scripts/actors/derived/derived-calculator.js', 'scripts/engine/skills/skill-feat-resolver.js', 'scripts/rolls/skills.js']);
});

console.log(`skill-engine B1 contract OK (${n})`);
