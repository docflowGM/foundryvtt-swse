// Skill Engine — published Take 10 / Take 20 prohibitions enforced at the canonical permission gate (owner direction 2026-12-09: "where
// published rules prohibit Take 10 or impose other restrictions, enforce those restrictions in the canonical permission authority when
// the action is executable; a descriptive warning alone does not constitute mechanical enforcement").
// Evidence: master skill audit sections 1F / 1K (visually verified printed text): Acrobatics never Take 10 or Take 20 (Core p.63);
// Increase Vehicle Speed no Take 10 (Core p.72); accelerated climbing no Take 20 (Core p.64).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const { SkillEnforcementEngine } = await import('/systems/foundryvtt-swse/scripts/engine/skills/skill-enforcement-engine.js');
const { SKILL_TAKE_X_PROHIBITIONS } = await import('/systems/foundryvtt-swse/scripts/engine/skills/rules/take-x-rule.js');

let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };
const trainedActor = (skillKey) => ({ id: 'a', items: [], system: { skills: { [skillKey]: { trained: true } }, derived: { skills: { [skillKey]: { trained: true } } } } });
const gate = (skillKey, actionType, skillUse = null, actor = trainedActor(skillKey)) => SkillEnforcementEngine.evaluate({
  actor, skillKey, actionType, telemetry: true, context: { isTrained: true, skillUse, facts: {} }
});

// 1. Acrobatics: never Take 10 or Take 20, even trained and unthreatened; an ordinary check is still allowed.
{
  assert.equal(gate('acrobatics', 'check').allowed, true, 'precondition: a trained Acrobatics check is allowed');
  for (const mode of ['take10', 'take20']) {
    const r = gate('acrobatics', mode);
    assert.equal(r.allowed, false, `Acrobatics ${mode} refused (Core p.63)`);
    assert.match(r.diagnostics.blockedBy, /ProhibitedForSkill$/);
    assert.match(r.reason, /Core p\.63/);
  }
  assert.deepEqual(Object.keys(SKILL_TAKE_X_PROHIBITIONS), ['acrobatics'], 'no unsourced skill-wide prohibition');
  ok('Acrobatics never takes 10 or 20 at the gate');
}

// 2. Record-level prohibitions: the Skill Use record is the declaration; other skills and other records are unaffected.
{
  const speed = { system: { application: 'Increase vehicle speed (trained, swift)', take10: false } };
  assert.equal(gate('pilot', 'take10', speed).allowed, false, 'Increase Vehicle Speed: no Take 10 (Core p.72)');
  assert.match(gate('pilot', 'take10', speed).reason, /Increase vehicle speed/);
  assert.equal(gate('pilot', 'take10', { system: { application: 'Dogfight' } }).allowed, true, 'another Pilot use may Take 10');
  assert.equal(gate('pilot', 'take10').allowed, true, 'a plain Pilot check may Take 10');
  const climb = { application: 'Climb at full speed (accelerated)', take20: false };
  assert.equal(gate('climb', 'take20', climb).allowed, false, 'accelerated climbing: no Take 20 (Core p.64)');
  assert.equal(gate('climb', 'take10', climb).allowed, true, 'accelerated climbing still allows Take 10 under normal conditions (Core p.64)');
  ok('record-level take10/take20 prohibitions refuse only their own mode and record');
}

// 3. The shipped pack carries exactly the two published record prohibitions, sourced from data/extraskilluses.json.
{
  const pack = fs.readFileSync(new URL('../packs/extraskilluses.db', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const flagged = pack.filter((d) => d.system.take10 === false || d.system.take20 === false)
    .map((d) => `${d.system.application}:${d.system.take10 === false ? 'take10' : 'take20'}`).sort();
  assert.deepEqual(flagged, ['Climb at full speed (accelerated):take20', 'Increase vehicle speed (trained, swift):take10']);
  const source = JSON.parse(fs.readFileSync(new URL('../data/extraskilluses.json', import.meta.url), 'utf8'));
  assert.equal(source.filter((e) => e.take10 === false || e.take20 === false).length, 2, 'the pack flags come from the source data');
  ok('pack prohibitions match the source data');
}

console.log(`skill-engine take-x published prohibitions: ${checks} checks passed`);
