// F05 skill-use feats certified as intentionally manual (owner rules-coverage policy, CLAUDE.md 2026-12-07), standards 3 and 4:
//   - Risk Taker (Galaxy at War p.25) and Read the Winds (Rebellion Era Campaign Guide p.34) carry declarations that no runtime code reads;
//   - the Skill Engine therefore never changes a Climb/Jump result or a Perception number because of them (no false automation, no double application);
//   - the shipped text states the printed rule (the old Read the Winds summary said "Detect hidden enemies").
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const PACK = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const feat = (n) => PACK.find((d) => d.name === n);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(js|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
for (const type of ['RISK_TAKER_CLIMB_JUMP', 'IGNORE_COVER_AND_CONCEALMENT']) {
  assert.deepEqual(SRC.filter(([, t]) => t.includes(type)).map(([f]) => f), [], `${type}: no runtime module reads the declaration`);
}
// The environment rule is informational only: it pushes warnings and never touches the numeric result.
const env = fs.readFileSync('scripts/engine/skills/rules/environment-rule.js', 'utf8');
assert.ok(!/result\.(total|modifier|bonus|penalty|breakdown)/.test(env), 'environmentRule changes no skill number');
// The Skill Engine owns no Climb fall threshold or jump-distance rule.
assert.ok(!SRC.some(([f, t]) => f.startsWith('scripts/engine/skills') && /fall(s)? (only )?if|jumpDistance|failBy/i.test(t)), 'no Skill Engine climb-fall or jump-distance logic exists');

const rt = feat('Risk Taker').system;
assert.match(rt.description, /fail a.*Climb.*check by 10 or more/s, 'Risk Taker states the 10-or-more Climb threshold');
assert.match(rt.description, /Force Point/, 'Risk Taker states the Force Point jump extension');
const rw = feat('Read the Winds').system;
assert.match(rw.benefit, /ignore Concealment and Cover.*Perception checks.*within 10 squares/i, 'Read the Winds benefit states the printed rule');
assert.ok(!/detect hidden/i.test(`${rw.benefit} ${rw.shortSummary}`), 'the misleading "detect hidden enemies" wording is gone');

// Logic Upgrade: Skill Swap: the pack no longer says the skill counts as trained (printed rule: the swapped-in skill remains untrained).
const ls = feat('Logic Upgrade: Skill Swap').system;
assert.ok(!/treats? that skill as trained|counts as trained|treated as trained/i.test(`${ls.benefit} ${ls.shortSummary} ${ls.description} ${JSON.stringify(ls.abilityMeta)}`), 'Skill Swap text does not claim the skill is trained');
assert.match(ls.benefit, /remains untrained/, 'Skill Swap benefit states the swapped-in skill remains untrained');
console.log('f05-skill-use-manual-resolution OK');
