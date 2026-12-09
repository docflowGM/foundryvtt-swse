// Phase 5C — Team Feat lifecycle: existing actors keep their OLD embedded feat copies (no runtime path refreshes embedded feats from the
// compendium; the orphan team-feat normalization hook was never registered, so no world ever received a hook-stamped scaling rule).
// Shapes that can exist on an actor:
//   LEGACY  — shipped before adbd7bfa6: static skillCheckBonuses +3 competence, no TEAM_FEAT_SKILL_BONUS rule (canonical identity flags present)
//   ANCIENT — pre-canonical copy: same static +3, no canonical identity flags
//   CURRENT — TEAM_FEAT_SKILL_BONUS rule only
// Requirements (owner, 2026-12-05): never lose the benefit; never apply the static +3 together with the scaling bonus; count a non-repeatable
// feat once. Executed through the real SkillFeatResolver.getSkillCheckBonuses.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('./helpers/feat-v2-probes.mjs');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
const { SkillFeatResolver: S } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-feat-resolver.js');

// Frozen legacy shape (packs/feats.db @ b32919e31, abilityMeta subset): tests/fixtures/team-feat-legacy-records.json.
const legacyPack = JSON.parse(fs.readFileSync(new URL('./fixtures/team-feat-legacy-records.json', import.meta.url), 'utf8')).records;
const legacy = (name) => JSON.parse(JSON.stringify(legacyPack.find((d) => d.name === name)));
const ancient = (name) => { const d = legacy(name); d.flags = {}; return d; };
const current = (name) => P.packFeat(name);
const actor = (...docs) => P.makeActor({ feats: docs });
const total = (a, skill, allies) => S.getSkillCheckBonuses(a, skill, allies === undefined ? {} : { teamFeatAllyCount: allies });
const entries = (a, skill, allies) => total(a, skill, allies).bonuses.length;

const TEAM = [['Wary Sentries', 'perception'], ['Slicer Team', 'useComputer'], ['Nimble Team', 'acrobatics'], ['Medical Team', 'treatInjury']];
for (const [name, skill] of TEAM) {
  // Fixture: the legacy shape really is static-only.
  assert.equal((legacy(name).system.abilityMeta.rules ?? []).some((r) => r.type === 'TEAM_FEAT_SKILL_BONUS'), false, `${name}: legacy copy has no scaling rule`);
  assert.equal(legacy(name).system.abilityMeta.skillCheckBonuses.length, 1, `${name}: legacy copy has the static +3`);

  // LEGACY alone: keeps +3 (no loss); scaling absent until the embedded copy is refreshed (migration requirement, recorded).
  for (const mk of [legacy, ancient]) {
    const a = actor(mk(name));
    assert.equal(total(a, skill).total, 3, `${name} (${mk.name}): keeps +3`);
    assert.equal(total(a, skill, 4).total, 3, `${name} (${mk.name}): no scaling without the refreshed record`);
  }
  // CURRENT alone.
  assert.deepEqual([0, 2, 4, 9].map((n) => total(actor(current(name)), skill, n).total), [3, 5, 7, 7], `${name}: current scaling`);
  // LEGACY + CURRENT copies of the same feat (old embedded copy + newly dragged compendium copy): no double +3.
  for (const mk of [legacy, ancient]) {
    for (const order of [[mk(name), current(name)], [current(name), mk(name)]]) {
      const a = actor(...order);
      assert.deepEqual([0, 2, 4].map((n) => total(a, skill, n).total), [3, 5, 7], `${name} (${mk.name} + current): scaling once, static +3 suppressed`);
      assert.equal(entries(a, skill, 2), 1, `${name} (${mk.name} + current): one bonus entry`);
    }
  }
  // Two CURRENT copies: counted once.
  assert.deepEqual([0, 4].map((n) => total(actor(current(name), current(name)), skill, n).total), [3, 7], `${name}: duplicate current copies count once`);
}
// Different team feats never suppress each other, and a non-team static competence bonus on a different feat is untouched.
{
  const a = actor(current('Wary Sentries'), legacy('Slicer Team'));
  assert.equal(total(a, 'perception', 1).total, 4);
  assert.equal(total(a, 'useComputer', 4).total, 3, 'the other feat keeps its own legacy +3');
}
{
  const vs = actor(current('Wary Sentries'), current('Veteran Spacer'));
  assert.equal(total(vs, 'useComputer', 0).total + S.getSkillCheckBonuses(vs, 'useComputer', { skillUse: { application: 'Astrogate (plot hyperspace route)' } }).total, 5, 'unrelated skill bonuses unaffected');
}
console.log('team feat legacy lifecycle OK');
