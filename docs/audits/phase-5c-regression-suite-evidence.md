# Phase 5C handoff — regression-suite evidence outside the feat scope (2026-12-05)

Scope boundary (owner addendum 2026-12-05): Phase 5C covers the 353 canonical feats only. These talent tests were **not** modified, fixed
or masked. This note records how they were checked.

- **Finding (corrected the same day):** the 19 talent tests below are **not failing**. A bare `node tests/<name>.test.mjs` sweep reported
  them as failures, and they "reproduced" at the PR base `325c5ee8f298f5bf1959f5a70637c70fa6ef61eb` in an isolated clean worktree. Both
  results came from the wrong environment.
- **Cause:** `tools/run-rolling-tests.mjs` (the CI command) runs exactly these 19 files with
  `NODE_OPTIONS=--import=tools/lib/certified-talent-pack-view.mjs` (`CERTIFIED_PACK_VIEW_TESTS`). That loader serves the historical,
  certified talent-pack bytes these certification-ladder tests pin.
- **Verification:** with that loader, on the Phase 5C working tree (feat changes included), all 19 **PASS**. There is no feat regression
  and no pre-existing failure.
- **Lesson for later sweeps:** use `tools/run-rolling-tests.mjs`, or the same `NODE_OPTIONS`, never bare `node` on these files.

Signatures seen under the wrong environment (bare `node`; kept for traceability):

| Test | Failure signature (base and branch) |
| --- | --- |
| talent-feat-pass3a-skill-convergence | baseline `packSha256` for packs/talents.db differs from the reconstructed baseline |
| talent-feat-pass3b-1-owner-packet | `PASS3B REPORT FAILED: source authority changed since the baseline was built: packs/talents.db` |
| talent-feat-pass3b-1-owner-adjudication | assertion on `packs/talents.db` source authority |
| talent-feat-pass3b-2a-owner-packet | `PASS3B REPORT FAILED: source authority changed …` |
| talent-feat-pass3b-2a-owner-adjudication | expected rejection message `/name guard/` not produced |
| talent-feat-pass3b-2b-owner-packet | `PASS3B REPORT FAILED: source authority changed …` |
| talent-feat-pass3b-2b-owner-adjudication | expected rejection message `/name guard/` not produced |
| talent-feat-pass3b-2c-owner-packet | `PASS3B REPORT FAILED: source authority changed …` |
| talent-feat-pass3b-2c-owner-adjudication | expected rejection message `/name guard/` not produced |
| talent-feat-pass3b-2d-owner-packet | `PASS3B REPORT FAILED: source authority changed …` |
| talent-feat-pass3b-exact-mechanic-convergence | strict-equality mismatch against the pass-3B baseline |
| talent-feat-pass3b-policy-closure | `PASS3B REPORT FAILED: source authority changed …` |
| talent-phase-11-2a-tag-deletion | `UNKNOWN[talent-phase-11-2a] the pre-deletion pack is required …` |
| talent-phase-11-2b-reconsider-cleanup | `UNKNOWN[talent-phase-11-2b] the pre-cleanup pack is required …` |
| talent-phase-11-2c-bespoke-cleanup | `UNKNOWN[talent-phase-11-2c] the pre-cleanup pack is required …` |
| talent-phase-12-1-semantic-tags | falsy assertion (phase state reads `UNKNOWN`) |
| talent-phase-12-2-semantic-tags | falsy assertion (phase state reads `UNKNOWN`) |
| talent-phase-12-final-ontology | `'UNKNOWN' !== 'POST_FINAL'` |
| talent-phase-3d-census | assertion inside `tools/` census check after its four passing sub-checks |

Nothing was modified in talent tests, packs or authorities.

The branch also has one pre-existing non-feat gate failure: `tools/check-architecture-phase4.mjs` (direct actor mutation boundary). It
flags `scripts/build/import-nonheroic-units-to-compendium.js:180` and
`scripts/engine/feats/weapon-foundation-feat-normalization-hooks.js:129`; neither line was touched by Phase 5C batches.
