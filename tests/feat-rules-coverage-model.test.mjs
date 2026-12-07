// Phase 5C — owner rules-coverage certification model (2026-12-07). Guards that feat completion is DERIVED from effect-level findings and
// cannot be assigned: a COMPLETE_* feat has no unresolved or unassessed effect, every manual effect it relies on meets all five manual
// standards, and a review record cannot carry its own coverage status.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES_COVERAGE_STATUSES, manualStandardsMissing, SOURCE_VERIFIED_STATUSES } from '../tools/architecture-census/feat-mechanical-matrix.mjs';
const m = JSON.parse(fs.readFileSync('data/audits/architecture-census/implementation/feat-mechanical-matrix.json', 'utf8'));
const review = JSON.parse(fs.readFileSync('data/audits/phase-5c-ratchet/feat-convergence-review.json', 'utf8'));
for (const [id, f] of Object.entries(review.feats)) {
  assert.equal(f.rulesCoverage, undefined, `${f.name}: coverage status is derived, never written in the review`);
  for (const [k, e] of Object.entries(f.effects ?? {})) assert.ok(!['AUTOMATED', 'DECLARED_CONTEXT'].includes(e.status), `${f.name} ${k}: certification comes only from the registry`);
}
let complete = 0;
for (const r of m.rows) {
  const cv = r.convergence;
  assert.ok(RULES_COVERAGE_STATUSES.includes(cv.rulesCoverage), `${r.name}: known coverage status`);
  if (!cv.rulesCoverage.startsWith('COMPLETE_')) continue;
  complete += 1;
  assert.deepEqual(cv.featOpenItems, [], `${r.name}: no feat-level open item`);
  for (const e of cv.effects) {
    assert.ok(['AUTOMATED', 'DECLARED_CONTEXT', 'MANUAL_RESOLUTION'].includes(e.resolution.category), `${r.name} ${e.key}: accepted resolution`);
    if (e.resolution.category === 'MANUAL_RESOLUTION') assert.deepEqual(manualStandardsMissing(review.feats[r.canonicalId].effects[e.key], cv.sourceStatus), [], `${r.name} ${e.key}: all five manual standards`);
    if (e.resolution.category !== 'MANUAL_RESOLUTION') assert.ok(['CERTIFIED_OFFLINE', 'CORRECTED_AND_TESTED', 'PARTIALLY_CERTIFIED'].includes(e.status), `${r.name} ${e.key}: automated/declared only with registry certification`);
  }
  if (cv.rulesCoverage === 'COMPLETE_MANUAL') assert.ok(cv.effects.every((e) => e.resolution.category === 'MANUAL_RESOLUTION'));
  if (cv.rulesCoverage === 'COMPLETE_AUTO') assert.ok(cv.effects.every((e) => e.resolution.category === 'AUTOMATED' && !e.resolution.remainder), `${r.name}: COMPLETE_AUTO has only fully automated effects (no manual remainder)`);
}
assert.equal(complete, m.summary.convergence.rulesCoverageComplete, 'summary count matches the rows');
// A manual effect missing any standard is not accepted.
assert.deepEqual(manualStandardsMissing({ workflow: 'w', authorizedBy: 'a', noFalseAutomation: 'x' }, SOURCE_VERIFIED_STATUSES[0]), ['noConflictingCode']);
assert.deepEqual(manualStandardsMissing({ workflow: 'w', authorizedBy: 'a', noFalseAutomation: 'x', noConflictingCode: 'y' }, 'DESCRIPTION_INCOMPLETE_SUMMARY_ONLY'), ['canonicalAccuracy']);
// Live Foundry validation is a separate dimension and is reported as not performed.
assert.ok(m.rows.every((r) => r.convergence.liveFoundryValidation === 'NOT_PERFORMED'));
console.log(`feat-rules-coverage-model: ${complete} complete feats derived from effect-level findings OK`);
