// Skill Engine V2 Stage B1b — SkillInteraction contract, representative declarations, multi-check plans, idempotent dispatch keys.
// Owner Stage B1 review (2026-12-08). Pure unit tests; non-mutating; no actor documents.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { REPRESENTATIVE_DECLARATIONS } from './fixtures/skill-engine/representative-declarations.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };

const I = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-interaction-contract.js');
const S = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js');
const C = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-check-contract.js');
const L = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js');

let n = 0;
const t = (name, fn) => { fn(); n++; };
const bad = (def, re) => { const r = I.validateSkillInteraction(def); assert.equal(r.valid, false, `expected invalid: ${re}`); assert.ok(r.errors.some(m => re.test(m)), `${re} in ${r.errors}`); };
const base = {
  schema: 1,
  interactionId: 'perception.example-notice',
  source: { kind: 'skillApplication', identity: 'perception.example-notice' },
  roles: { operator: { documentType: 'actor', id: 'actor-1' } },
  checkPlan: { mode: 'single', checks: [{ stepId: 'notice', checkKind: 'skill', skill: 'perception' }] },
  resultRoute: { kind: 'check-only' }
};

// ---- Representative declarations: one per source type, all valid SkillEffect v1 ------------------------------------------
t('representative feat, talent, species and equipment declarations validate', () => {
  const types = REPRESENTATIVE_DECLARATIONS.map(d => d.source.documentType).sort();
  assert.deepEqual(types, ['equipment', 'feat', 'species', 'talent']);
  assert.deepEqual(S.validateSkillEffects(REPRESENTATIVE_DECLARATIONS), { valid: true, errors: [] });
});

t('fixture values match their repository records (data parity, not rules certification)', () => {
  const rec = (file, id) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).find(r => r._id === id);
  const feat = rec('packs/feats.db', '0053d97632b02e4a');
  // Phase 5C (#1191) moved the bonus into a TEAM_FEAT_SKILL_BONUS rule (+3 base, +1 per ally, max +7 total)
  const b = feat.system.abilityMeta.rules.find(r => r.id === REPRESENTATIVE_DECLARATIONS[0].source.ruleId);
  assert.deepEqual([b.skillKeys[0], b.bonusType, b.baseValue, b.perMatchingAllyWithinRange, b.maxValue - b.baseValue],
    ['perception', 'competence', 3, REPRESENTATIVE_DECLARATIONS[0].scaling.per, REPRESENTATIVE_DECLARATIONS[0].scaling.max]);
  assert.match(rec('packs/talents.db', '073115894cad8cf9').system.benefit, /reroll any Stealth check, but the result of the reroll must be accepted/);
  const trait = rec('packs/species.db', 'species-advozse').system.canonicalTraits.find(x => x.id === 'heightened-awareness');
  assert.deepEqual([trait.rules[0].id, trait.rules[0].outcome, trait.rules[0].triggeredBy.skillId], ['heightened-awareness-rule-0', 'mustAccept', 'perception']);
  const hook = rec('packs/equipment-security.db', 'detect-aural-amplifier').system.skillHooks.find(h => h.useKey === 'listen');
  assert.deepEqual([hook.skill, hook.bonus.type, hook.bonus.value, hook.bonus.requiresEquipped], ['perception', 'equipment', 5, true]);
});

t('no source type is identified by display name: every fixture identity is its record id', () => {
  for (const d of REPRESENTATIVE_DECLARATIONS) assert.ok(!/\s|[A-Z]/.test(d.source.identity), `${d.source.identity} is an id, not a name`);
});

// ---- Interaction validation -------------------------------------------------------------------------------------------------
t('a single-check interaction validates and is frozen', () => {
  assert.deepEqual(I.validateSkillInteraction(base), { valid: true, errors: [] });
  const inv = I.createSkillInteraction(base);
  assert.ok(Object.isFrozen(inv) && Object.isFrozen(inv.checkPlan.checks[0]));
  assert.match(inv.invocationId, /^skint-/);
});

t('check plans: none has no checks, single has one, staged has two or more with earlier dependencies', () => {
  assert.equal(I.validateSkillInteraction({ ...base, checkPlan: { mode: 'none', checks: [] } }).valid, true);
  bad({ ...base, checkPlan: { mode: 'none', checks: base.checkPlan.checks } }, /none plan has no checks/);
  bad({ ...base, checkPlan: { mode: 'single', checks: [] } }, /exactly one check/);
  bad({ ...base, checkPlan: { mode: 'staged', checks: base.checkPlan.checks } }, /two or more checks/);
  const staged = { mode: 'staged', checks: [{ stepId: 'first', checkKind: 'skill', skill: 'mechanics' }, { stepId: 'second', checkKind: 'skill', skill: 'mechanics', dependsOn: ['first'] }] };
  assert.equal(I.validateSkillInteraction({ ...base, checkPlan: staged }).valid, true);
  bad({ ...base, checkPlan: { mode: 'staged', checks: [{ stepId: 'a', checkKind: 'skill', skill: 'mechanics', dependsOn: ['b'] }, { stepId: 'b', checkKind: 'skill', skill: 'mechanics' }] } }, /must name an earlier step/);
  bad({ ...base, checkPlan: { mode: 'staged', checks: [{ stepId: 'a', checkKind: 'skill', skill: 'mechanics' }, { stepId: 'a', checkKind: 'skill', skill: 'mechanics' }] } }, /duplicated/);
});

