# Architecture Context Graph v4 — Stabilization Plan

Status: proposal. Nothing here is implemented; no runtime code, rules or contracts are touched.

## 1. CI baseline comparison (PR #1234)

- Run 50069821886: 1,208 passed, 1 failed (`weapon-3gate-ledger.test.mjs`).
- On the PR base `86666e0f` the test passes (7/7). It was a regression caused by this PR, not a baseline failure.
- Cause: the ledger tool greps `tests/*.mjs` for the whole word `selectors` and records the first match as `behaviorTest`. `tests/architecture-context.test.mjs` sorted first and contained that word in a test title.
- Fix (038ec67e): reworded the title. No weapon mechanics or test expectations changed.
- Lesson: new test files can perturb tools that grep `tests/`. Check `weapon-3gate-ledger` after adding tests.

## 2. Doctor high-severity findings (19) — triage

All 19 are `IMPORT_EXPORT_MISMATCH`. Sampled and traced to source:

| Class | Count (approx.) | Verdict |
|---|---:|---|
| `import x from ".../*.json" with {type:"json"}` (default import of JSON) | 14 | Tool false positive: JSON modules have an implicit default export. Fix: treat `.json` targets as having `default`. |
| Multi-line import containing a comment (`xp-engine.js:3`) | 1 | Tool false positive: all three symbols exist in `xp-system.js`. Parser mishandles the inline comment. |
| Named import of a symbol that the target does not appear to export | 4 | Candidates, need review: `mentor/index.js` re-exports `INTENSITY_LEVEL_LIST`, `getIntensityLevel`, `calculateIntensity`, `isValidAtom` absent from `mentor-intensity-atoms.js`; `mentor-reflective-dialog.js` imports named `SWSEFormApplicationV2` but the target only has a default export ; `ArchetypeSuggestionIntegration.js` imports `flattenArchetypes`, which I did not find as an export of `ArchetypeAffinityEngine.js` (the other names it imports, e.g. `calculateArchetypeAffinity`, are exported). Each still needs source review. |

Counts are from a sample trace, not a full audit. The `BROKEN_IMPORT` leads in docs/audits and tests (relative paths to missing helper files) are low severity and unverified.

Proposed correction: handle JSON default imports and comments in import parsing, with regression tests that also assert genuine mismatches still report. Never suppress by path or by severity.

## 3. Priorities

1. **Doctor accuracy** — DONE in this PR (acorn-based analysis, `IMPORT_EXPORT_UNVERIFIED` class, fixture tests). Result: 46 -> 7 mismatches, 19 -> 0 high; the 7 remaining are confirmed-static candidates awaiting owner review.
2. **Incremental indexing**: a full rebuild takes about 3 minutes (first build 3m15s, after-edit 3m10s; warm reads 0.3s).
   - Keep per-file records keyed by content hash, from `git ls-files -s` plus working-tree hashes of changed files.
   - Re-parse only changed/added files; recompute edges for them and for importers of changed files; rebuild reachability/orphan sets from the merged edge list (cheap).
   - Fall back to a full rebuild when: tool version or schema changes, taxonomy/census inputs change, more than N files changed, or cache integrity checks fail.
   - Verify by asserting incremental output is byte-identical to a full rebuild on fixtures and on this repo.
   - First step: profile where the 3 minutes go (the census generator versus graph/skeleton) before designing.
3. **CLAUDE.md addition** (after 1 and 2 are reliable, owner approval required; not applied):

   > Before investigating a subsystem run `node tools/architecture-context/cli.mjs query --query "<task>" --max-tokens 1800`; for orientation use `skeleton --scope <dir>`. After changes, refresh and run `doctor`, comparing findings with the pre-change state. Findings are static leads, not proof; never delete orphan candidates or apply repairs outside the task. Read the V2 contracts and source before editing.

## 4. Not done / limitations

- No independent runtime verification; findings are static.
- Symlink and submodule handling was not exercised on this repo.

## 5. Follow-up: weapon-ledger discovery

`tools/audit-weapon-v2-3gate-field-consumers.mjs` picks its recorded `behaviorTest` as the alphabetically first `tests/*.mjs` containing a probe word. That is fragile; a deterministic mapping would stop unrelated new tests from perturbing it. Not changed here.
