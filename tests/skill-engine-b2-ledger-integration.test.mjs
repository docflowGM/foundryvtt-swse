// Skill Engine B2 integration review (2026-12-08): the skill ledger's contract with the shared stacking authority.
// 1. scope-aware contribution identity; 2. circumstance identity travels into stacking and receipts; 3. restriction caps constrain a named
// component and never enter an additive total; 4. per-target isolation and real source records. Passes today: none of this depends on
// the B2 change. What does depend on it (penalty and circumstance stacking through the ledger) is in spec S8. Pure; non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { REPRESENTATIVE_DECLARATIONS } from './fixtures/skill-engine/representative-declarations.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const L = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-ledger.js');
const S = await import('/systems/foundryvtt-swse/scripts/engine/skills/contract/skill-effect-schema.js');

let n = 0;
const t = (name, fn) => { fn(); n++; };
const E = (x) => L.createLedgerEntry(x);

// ---- 1. contribution identity -------------------------------------------------------------------------------------------------
t('identity: one contribution applied twice counts once; differing application or instance are distinct contributions', () => {
  const base = { sourceId: 'species-x', ruleId: 'trait-rule-0', type: 'untyped', value: 2, target: 'skill.perception' };
  assert.equal(L.resolveSkillLedger([E(base), E(base)]).total, 2, 'same source, rule, target, application and instance: once');
  assert.equal(L.resolveSkillLedger([E({ ...base, application: 'listen' }), E({ ...base, application: 'spot' })]).total, 4, 'two applications of one rule');
  assert.equal(L.resolveSkillLedger([E({ ...base, instance: 'grant-1' }), E({ ...base, instance: 'grant-2' })]).total, 4, 'two legitimate instances');
  assert.equal(L.resolveSkillLedger([E(base), E({ ...base, ruleId: 'trait-rule-1' })]).total, 4, 'two rules of one source');
  assert.notEqual(L.contributionKey(E(base)), L.contributionKey(E({ ...base, target: 'skill.stealth' })), 'target is part of the key');
  assert.equal(L.contributionKey(E({ sourceId: 'a', type: 'untyped', value: 1 })), null, 'no rule identity, no key');
  assert.equal(L.contributionKey(E({ ...base, sourceName: 'Display A' })), L.contributionKey(E({ ...base, sourceName: 'Display B' })), 'display names are not identity');
});

t('identity: one species rule for two skills is two contributions, one per target ledger', () => {
  const rule = { sourceId: 'species-x', ruleId: 'trait-rule-0', type: 'untyped', value: 2 };
  const per = ['skill.perception', 'skill.survival'].map((target) => L.resolveSkillLedger([E({ ...rule, target })]).total);
  assert.deepEqual(per, [2, 2]);
  assert.throws(() => L.resolveSkillLedger([E({ ...rule, target: 'skill.perception' }), E({ ...rule, target: 'skill.survival' })]), /one ledger resolves one target/);
});

// ---- 2. circumstance identity across the ledger boundary --------------------------------------------------------------------
t('circumstance: identity reaches the stacking authority and the receipts', () => {
  const entries = [
    E({ sourceId: 's', ruleId: 'r.1', type: 'circumstance', value: 2, circumstance: 'higherGround' }),
    E({ sourceId: 's', ruleId: 'r.2', type: 'circumstance', value: 2, circumstance: 'aimedLastRound' })
  ];
  assert.deepEqual(L.toStackingModifiers(entries).map((m) => [m.circumstance, m.ruleId]), [['higherGround', 'r.1'], ['aimedLastRound', 'r.2']]);
  assert.deepEqual(L.resolveSkillLedger(entries).entries.map((e) => e.circumstance), ['higherGround', 'aimedLastRound']);
});

// ---- 3. restrictions constrain; they never add -------------------------------------------------------------------------------
t('restriction: the cap constrains the component it names; the cap value is never added', () => {
  const dex = E({ sourceId: 'ability', type: 'untyped', value: 4, component: 'ability.dex' });
  const r = L.resolveSkillLedger([dex, E({ sourceId: 'armor-1', type: 'restriction', value: 1, constrains: 'ability.dex' }), E({ sourceId: 'x', type: 'untyped', value: 2 })]);
  assert.equal(r.total, 3, 'Dex +4 capped at +1, plus an unrelated +2: 3 (not 4 + 1 + 2 = 7)');
  assert.deepEqual([r.entries[0].effectiveValue, r.entries[0].cappedBy], [1, 'armor-1']);
  assert.deepEqual([r.entries[1].role, r.entries[1].effectiveValue], ['constraint', 0]);
  assert.equal(r.constraints.length, 1);
});

t('restriction: the most restrictive cap binds, whatever the authority returns; a cap never raises a value', () => {
  const dex = E({ sourceId: 'ability', type: 'untyped', value: 4, component: 'ability.dex' });
  const caps = [E({ sourceId: 'armor-1', type: 'restriction', value: 3, constrains: 'ability.dex' }), E({ sourceId: 'shield-1', type: 'restriction', value: 1, constrains: 'ability.dex' })];
  const r = L.resolveSkillLedger([dex, ...caps]);
  assert.deepEqual([r.total, r.entries[0].cappedBy], [1, 'shield-1']);
  assert.equal(L.resolveSkillLedger([E({ sourceId: 'ability', type: 'untyped', value: -1, component: 'ability.dex' }), caps[1]]).total, -1, 'a negative Dex modifier is not raised to the cap');
  assert.equal(L.resolveSkillLedger([E({ sourceId: 'ability', type: 'untyped', value: 2, component: 'ability.dex' }), E({ sourceId: 'a', type: 'restriction', value: 5, constrains: 'ability.dex' })]).total, 2, 'a looser cap changes nothing');
  assert.equal(L.resolveSkillLedger([E({ sourceId: 'x', type: 'untyped', value: 2, component: 'ability.str' }), caps[1]]).total, 2, 'a cap only touches the component it names');
  assert.throws(() => E({ sourceId: 'armor-1', type: 'restriction', value: 1 }), /names the component it constrains/);
  assert.throws(() => E({ sourceId: 'x', type: 'dexterityLoss', value: 0 }), /meta-modifier/);
});

// ---- 4. real source records (feat + equipment declarations; talent/species rerolls are not ledger values) ---------------------
const additive = (d, extra = {}) => E({ sourceId: d.source.identity, ruleId: d.source.ruleId, type: d.type, value: d.value,
  target: `skill.${d.scope.skill}`, application: d.scope.skillUse ?? null, ...extra });
t('real records: Wary Sentries (feat, +3 competence) and Aural Amplifier (equipment, +5) on Perception to listen: different descriptors stack', () => {
  for (const d of REPRESENTATIVE_DECLARATIONS) assert.equal(S.validateSkillEffect(d).valid, true, d.source.identity);
  const [feat, talent, species, equipment] = REPRESENTATIVE_DECLARATIONS;
  assert.deepEqual([talent.kind, species.kind], ['reroll', 'reroll'], 'the talent and species fixtures are rerolls: outcome rules, not ledger values');
  const r = L.resolveSkillLedger([additive(feat, { application: 'listen' }), additive(equipment)]);
  assert.equal(r.total, 8);
  assert.equal(L.resolveSkillLedger([additive(equipment), additive(equipment)]).total, 5, 'the same amplifier collected twice applies once');
});

console.log(`skill-engine B2 ledger integration OK (${n})`);
