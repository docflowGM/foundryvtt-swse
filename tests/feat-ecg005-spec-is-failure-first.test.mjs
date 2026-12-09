// Phase 5C — ECG-005 failure-first evidence: the Weapon Focus same-choice non-stacking spec must FAIL today, exactly at the duplicate
// assertion. When the general workstream lands the consumer change this guard fails on purpose: move the spec into the rolling suite,
// delete this guard, update tests/feat-m1c-weapon-focus.test.mjs's forced-duplicate pin and the registry scope.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-005-weapon-focus-same-choice-non-stacking.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-005 spec unexpectedly passes: the consumer change has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /two same-choice records => \+1/, 'spec fails at the same-choice duplicate');
console.log('ECG-005 spec is failure-first OK');
