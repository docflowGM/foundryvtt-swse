// Feat workstream 1 (Skill feats), team-feat family: secondary clauses already executed by existing authorities.
// Wary Sentries (Galaxy at War): "you can Take 10 on Perception checks, even when threatened or rushed."
// Executed through the REAL SkillEnforcementEngine (the single permission gate, take-x-rule.js). Threatened/rushed are declared facts
// (Hybrid Tabletop Adjudication Policy). The feat lifts only threatened and rushed, only on Perception.
import assert from 'node:assert/strict';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');

const actor = (...feats) => {
  const a = P.makeActor({ feats: feats.map((f) => P.packFeat(f)) });
  a.system.skills = { perception: { trained: true }, stealth: { trained: true } };
  return a;
};
const take10 = (a, skillKey, facts = {}) => SkillEnforcementEngine.evaluate({ actor: a, skillKey, actionType: 'take10', context: { facts } });
const declared = (value) => ({ value, provenance: 'player-declared' });

const plain = actor();
assert.equal(take10(plain, 'perception').allowed, true, 'baseline: Take 10 allowed when calm');
assert.equal(take10(plain, 'perception', { threatened: declared(true) }).allowed, false, 'baseline: no Take 10 while threatened');
assert.equal(take10(plain, 'perception', { rushed: declared(true) }).allowed, false, 'baseline: no Take 10 while rushed');

const ws = actor('Wary Sentries');
assert.equal(take10(ws, 'perception', { threatened: declared(true) }).allowed, true, 'Wary Sentries: Take 10 on Perception while threatened');
assert.equal(take10(ws, 'perception', { rushed: declared(true) }).allowed, true, 'Wary Sentries: Take 10 on Perception while rushed');
assert.equal(take10(ws, 'perception', { threatened: declared(true), rushed: declared(true) }).allowed, true, 'Wary Sentries: threatened and rushed together');
assert.equal(take10(ws, 'perception', { distracted: declared(true) }).allowed, false, 'Wary Sentries: distracted is not lifted (not printed)');
assert.equal(take10(ws, 'stealth', { threatened: declared(true) }).allowed, false, 'Wary Sentries: Perception only');

console.log('Skill team secondary clauses OK');

// Mounted Regiment (reaction Ride check as mount Reflex) and Unified Squadron (auto-succeed Avoid Collision) are resolved at the table.
// Manual standards 3 and 4: no production module reads their declarations, so nothing can claim or double-apply them.
{
  const fs = await import('node:fs'); const path = await import('node:path');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(js|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []);
  const files = walk(new URL('../scripts', import.meta.url).pathname);
  for (const type of ['MOUNT_DEFENSE_RIDE_CHECK_REACTION', 'AUTO_SUCCEED_SKILL_USE']) {
    assert.deepEqual(files.filter((f) => fs.readFileSync(f, 'utf8').includes(type)), [], `${type}: no runtime reads it (the clause stays table-resolved)`);
  }
  for (const [feat, type] of [['Mounted Regiment', 'MOUNT_DEFENSE_RIDE_CHECK_REACTION'], ['Unified Squadron', 'AUTO_SUCCEED_SKILL_USE']]) {
    const rule = P.packFeat(feat).system.abilityMeta.teamworkRules.find((r) => r.type === type);
    assert.equal(rule.manualResolution, true, `${feat}: the carrier says manual`);
  }
}
console.log('Skill team manual clauses OK');
