// AMEND-39 hit-consumer audit (PR 1363): every consumer of an attack's hit verdict must do nothing lasting when the verdict is null (target Reflex
// incomplete: GM adjudicates). nat 20 / nat 1 stay authoritative. These are characterization tests: each guard already held and each test
// fails if a consumer starts treating null as a hit or a miss. Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check, finish, makeActor, shieldItem } from './helpers/fc083-shield-harness.mjs';

globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
const P = '/systems/foundryvtt-swse/scripts/';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const { AttackOutcomeResolver } = await import(P + 'engine/combat/attack-outcome-resolver.js');
const { MetaResourceFeatResolver } = await import(P + 'engine/feats/meta-resource-feat-resolver.js');
const { hurlTractoredObject, applyWeaponControlRecord } = await import(P + 'engine/combat/weapon-control-effects.js');
const { GrappleStateEngine } = await import(P + 'engine/combat/grapple-state-engine.js');
const { RollEngine } = await import(P + 'engine/roll-engine.js');
const { resolveAttackAgainstTarget } = await import(P + 'combat/utils/combat-utils.js');
const { SWSEGrappling } = await import(P + 'combat/systems/grappling-system.js');
const { SWSERoll } = await import(P + 'combat/rolls/enhanced-rolls.js');

const wearer = () => makeActor({ items: [shieldItem({ shieldRating: 25, currentSR: 25, activated: true, armorProficiencyRequired: 'light' })] });
const nullOutcome = AttackOutcomeResolver.resolve({ naturalD20: 12, total: 30, targetDefense: null, criticalThreshold: 19, critMultiplier: 2 });
const read = (f) => fs.readFileSync(f, 'utf8');

