// F15 (vehicle/starship feats): Gunnery Specialist attack reroll through the REAL MetaResourceFeatResolver and the Galaxy of Intrigue
// Skill Challenge feats through the REAL SkillChallengeEngine/FeatHooks. Printed rules: data/canonical/feats.json canonicalRulesShape.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');

// ---- Gunnery Specialist: declaration (canonical SSOT) carries no Force Point cost ----
const canon = JSON.parse(fs.readFileSync(new URL('../data/canonical/feats.json', import.meta.url), 'utf8'));
const gsId = canon.identities.find((i) => i.displayName === 'Gunnery Specialist');
const decl = gsId.production.legacySystemCapture.abilityMeta.attackRerolls[0];
assert.equal(decl.cost, 'none', 'canonical declaration states there is no Force Point cost');
assert.equal(decl.oncePer, 'encounter'); assert.equal(decl.outcome, 'keepSecond'); assert.equal(decl.requiresVehicleWeapon, true);

const mkActor = (feats, { fp = 0, used = [] } = {}) => {
  const items = feats.map((f, i) => ({ id: `f${i}`, type: 'feat', name: f.name, system: f.system }));
  items.get = (id) => items.find((x) => x.id === id);
  return { id: 'g1', type: 'character', items, system: { forcePoints: { value: fp, max: fp }, derived: {} }, flags: {}, getFlag: () => undefined };
};
const roll = { total: 12, formula: '1d20+5', dice: [{ results: [{ result: 7 }] }] };
const gunnery = (over = {}) => { const f = P.packFeat('Gunnery Specialist'); const r = f.system.abilityMeta.attackRerolls[0]; Object.assign(r, over); return f; };
const vehicleWeapon = { id: 'vw', name: 'Laser Cannon', type: 'weapon', system: { vehicleMount: { sourceRowId: 'x' }, weaponCategory: 'ranged' } };
const handWeapon = { id: 'bw', name: 'Blaster Pistol', type: 'weapon', system: { weaponCategory: 'ranged', proficiency: 'pistols' } };

for (const [label, feat] of [['pack record as shipped', gunnery()], ['declaration with explicit cost none', gunnery({ cost: 'none' })]]) {
  const a = mkActor([feat], { fp: 0 });
  const opts = M.buildAttackRerollChatOptions(a, vehicleWeapon, roll, { isHit: false });
  assert.equal(opts.length, 1, `${label}: reroll offered for a vehicle weapon`);
  assert.equal(opts[0].cost, 'none', `${label}: no Force Point cost is invented`);
  assert.equal(opts[0].canUse, true, `${label}: usable with zero Force Points`);
  assert.equal(opts[0].disabledReason, null);
  assert.equal(opts[0].outcome, 'keepSecond', `${label}: second result is kept even if worse`);
  assert.equal(opts[0].oncePer, 'encounter');
  // offered after the hit/miss is known and not restricted to a miss (printed: after learning the result, before damage)
  assert.equal(M.buildAttackRerollChatOptions(a, vehicleWeapon, roll, { isHit: true }).length, 1, `${label}: also offered on a hit`);
  assert.equal(M.buildAttackRerollChatOptions(a, handWeapon, roll, { isHit: false }).length, 0, `${label}: not for a non-vehicle weapon`);
}
// Instinctive Attack keeps its printed Force Point cost (no regression from the default change).
{
  const a = mkActor([P.packFeat('Instinctive Attack')], { fp: 0 });
  const o = M.buildAttackRerollChatOptions(a, handWeapon, roll, { isHit: false });
  assert.equal(o.length, 1); assert.equal(o[0].cost, 'forcePoint'); assert.equal(o[0].canUse, false, 'Instinctive Attack still needs a Force Point');
}
// A vehicle-owned weapon item counts as a Vehicle Weapon.
{
  const a = mkActor([gunnery()]);
  const o = M.buildAttackRerollChatOptions(a, { id: 'p', name: 'Turret', system: {}, parent: { type: 'vehicle' } }, roll, { isHit: false });
  assert.equal(o.length, 1);
}

// Once per encounter: the claim spends the use (printed: once per encounter) and the reroll is then no longer offered; a new encounter restores it.
{
  const flags = {};
  const a = mkActor([gunnery()]);
  a.getFlag = (scope, key) => flags[`${scope}.${key}`]; a.setFlag = async (scope, key, v) => { flags[`${scope}.${key}`] = JSON.parse(JSON.stringify(v)); return a; };
  globalThis.game = { ...(globalThis.game ?? {}), combat: { started: true, id: 'combat-1' } };
  const opt = M.buildAttackRerollChatOptions(a, vehicleWeapon, roll, { isHit: false })[0];
  const first = await M.claimAttackReroll(a, vehicleWeapon, { ruleId: opt.ruleId, sourceId: opt.sourceId, oncePer: opt.oncePer, naturalD20: 7 });
  assert.equal(first.ok, true, 'first use in the encounter is allowed');
  const second = await M.claimAttackReroll(a, vehicleWeapon, { ruleId: opt.ruleId, sourceId: opt.sourceId, oncePer: opt.oncePer, naturalD20: 7 });
  assert.equal(second.ok, false); assert.equal(second.reason, 'used-this-encounter', 'second use in the same encounter is refused');
  assert.equal(M.buildAttackRerollChatOptions(a, vehicleWeapon, roll, { isHit: false }).length, 0, 'no longer offered after use');
  globalThis.game.combat = { started: true, id: 'combat-2' };
  assert.equal(M.buildAttackRerollChatOptions(a, vehicleWeapon, roll, { isHit: false }).length, 1, 'available again in the next encounter');
}

