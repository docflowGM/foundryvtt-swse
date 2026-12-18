# Architecture Remediation Tracker

Governing policy: `CLAUDE.md` → "Architectural Realignment and Orphan Preservation Policy". Historical architecture work is tracked in `data/audits/architecture-census/implementation/tracker.json`; this document does not duplicate it. Prior module dispositions: `docs/audits/h1-module-disposition-review.md` (proposals, not authorization; preserved unchanged).

## Findings classification

Every Architecture Doctor finding is classified before any change:

| Class | Meaning | Action |
|---|---|---|
| Genuine broken connection | Active module or test refers to something that does not exist | Repair, with a focused regression test |
| Graph false positive | Target exists but the graph does not cover or recognise it | Correct the tooling; classify, do not suppress |
| Legacy path, functionality moved | Old path; V2 owner exists elsewhere | Reroute if active; preserve if historical |
| Archived historical evidence | Audit script/repro that documents past work | Preserve, keep visible; do not reactivate |
| Intentional specification | Failure-first or deferred-design artifact | Preserve; identify as an unimplemented contract |
| Useful but disconnected | Valuable and belongs in V2 | Reconnect or consolidate into its owner |

## Orphan review protocol

For each candidate establish, with evidence from source (not the graph alone):
1. **Purpose** — what it was designed to provide.
2. **Reachability** — hooks, `system.json`, templates, macros, dynamic imports, globals.
3. **Value** — functionality, algorithms or data still wanted *by the intended architecture*.
4. **Ownership** — the canonical V2 authority for the responsibility.
5. **Disposition** — keep, reconnect, consolidate into the owner, preserve for documented future work (with owner and purpose), or retire.

Dispositions: active-but-undetected (fix graph); useful-but-disconnected (integrate into the V2 owner); useful logic in an obsolete implementation (migrate into the owner, then retire the duplicate); incomplete-but-documented (preserve); historical evidence (retain); redundant/superseded (remove after replacement verified, owner approval required); valueless (remove after dependency check, owner approval required).

If an orphan duplicates an existing V2 authority, compare implementations; do not reactivate it as a second authority.

## Batch report format

Each batch reports separately: **Code removed** (proven unnecessary or superseded) and **Value recovered** (reconnected, migrated, consolidated or preserved), plus items preserved with owner/purpose, out-of-scope opportunities logged, rules questions routed to the decisions register, and validation run. Success is not measured by files deleted.

## Queue (Phase A, approved order)

| # | Work | Status |
|---|---|---|
| 1 | Phase 1A weapon-ledger evidence selection | Merged (#1235) |
| 2 | This policy (#1236) | Merged |
| 3 | Doctor accuracy: classify existing-but-outside-graph, archived evidence and intentional specs | Merged (#1237) |
| 3a | Doctor classification (#1237) | Merged |
| 4 | HoloNet payout test: retarget to `scripts/holonet/subsystems/holonet-storage.js` and assert persistence (#1240) | Merged |
| 5 | Mentor / Archetype ownership (7 import/export mismatches) | Connection fixes in review; owner decisions below |
| 6 | Subsystem-focused orphan reconciliation | Pending |

## Phase A classification of the 10 `BROKEN_IMPORT` findings (2026-12-17)

| Finding | Class | Disposition |
|---|---|---|
| 4 tests importing `tools/architecture-census/{layers,feat-mechanical-matrix,flag-namespace}.mjs` (3 modules) | Graph false positive (directory is intentionally excluded from the census index) | Doctor: report as existing-but-outside-graph |
| 3 imports in `docs/audits/galactic-profiles-v3-audit-scripts/droid-install-projection.mjs` | Archived historical evidence (README: must be adapted before reuse) | Preserve; classify as archived |
| `docs/audits/transaction-integrity/repro/repro-tx11-follower-contract.mjs` | Legacy path; owner now `scripts/engine/followers/follower-mutation-transaction.js` | Preserve as historical evidence |
| `tests/contract-gap-specs/ext10-persistent-conditions.spec.mjs` | Intentional specification (module deliberately absent) | Preserve; identify as unimplemented contract |
| `tests/holonet-job-payout-occurrence.test.mjs` | Genuine broken connection (stale path; test swallows the failure) | Repair (queue item 4) |

## Out-of-scope backlog

- Weapon mechanical certification, including the seven families with no behavioral test reference (`3b.proficiencyRules`, `3b.profile.area`, `3b.profile.effects`, `3b.profile.resourceConsumption`, `3b.resource`, `3b.size`, `3b.stun`) — belongs to the weapon workstream.
- CI gate for architecture snapshot freshness (`publish --check`) — propose separately.
- Unused-export candidates — deferred until structural work completes.

## Mentor / Archetype ownership (Phase B, 2026-12-18)

Authority: `docs/architecture/v2-contracts/B-MEN-mentor-suggestion.md` (archetype registry R-MEN-13 is `scripts/engine/archetype/archetype-registry.js`). Of the 7 `IMPORT_EXPORT_MISMATCH` findings, 6 are connection-repaired here.

| Group | Verified | Disposition |
|---|---|---|
| `scripts/engine/mentor/index.js` barrel (4 findings) | Re-exported `calculateIntensity`, `isValidAtom`, `filterValidFactors`, `INTENSITY_LEVEL_LIST`, none of which has ever existed (no git history). Intensity is computed by `MentorReasonSelector._computeIntensity`. No importers of the barrel. | **Repaired**: re-exports the live `mentor-intensity-atoms.js` API only. No second intensity authority created. |
| `scripts/engine/mentor/mentor-decision-logger.js` (1 finding, remains) | Calls `calculateIntensity(factors, options)`, a never-implemented factor-scoring function. Only importer was the barrel. H1: dev tooling (`R-DEV-TOOLING-HEADER`); a differently purposed same-named logger exists at `scripts/mentor/`. | **Preserved, flagged NON-OPERATIONAL, not repaired.** Barrel no longer re-exports it. Fixing it requires defining a factor-scoring contract: owner decision O-1. The Doctor finding for this file intentionally remains. |
| `ArchetypeSuggestionIntegration` -> `flattenArchetypes` (1 finding) | Function existed but was unexported. Group is proposed `R-REPLACED-BY-BUILD-INTENT-AFFINITY` (H1) and is absent from the B-MEN contract; no importers outside the group. | **Repaired** (export added). Group remains unreferenced and **not retired**: retirement is owner decision O-2. |
| `scripts/mentor/mentor-reflective-dialog.js` (1 finding) | Named import of a default-only export; dialog class, template and CSS exist, no importer. | **Repaired** (default import, matching other dialogs). Remains unwired: choosing a shell surface is owner decision O-3. |

### Owner decisions pending

- **O-1** Mentor decision logger: define a factor-scoring contract (or retire as dev-only). Not a game rule; advisory only.
- **O-2** Archetype affinity group: after comparing against `BuildIntent` / `ArchetypeRegistry` for logic worth migrating, retire or keep.
- **O-3** Reflective dialog: which Holopad/shell surface should launch it, or preserve as unfinished.
