# SWSE NPC audit - cumulative book-first checkpoint (2026-12-09)

This checkpoint preserves all local non-droid NPC *printed-source review* work through the first 11 profiles of **Jedi Academy Training Manual**, including all earlier Legacy Era, KOTOR, Clone Wars, Scum and Villainy, Force Unleashed, and Rebellion Era source-evidence packages.

## Contents

- `SWSE_NPC_Rolling_Through_Jedi_Academy_11_of_37_20261209.tar.xz` - lossless, recompressed snapshot containing all **236 individual files** from the verified local ZIP. Includes historical ledgers, current book ledgers, original OCR evidence windows, page receipts, lookup queues, audit scripts, offline tests, and per-file manifest. It is a TAR+XZ snapshot rather than a nested ZIP; use `tar -xJf <archive>` to extract.
- `SWSE_NPC_ROLLING_20261209.md` - current cumulative handoff and complete historical status notes.
- `JEDI_ACADEMY_TRANCHE_01_11_PRINT_SOURCE_REVIEW_20261209.md` - current book's 11-source review summary.
- `REBELLION_ERA_COMPLETE_PRINT_SOURCE_REVIEW_39_OBSERVED_20261209.md` - most recent fully reviewed book closeout.

The **original local ZIP** was named `SWSE_NPC_Rolling_Through_Jedi_Academy_11_of_37_20261209.zip` (2,052,330 bytes; SHA-256 `73787c8c2ff97545ebba1f5dbe34402cd9cc1e841dc5c800a328527af72026b6`). Its 236 file contents were re-archived without modification for more economical Git repository storage. The TAR+XZ snapshot has SHA-256 `e1691bec1bd0f6df6c0ea09e90efd2a75dc9fe2624988791bcde99f420aa2bb0`.

## Current source-review status

| Sourcebook | Observed NPCs print-reviewed |
| --- | ---: |
| Legacy Era | 76 |
| Knights of the Old Republic | 74 (inherited census 70; +4 unresolved) |
| Clone Wars | 57 (inherited census 58; -1 unresolved) |
| Scum and Villainy | 52 |
| Force Unleashed | 58 (inherited census 50; +8 unresolved) |
| Rebellion Era | 39 |
| Jedi Academy | 11 of provisional 37 |
| **Total** | **367** |

**Offline source-evidence regression suite at the local checkpoint:** 1,884/1,884 passing (Legacy 72, KOTOR 285, Clone Wars 306, Scum 335, Force Unleashed 488, Rebellion 282, Jedi Academy 116). The archive manifest certifies 223 prior historical evidence files unchanged between the Rebellion closeout and Jedi Academy tranche.

**Authority limits:** Selected numeric statblocks and printed feat/talent clauses have been reviewed against sourcebook PDFs. A provisional canonical Core identity link is **not** proof of V2 selection legality, runtime behavior, or Actor item ownership. Pending item lookups are not confirmed missing items. No NPC actor imports or runtime modifications are included. Original sourcebook PDFs and full OCR sourcebooks are intentionally excluded from this snapshot.

## Continue

Read `SWSE_NPC_ROLLING_20261209.md` and the Jedi Academy tranche report. Next published Jedi Academy statblocks follow Nomi Sunrider on printed page 104. Preserve source-record IDs, prior receipts, printed anomalies, and the audit/runtime-certification boundary. Do not mutate existing Foundry Actors from these source-ledger claims without a separate V2 certification pass.

This commit is **audit evidence only** and does not modify `packs`, engine sources, or tests in the active Foundry runtime tree.