// ---- Skill Challenge feats (Galaxy of Intrigue p29) through SkillChallengeEngine + SkillChallengeFeatHooks ----
const { SkillChallengeState } = await import('/systems/foundryvtt-swse/scripts/engine/skill-challenges/SkillChallengeState.js');
const { SkillChallengeFeatHooks: H } = await import('/systems/foundryvtt-swse/scripts/engine/skill-challenges/SkillChallengeFeatHooks.js');
const { SkillChallengeEngine: E } = await import('/systems/foundryvtt-swse/scripts/engine/skill-challenges/SkillChallengeEngine.js');
const feat = (n) => P.packFeat(n);
const hero = (id, names) => { const items = names.map((n, i) => ({ id: `${id}${i}`, type: 'feat', name: n, system: feat(n).system })); return { id, name: id, items }; };
const actors = new Map([['h1', hero('h1', ['Skill Challenge: Catastrophic Avoidance', 'Skill Challenge: Last Resort', 'Skill Challenge: Recovery'])], ['h2', hero('h2', [])]]);
globalThis.game = { ...(globalThis.game ?? {}), actors: { get: (id) => actors.get(id) } };
const h1 = actors.get('h1');
assert.deepEqual(H.getActorSkillChallengeFeats(h1).map((f) => f.key).sort(), ['catastrophicAvoidance', 'lastResort', 'recovery'], 'all three feats are recognized from the shipped records');
assert.equal(H.getActorSkillChallengeFeats(actors.get('h2')).length, 0);

const base = SkillChallengeState.normalize({ failureLimit: 3, failures: 0, successes: 0, participants: [{ actorId: 'h1' }, { actorId: 'h2' }], effects: [{ type: 'catastrophicFailure', enabled: true, parameters: { threshold: 10, extraFailures: 1 } }] });
const catastrophic = { failuresDelta: 2, messages: ['Catastrophic Failure: failed by 12 or more'] };
const opt = H.getReactionOptions(base, { actorId: 'h1' }, catastrophic);
assert.ok(opt.some((o) => o.action === 'feat-catastrophic-avoidance'), 'offered on a catastrophic failure');
assert.equal(H.getReactionOptions(base, { actorId: 'h2' }, catastrophic).some((o) => o.action === 'feat-catastrophic-avoidance'), false, 'not offered to a hero without the feat');
assert.equal(H.applyCatastrophicAvoidance(catastrophic, { actorName: 'h1' }).failuresDelta, 1, 'catastrophe accrues one failure instead of two');
assert.equal(H.applyCatastrophicAvoidance({ failuresDelta: 0, messages: [] }).failuresDelta, 0, 'never invents a failure');

// Once per challenge: after use it is no longer offered.
const used = H.markFeatUsed(base, { ruleType: H.FEATS.catastrophicAvoidance.ruleType, actorId: 'h1', actorName: 'h1', featName: H.FEATS.catastrophicAvoidance.name });
assert.equal(H.getReactionOptions(used, { actorId: 'h1' }, catastrophic).some((o) => o.action === 'feat-catastrophic-avoidance'), false, 'once per challenge');

// Last Resort: only when a failure would reach the limit (third failure); any holder (the failing hero or an ally) may be offered it.
const brink = SkillChallengeState.normalize({ ...base, failures: 2 });
assert.ok(H.getReactionOptions(brink, { actorId: 'h2' }, { failuresDelta: 1, messages: [] }).some((o) => o.action === 'feat-last-resort' && o.actorId === 'h1'), 'ally with Last Resort is offered the reroll at the third failure');
assert.equal(H.getReactionOptions(base, { actorId: 'h2' }, { failuresDelta: 1, messages: [] }).some((o) => o.action === 'feat-last-resort'), false, 'not offered before the third failure');
const lr = E.applyLastResort(brink, { actorId: 'h1', actorName: 'h1', rollContext: { skillSlug: 'pilot', total: 10, dc: 20 } });
assert.equal(lr.failures, 2, 'Last Resort does not apply the triggering failure; the reroll decides it');
assert.equal(H.getReactionOptions(lr, { actorId: 'h2' }, { failuresDelta: 1, messages: [] }).some((o) => o.action === 'feat-last-resort'), false, 'once per challenge');

// Recovery: records use and removes one failure only when there is one.
const rec = E.applyRecoveryFeat(SkillChallengeState.normalize({ ...base, failures: 2 }), { actorId: 'h1', actorName: 'h1' });
assert.equal(rec.failures, 1, 'Recovery removes one failure');
assert.equal(H.getTrackerOptions(rec).some((o) => o.action === 'feat-recovery' && o.actorId === 'h1'), false, 'Recovery is once per challenge');
assert.equal(H.getTrackerOptions(SkillChallengeState.normalize({ ...base, failures: 1 })).find((o) => o.action === 'feat-recovery')?.eligible, true);
console.log('F15 vehicle gunnery + skill challenge feat tests passed.');
