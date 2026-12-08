// Phase 5C — ECG-020 failure-first evidence: the grapple-outcome spec must FAIL today, exactly at its first unmet expectation.
// When the grapple authority executes the printed outcomes this guard fails on purpose: move the spec into the rolling suite, delete this
// guard, and update the convergence review (Trip, Throw).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-020-grapple-feat-outcomes.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-020 spec unexpectedly passes: the outcomes have landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Trip => defender no longer Grappled/, 'spec fails at the first unmet expectation');
console.log('ECG-020 spec is failure-first OK');
// Part E (owner ruling AUD-RQ-FEA-010, 2026-12-07): grapple damage must add one-half heroic level once. Same procedure when it lands.
{
  const e = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-020e-grapple-damage-half-level.spec.mjs'], { encoding: 'utf8' });
  assert.notEqual(e.status, 0, 'ECG-020 part E spec unexpectedly passes: half heroic level has landed in grapple damage; follow the steps in this file');
  assert.match(e.stderr, /AssertionError/, `part E spec fails by assertion, not by crash:\n${e.stderr.slice(0, 600)}`);
  assert.match(e.stderr, /crush: unarmed damage adds Strength \(2\) \+ one-half heroic level \(4\) exactly once/, 'part E spec fails at the first unmet expectation');
  console.log('ECG-020 part E spec is failure-first OK');
}
