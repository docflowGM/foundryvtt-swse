// Ascension Specialists, Aquatic Specialists, Nimble Team, Unhindered Approach (Galaxy at War pp.28-30): the movement clause is certified
// MANUAL_RESOLUTION (owner decision 2026-12-11). Standards 3 and 4: no runtime reads the declarations (no false automation, no double
// application) and the shipped benefit text states the clause so the player/GM can resolve it (standard 2).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(js|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
for (const type of ['SKILL_MOVEMENT_RATE', 'TUMBLE_EXTRA_DISTANCE', 'SKILL_DISTANCE_BONUS']) {
  assert.deepEqual(SRC.filter(([, t]) => t.includes(type)).map(([f]) => f), [], `${type}: no runtime module reads the declaration`);
}
const expect = {
  'Ascension Specialists': /Climb at half speed as a Move Action or at normal speed as a Full-Round Action/,
  'Aquatic Specialists': /Swim at half speed as a Move Action or at normal speed as a Full-Round Action/,
  'Nimble Team': /Tumble 1 extra square/,
  'Unhindered Approach': /Add 1 square to your total Jump distance/,
};
for (const [name, re] of Object.entries(expect)) {
  const s = PACK.find((d) => d.name === name).system;
  assert.match(s.benefit, re, `${name}: benefit states the movement clause`);
  assert.match(s.benefit, /\+3 competence/, `${name}: benefit still states the team bonus`);
  const rule = s.abilityMeta.teamworkRules[0];
  assert.equal(rule.manualResolution, true, `${name}: movement declaration is flagged manual`);
  assert.ok(s.abilityMeta.rules.some((r) => r.type === 'TEAM_FEAT_SKILL_BONUS'), `${name}: the automated team bonus is untouched`);
}
console.log('team-movement-manual-resolution OK');
