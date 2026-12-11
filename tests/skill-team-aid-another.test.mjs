// Feat workstream 1 (Skill feats), team-feat family: the Aid Another riders (ECG-011, narrowed by the owner to a declared input).
// Printed rules: Core Rulebook (Aid Another): a successful aid check grants the aided ally "a +2 bonus on her check". Galaxy at War team
// feats (Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists): "when you use the Aid Another Action to assist an ally who has
// this Feat with a <skill> check, you provide a bonus of +4 instead of +2."
// Owner policy: the table declares that the check was aided by an ally (player-declared, GM may overrule); the Skill Engine applies the typed
// amount once. No cross-actor aid lifecycle. Several simultaneous aiders are NOT modeled: the printed rules do not say whether they stack
// (rules register AUD-RQ-SKL-004), so the input is a single declaration.
// Executed through the REAL SkillFeatResolver.getSkillCheckBonuses (the candidates rollSkill stacks once in the skill ledger).
import assert from 'node:assert/strict';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

const actor = (...feats) => P.makeActor({ feats: feats.map((f) => P.packFeat(f)) });
const bonus = (a, skill, ctx = {}) => S.getSkillCheckBonuses(a, skill, ctx);
const AID = { aidedByAlly: true };

// --- Base Aid Another (no feat): +2, untyped, only when the table declares the check was aided.
{
  const plain = actor();
  assert.equal(bonus(plain, 'mechanics').total, 0, 'no declaration: no aid bonus');
  const aided = bonus(plain, 'mechanics', AID);
  assert.equal(aided.total, 2, 'declared aid: +2');
  assert.equal(aided.bonuses.length, 1, 'exactly one aid entry');
  assert.equal(aided.bonuses[0].type, 'untyped', 'the printed bonus has no type');
  assert.equal(aided.bonuses[0].aidSource, 'player-declared', 'the aid is player-declared, never verified');
  assert.equal(bonus(plain, 'mechanics', { aidedByAlly: false }).total, 0, 'an explicit "not aided" adds nothing');
  assert.equal(bonus(plain, 'mechanics', { aidedByAlly: 'true' }).total, 2, 'a string declaration from a dialog is accepted');
}

// --- Aid Another team feats: +4 instead of +2 (not +2 on top of +2, not +6), only on the feat's own skill.
const AID_FEATS = [['Technical Experts', 'mechanics'], ['Slicer Team', 'useComputer'], ['Tireless Squad', 'endurance'], ['Wilderness Specialists', 'survival']];
for (const [name, skill] of AID_FEATS) {
  const a = actor(name);
  assert.equal(bonus(a, skill).total, 3, `${name}: base +3 team bonus without aid`);
  const aided = bonus(a, skill, AID);
  assert.equal(aided.bonuses.filter((b) => b.id === 'aid-another').length, 1, `${name}: one aid entry, not an aid +2 and a feat +4`);
  assert.equal(aided.bonuses.find((b) => b.id === 'aid-another').value, 4, `${name}: aid provides +4 instead of +2`);
  // Team competence bonus (3) is competence; aid (untyped) stacks with it through the shared ledger: 3 + 4.
  assert.equal(aided.total, 7, `${name}: +3 competence and +4 aid stack (different types)`);
  const other = skill === 'perception' ? 'deception' : 'perception';
  assert.equal(bonus(a, other, AID).bonuses.find((b) => b.id === 'aid-another').value, 2, `${name}: on another skill the aid is the ordinary +2`);
}
// A team feat for a different skill does not upgrade the aid.
assert.equal(bonus(actor('Technical Experts'), 'useComputer', AID).bonuses.find((b) => b.id === 'aid-another').value, 2, 'Technical Experts: Use Computer aid stays +2');
// Two feats for the same skill never add: the larger override applies once.
assert.equal(bonus(actor('Technical Experts', 'Slicer Team'), 'mechanics', AID).bonuses.filter((b) => b.id === 'aid-another').length, 1, 'one aid entry with several feats');

console.log('Skill team Aid Another OK');
