// Phase 5C — ECG-008 failure-first evidence: the team-competence vs Skill Focus stacking spec must FAIL today, exactly at its first unmet
// expectation (fixtures pass). When the general workstream lands the contract this guard fails on purpose: move the spec into the rolling
// suite, delete this guard, and lift the ECG-008 clause from the team-feat registry scopes and convergence review.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['tests/contract-gap-specs/ecg-008-team-competence-vs-skill-focus.spec.mjs'], { encoding: 'utf8' });
assert.notEqual(r.status, 0, 'ECG-008 spec unexpectedly passes: the contract has landed; follow the steps in this file');
assert.match(r.stderr, /AssertionError/, `spec fails by assertion, not by crash:\n${r.stderr.slice(0, 600)}`);
assert.match(r.stderr, /Skill Focus \+5 and team \+3 \(no allies\) => only \+5 competence applies/, 'spec fails at the first unmet expectation');
assert.match(r.stderr, /26 !== 23/, 'today the two competence bonuses sum (+8)');
console.log('ECG-008 spec is failure-first OK');
