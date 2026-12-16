// Wave 6A evidence guard. Two PROPOSED protected-amendment specifications must FAIL today, each at its first expected assertion:
//   A3  (armor proficiency contract type; governance files protected)      -> tests/contract-gap-specs/a3-armor-proficiency-contract.spec.mjs
//   ECG-003 (species ModifierType + typed stacking; ModifierTypes/DefenseCalculator protected) -> tests/contract-gap-specs/ecg-003-species-bonus-typing.spec.mjs
//   Part B / state reader (typed stacking in DefenseCalculator state reader, shown with morale) -> tests/contract-gap-specs/defense-state-reader-typed-stacking.spec.mjs
// When the owner-authorized amendment lands this guard fails on purpose: move the spec into the rolling suite and delete its guard line.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const cases = [
  ['tests/contract-gap-specs/a3-armor-proficiency-contract.spec.mjs', /proficiency\.armor contract exists/],
  ['tests/contract-gap-specs/ecg-003-species-bonus-typing.spec.mjs', /ModifierType\.SPECIES exists/],
  ['tests/contract-gap-specs/defense-state-reader-typed-stacking.spec.mjs', /two equal morale Will bonuses count once/]
];
for (const [spec, expected] of cases) {
  const r = spawnSync(process.execPath, [spec], { encoding: 'utf8' });
  assert.notEqual(r.status, 0, `${spec} unexpectedly passes: the approved amendment has landed; follow the steps in this file`);
  assert.match(r.stderr, /AssertionError/, `${spec} fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
  assert.match(r.stderr, expected, `${spec} fails at its first expected assertion`);
}
console.log('Wave 6A specs are failure-first OK');
