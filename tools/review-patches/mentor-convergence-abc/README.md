# SWSE Mentor Suggestion Convergence — Local A–C Staging Snapshot

**Status: REVIEW ONLY / NOT READY TO MERGE.** This snapshot preserves the cumulative local toolkit developed in the earlier part of the conversation, not a verified implementation against the current full GitHub checkout.

- Source repository: `docflowGM/foundryvtt-swse`
- Recorded source baseline: `49f9dc3a165ef49dd5b17ab7326c3e22dd28dba1` (December 18, 2026).
- Snapshot archive: `swse_v10_phase_abc_local_toolkit.zip`
- ZIP SHA-256: `ef7121cb284b02c4311607b65d4a6947c0ae9748f6a5c3ca8a75cf175772e818`
- Includes v10 mentor reconnection and local Phase A, B and C convergence installer scripts, tests, fixtures and detailed local audit reports.
- **Phase D history/presentation boundary changes were investigated but not implemented.**

## What the toolkit aims to change

1. Phase A: consolidate v10 mentor service reconnection without undoing newer Level 1 alpha survey gating or Talent prerequisite fail-closed behavior.
2. Phase B: introduce immutable, legal-pool/snapshot-aware suggestion ranking results.
3. Phase C: have progression step cards, picks, and Mentor speech consume one verified ranked result rather than independently calculated winners.

## Verification limits

The original local reports attest to unit and synthetic-fixture checks. **Neither the full actual GitHub checkout regression suite nor Foundry v13 interactive acceptance passed for this toolkit.** Its own Phase C report explicitly states **NO-GO pending actual checkout integration and Foundry acceptance**.

Do not apply the ZIP directly to main, merge this branch as if production-certified, or skip source anchor conflicts. The toolkit's `swse-local-fixes/phase_c_consolidate.py --mode stage` is intended to produce a diff against the exact current checkout; only then consider a normal, reviewed production patch PR. Phase C preserves the five L1 alpha-only survey scopes and does not authorize prewarm or scorer side effects as "shown" history.

The user also approved a separate *Aurebesh* renderer improvement. That is isolated in [PR #1249](https://github.com/docflowGM/foundryvtt-swse/pull/1249) and must not be mixed with this staging snapshot.

## Why the mockup is here

The [standalone HoloComm Aurebesh reveal prototype](../../../docs/prototypes/mentor-holocomm-aurebesh-reveal-mockup.html) captures the UX intent. It is demonstration-only, not loaded by Foundry and does not change the renderer.

## Local use

1. Download or extract the ZIP from this review branch.
2. Read `swse-local-fixes/README.md` and `Phase_C_Integration_Report.md`.
3. Run its **stage** mode against a current checkout, review the staged diff and generated manifest, and resolve baseline drift.
4. Run full repository tests, targeted Mentor tests and Foundry v13 playtesting before a production code PR.

No automatic application or merge is authorized by this snapshot.
