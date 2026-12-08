// Skill Engine Stage A — failure-first guard (docs/audits/skill-engine-v2-stage-a-architecture.md, section G).
// Each spec under tests/skill-engine-specs/ encodes one Skill Engine contract requirement and must FAIL today, by assertion, at its first
// unmet expectation. When a Stage B/C change satisfies a spec, this guard fails on purpose for that spec: move the spec into the rolling
// suite (rename to *.test.mjs under tests/), remove its entry here, and record the change in the Stage A document. Non-mutating.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const SPECS = [
  ['s1-typed-skill-bonus-stacking.spec.mjs', /competence \+2 and \+3 do not stack/],
  ['s2-considered-trained-gate.spec.mjs', /considered trained \(derived trained, isTrained passed\) is allowed/],
  ['s3-no-raw-skill-total-consumers.spec.mjs', /primary runtime readers of system\.skills\.<key>\.total/],
  ['s4-named-bonus-types-do-not-stack.spec.mjs', /equipment \+2 and \+5 do not stack/],
  ['s5-take-x-legality-at-gate.spec.mjs', /Take 10 is refused while threatened/],
  ['s6-no-blanket-use-the-force-take10-restriction.spec.mjs', /a Use the Force skill check may take 10/],
  // S7 is owned by the vehicle / general architecture workstream (AUD-RQ-SKL-002); kept here so it stays failure-first until that owner fixes it.
  ['s7-vehicle-reflex-excludes-pilot-skill.spec.mjs', /the Pilot skill modifier is not part of vehicle Reflex Defense/],
  // S8 is the B2 stacking change (ModifierTypes / ModifierUtils, protected): it waits for the integration baseline and architecture approval.
  ['s8-b2-stacking-authority.spec.mjs', /B2 stacking expectations unmet/],
];
for (const [file, expected] of SPECS) {
  const r = spawnSync(process.execPath, [`tests/skill-engine-specs/${file}`], { encoding: 'utf8' });
  assert.notEqual(r.status, 0, `${file} unexpectedly passes: its contract requirement is now met; follow the steps in this file`);
  assert.match(r.stderr, /AssertionError/, `${file} fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
  assert.match(r.stderr, expected, `${file} fails at its first unmet expectation:\n${r.stderr.slice(0, 600)}`);
}
console.log(`skill-engine Stage A specs are failure-first OK (${SPECS.length})`);
