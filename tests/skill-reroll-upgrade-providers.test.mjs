// Feat workstream 1 (Skill feats): the five "always keep the better result" feats (Rebellion Era CG pp.33-34: Flawless Pilot, Forest Stalker,
// Hunter's Instincts, Perfect Intuition, Perfect Swimmer) upgrade a reroll the actor already has, "even if multiple reroll abilities apply".
// They never grant a reroll. Executed through the real SkillFeatResolver with REAL pack records for the feats and for a talent provider
// (Acute Senses, Perception, must-accept). Offline calculation evidence only; live Foundry acceptance is separate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

const TALENTS = fs.readFileSync(new URL('../packs/talents.db', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const talent = (name) => JSON.parse(JSON.stringify(TALENTS.find((t) => t.name === name)));
const actor = (feats, talents = []) => {
  const a = P.makeActor({ feats: feats.map((f) => P.packFeat(f)) });
  talents.forEach((t, i) => { const d = talent(t); a.items.push({ id: `t${i}`, type: 'talent', name: d.name, system: d.system, flags: d.flags ?? {} }); });
  a.system.skills = {};
  return a;
};
const outcomes = (a, skill) => S.getSkillRerollOptions(a, skill, {}).map((o) => o.outcome);

// Talent provider (Acute Senses: Perception reroll, must accept) + Hunter's Instincts: keep better. Without the feat it stays must-accept.
assert.deepEqual(outcomes(actor([], ['Acute Senses']), 'perception'), ['keepSecond'], 'baseline: Acute Senses must accept the reroll');
assert.deepEqual(outcomes(actor(["Hunter's Instincts"], ['Acute Senses']), 'perception'), ['keepBetter'], "Hunter's Instincts upgrades a talent's Perception reroll");
const up = S.getSkillRerollOptions(actor(["Hunter's Instincts"], ['Acute Senses']), 'perception', {});
assert.equal(up.length, 1, 'one reroll, not two: the feat grants none of its own');
assert.equal(up[0].outcomeUpgradedBy, "Hunter's Instincts");

// Each feat is skill-specific and never grants a reroll by itself.
const cases = [['Flawless Pilot', 'pilot'], ['Forest Stalker', 'stealth'], ["Hunter's Instincts", 'perception'], ['Perfect Swimmer', 'swim']];
for (const [feat, skill] of cases) {
  assert.deepEqual(outcomes(actor([feat]), skill), [], `${feat}: grants no reroll by itself`);
  for (const [, other] of cases.filter(([f]) => f !== feat)) assert.deepEqual(outcomes(actor([feat]), other), [], `${feat}: no effect on ${other}`);
}
assert.deepEqual(outcomes(actor(['Forest Stalker'], ['Acute Senses']), 'perception'), ['keepSecond'], "Forest Stalker (Stealth) does not upgrade Perception");
assert.deepEqual(outcomes(actor(['Perfect Intuition']), 'initiative'), [], 'Perfect Intuition: no Initiative reroll granted by the feat itself');

// "even if multiple reroll abilities apply": Dreadful Countenance (Persuasion, must accept) is not a Perfect Swimmer skill; a second Perception provider both upgrade.
const two = actor(["Hunter's Instincts"], ['Acute Senses']);
assert.ok(S.getSkillRerollOptions(two, 'perception', {}).every((o) => o.outcome === 'keepBetter'), 'every Perception reroll the actor has is upgraded');
assert.deepEqual(S.getSkillRerollOptions(actor(["Hunter's Instincts", 'Dreadful Countenance']), 'persuasion', { skillUse: { label: 'Intimidate', application: 'Intimidate' } }).map((o) => o.outcome), ['keepSecond'], 'an upgrade for Perception leaves Persuasion rerolls untouched');
console.log('skill-reroll-upgrade-providers OK');