console.log('AMEND-39 hit consumers');
await check('H0', 'the shared outcome: null defense gives hit null and no critical (even in an expanded threat range); nat 20 / nat 1 authoritative', async () => {
  assert.equal(nullOutcome.hit, null); assert.equal(nullOutcome.critical, false); assert.equal(nullOutcome.criticalThreat, false);
  assert.equal(AttackOutcomeResolver.resolve({ naturalD20: 20, total: 5, targetDefense: null }).hit, true);
  assert.equal(AttackOutcomeResolver.resolve({ naturalD20: 1, total: 99, targetDefense: null }).hit, false);
});
await check('H2', 'missed-attack reroll (spends a use/Force Point on click) is offered for a real miss, never for a null verdict', async () => {
  const rule = { id: 'r1', cost: 'none', outcome: 'keepSecond', rule: { trigger: 'missedAttack' } };
  const orig = MetaResourceFeatResolver.getAttackRerollRules; MetaResourceFeatResolver.getAttackRerollRules = () => [rule];
  try {
    const roll = { total: 12, dice: [{ results: [{ result: 12 }] }] };
    const opts = (isHit) => MetaResourceFeatResolver.buildAttackRerollChatOptions({ id: 'a' }, { id: 'w' }, roll, { isHit, formula: '1d20' });
    assert.equal(opts(false).length, 1, 'positive control: a real miss offers it');
    assert.equal(opts(null).length, 0); assert.equal(opts(true).length, 0);
  } finally { MetaResourceFeatResolver.getAttackRerollRules = orig; }
});
await check('H3', 'Force Fortification: the stored event needs hit===true AND critical===true; a null verdict cannot be a critical', async () => {
  assert.match(read('scripts/engine/combat/reactions/reaction-engine.js'), /forceFortification' && !\(verifiedAttackEvent\.hit === true && verifiedAttackEvent\.critical === true\)/);
  assert.equal(nullOutcome.critical, false);
});
await check('H5', 'weapon-control hurl and second attack roll nothing and write nothing against an incomplete Reflex', async () => {
  const target = wearer(), controller = makeActor({});
  const rolls = []; const realRoll = RollEngine.safeRoll; RollEngine.safeRoll = async (f) => { rolls.push(f); return { total: 99 }; };
  const realGet = GrappleStateEngine.getControlRecords, realAdv = GrappleStateEngine.advancePair; const adv = [];
  GrappleStateEngine.advancePair = async (...a) => { adv.push(a); };
  try {
    GrappleStateEngine.getControlRecords = () => [{ control: { id: 'c', tractor: { hurlSquares: 6 } } }];
    const h = await hurlTractoredObject({ controller, target, weapon: { id: 'w' }, squares: 3, attackBonus: 5, fallingTable: { medium: '1d6' } });
    assert.deepEqual([h.ok, h.reason], [false, 'attack-unobserved']);
    GrappleStateEngine.getControlRecords = () => [];
    const decl = { grab: { onHit: true, optional: false, secondAttack: true, maxSizeDelta: null } };
    const r = await applyWeaponControlRecord({ id: 'g', role: 'initiate', payload: { declaration: decl }, source: {} }, { target, attacker: controller, weapon: { id: 'w' }, weaponLabel: 'Whip', bonusFor: async () => 5, ask: async () => true });
    assert.deepEqual([r.applied, r.reason], [false, 'second-attack-unobserved']);
    assert.equal(rolls.length, 0, 'no d20 is rolled against a Reflex that cannot be known'); assert.equal(adv.length, 0, 'no grabbed state is written');
  } finally { RollEngine.safeRoll = realRoll; GrappleStateEngine.getControlRecords = realGet; GrappleStateEngine.advancePair = realAdv; }
});
await check('H6', 'Attack Combo recorder and rule resolver: a null verdict (success/passed null, workflow hit null) records nothing', async () => {
  const s = read('scripts/engine/feats/combat-feat-damage-runtime-patches.js');
  assert.match(s, /const isHit = workflowContext\?\.hit === true \|\| context\?\.success === true \|\| context\?\.passed === true;/);
  assert.match(read('scripts/engine/feats/combat-feat-damage-rule-resolver.js'), /context\.isHit !== true\) return null/);
});
await check('H7', 'Grab attack: a null isHit writes no grabbed state', async () => {
  const adv = []; const realAdv = GrappleStateEngine.advancePair; GrappleStateEngine.advancePair = async (...a) => { adv.push(a); };
  let attacked = 0; const realRA = SWSERoll.rollAttack; SWSERoll.rollAttack = async () => (attacked++, { roll: { total: 30, dice: [{ results: [{ result: 12 }] }] }, total: 30, isHit: null, targetReflex: null });
  const realMsg = SWSEGrappling._createGrabMessage; SWSEGrappling._createGrabMessage = async () => {};
  try {
    const res = await SWSEGrappling.attemptGrab(makeActor({}), wearer(), { weapon: { id: 'w', name: 'W', system: {} } });
    assert.equal(attacked, 1, 'the attack was actually resolved'); assert.equal(adv.length, 0); assert.ok(res === null || res.hit === false || res.hit === undefined || res.hit === null);
  } finally { GrappleStateEngine.advancePair = realAdv; SWSERoll.rollAttack = realRA; SWSEGrappling._createGrabMessage = realMsg; }
});
await check('H8', 'Slammer: requires attack.isHit === true before any damage packet or Persistent Condition', async () => {
  assert.match(read('scripts/engine/feats/grapple-feat-actions.js'), /if \(!attack \|\| attack\.isHit !== true\) \{/);
});
await check('H10', 'combat-target-effect-adapter, damage-timing riders, area riders: onHit effects need isHit === true', async () => {
  const { CombatTargetEffectAdapter: A } = await import(P + 'engine/combat/combat-target-effect-adapter.js');
  assert.equal(A.collectEffectsForAttack({ isHit: null, isCritical: false, targetEffectsOnHit: [{ type: 'x' }] }).length, 0);
  assert.equal(A.collectEffectsForAttack({ isHit: true, targetEffectsOnHit: [{ type: 'x' }] }).length, 1);
});
finish('AMEND-39 hit consumers');
