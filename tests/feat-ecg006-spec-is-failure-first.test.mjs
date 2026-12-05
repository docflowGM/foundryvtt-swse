// Phase 5C — ECG-006 failure-first evidence: the Extra Second Wind nonheroic spec must FAIL today, exactly at the nonheroic first-selection
// assertion. When the general workstream lands the change this guard fails on purpose: move the spec into the rolling suite, delete this
// guard, and update the nonheroic defect pin in tests/feat-m1c-resource-family.test.mjs and the registry scope.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-006-extra-second-wind-nonheroic.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-006 spec unexpectedly passes: the change has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /nonheroic, 0 Extra Second Wind => 0/, "spec fails at the nonheroic zero-selection baseline (first unmet expectation)");
console.log('ECG-006 spec is failure-first OK');