t('opposed and device steps', () => {
  assert.equal(I.validateSkillInteraction({ ...base, checkPlan: { mode: 'single', checks: [{ stepId: 'sneak', checkKind: 'skill', skill: 'stealth', opposedBy: { skill: 'perception' } }] } }).valid, true);
  assert.equal(I.validateSkillInteraction({ ...base, roles: {}, checkPlan: { mode: 'single', checks: [{ stepId: 'spike', checkKind: 'device' }] } }).valid, true);
  bad({ ...base, checkPlan: { mode: 'single', checks: [{ stepId: 'x', checkKind: 'skill' }] } }, /canonical skill key for a skill check/);
  bad({ ...base, checkPlan: { mode: 'single', checks: [{ stepId: 'x', checkKind: 'skill', skill: 'stealth', opposedBy: { skill: 'Perception' } }] } }, /opposedBy/);
});

t('roles are separate bindings with a document type and id; unknown roles fail', () => {
  const roles = { operator: { documentType: 'actor', id: 'pc' }, assistants: [{ documentType: 'actor', id: 'ally' }], target: { documentType: 'vehicle', id: 'ship' }, assetOwner: { documentType: 'actor', id: 'owner' }, payer: { documentType: 'actor', id: 'payer' } };
  assert.equal(I.validateSkillInteraction({ ...base, roles }).valid, true);
  bad({ ...base, roles: { ...roles, boss: { documentType: 'actor', id: 'x' } } }, /roles\.boss is not a role/);
  bad({ ...base, roles: { operator: { documentType: 'scene', id: 'x' } } }, /roles\.operator/);
});

t('result routes: owner-effect and workflow need a registered owner capability; others carry none', () => {
  assert.equal(I.validateSkillInteraction({ ...base, resultRoute: { kind: 'owner-effect', ownerCapability: 'vehicle.example-capability' } }).valid, true);
  bad({ ...base, resultRoute: { kind: 'owner-effect' } }, /ownerCapability/);
  bad({ ...base, resultRoute: { kind: 'check-only', ownerCapability: 'x' } }, /not used by a check-only route/);
  bad({ ...base, resultRoute: { kind: 'teleport' } }, /resultRoute\.kind/);
});

t('GM-owned time: published elapsed time needs gmAdjudicated (DECISION-001); unknown fields fail', () => {
  assert.equal(I.validateSkillInteraction({ ...base, time: { actionCost: 'full-round', publishedElapsedTime: '1 hour', gmAdjudicated: true } }).valid, true);
  bad({ ...base, time: { publishedElapsedTime: '1 hour' } }, /DECISION-001/);
  bad({ ...base, applyUpdate: { 'system.hp.value': 0 } }, /unknown field 'applyUpdate'/);
});

// ---- Request per step and idempotent dispatch -------------------------------------------------------------------------------
const actor = { id: 'actor-1' };
const decision = C.createPermissionDecision({ allowed: true, trainedState: 'trained' });
const ledger = L.resolveSkillLedger([L.createLedgerEntry({ sourceId: 'ability', type: 'untyped', value: 4 })]);

t('requestForStep builds the step check with the interaction identity', () => {
  const inv = I.createSkillInteraction(base);
  const req = I.requestForStep(inv, 'notice', { actor, mode: 'roll', dc: 15, origin: 'sheet' });
  assert.deepEqual([req.checkKind, req.skill, req.interactionId, req.dc], ['skill', 'perception', 'perception.example-notice', 15]);
  assert.throws(() => I.requestForStep(inv, 'missing', { actor, origin: 'sheet' }), /no step 'missing'/);
});

t('outcome dispatch key: final results only, stable per invocation/step/check, refused for non-dispatching routes', () => {
  const def = { ...base, resultRoute: { kind: 'owner-effect', ownerCapability: 'vehicle.example-capability' } };
  const inv = I.createSkillInteraction(def);
  const req = I.requestForStep(inv, 'notice', { actor, origin: 'sheet' });
  const final = C.createSkillCheckResult({ request: req, decision, ledger, attempts: [{ natural: 12, dieTotal: 12 }] });
  const k1 = I.outcomeDispatchKey(inv, 'notice', final);
  assert.equal(k1, I.outcomeDispatchKey(inv, 'notice', final), 'same result, same key (replay cannot apply twice)');
  assert.notEqual(k1, I.outcomeDispatchKey(I.createSkillInteraction(def), 'notice', final), 'a new invocation has its own key');
  const pending = C.createSkillCheckResult({ request: req, decision, ledger, attempts: [{ dieTotal: 12 }], finality: 'pending' });
  assert.throws(() => I.outcomeDispatchKey(inv, 'notice', pending), /only a final result/);
  assert.throws(() => I.outcomeDispatchKey(I.createSkillInteraction(base), 'notice', final), /check-only route dispatches nothing/);
  const other = C.createSkillCheckResult({ request: C.createSkillCheckRequest({ actor, skill: 'perception', interactionId: 'perception.other', origin: 'sheet' }), decision, ledger, attempts: [{ dieTotal: 1 }] });
  assert.throws(() => I.outcomeDispatchKey(inv, 'notice', other), /different interaction/);
});

console.log(`skill-engine B1b interaction OK (${n})`);
