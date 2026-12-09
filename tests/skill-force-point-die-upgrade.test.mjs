// Feat workstream 1: Sharp Senses / Master Tracker / Nature Specialist / Imperceptible Liar (two-step Force Point die on one skill).
// Resolver -> RollCore -> spend coordinator -> ForcePointsService.upgradeDieSize, with the real pack records.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');
const { ForcePointsService } = await import('/systems/foundryvtt-swse/scripts/engine/force/force-points-service.js');
const feats = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const actorWith = (names) => ({ id: 'a', items: names.map((n) => ({ id: n, type: 'feat', ...structuredClone(feats.find((d) => d.name === n)) })), system: { skills: {} } });
const cases = [['Sharp Senses', 'perception', 'survival'], ['Master Tracker', 'survival', 'perception'], ['Nature Specialist', 'knowledgeLifeSciences', 'perception'], ['Imperceptible Liar', 'deception', 'perception']];
for (const [name, skill, other] of cases) {
  const up = S.getForcePointDieUpgrade(actorWith([name]), skill, {});
  assert.equal(up.steps, 2, `${name}: +2 steps on ${skill}`);
  assert.equal(S.getForcePointDieUpgrade(actorWith([name]), other, {}), null, `${name}: nothing on ${other}`);
  assert.equal(S.getForcePointDieUpgrade(actorWith([]), skill, {}), null, `${name}: nothing without the feat`);
}
// Two such feats on different skills never combine on one check.
assert.equal(S.getForcePointDieUpgrade(actorWith(['Sharp Senses', 'Master Tracker']), 'perception', {}).steps, 2);
// The printed die progression: d6 -> d10, d8 -> d12 (Strong in the Force's d8 base also reaches d12).
assert.equal(ForcePointsService.upgradeDieSize('d6', 2), 'd10');
assert.equal(ForcePointsService.upgradeDieSize('d8', 2), 'd12');
assert.equal(ForcePointsService.upgradeDieSize('d12', 2), 'd12', 'capped at d12');
const read = (f) => fs.readFileSync(f, 'utf8');
assert.match(read('scripts/rolls/skills.js'), /forcePointDieUpgradeSteps: forcePointDieUpgrade\?\.steps/);
assert.match(read('scripts/engine/roll/roll-core.js'), /dieUpgradeSteps: rollOptions\.forcePointDieUpgradeSteps/);
assert.match(read('scripts/engine/force/force-point-spend-coordinator.js'), /upgradeDieSize\(dieSize, dieUpgradeSteps\)/);
console.log('skill-force-point-die-upgrade: ok');
