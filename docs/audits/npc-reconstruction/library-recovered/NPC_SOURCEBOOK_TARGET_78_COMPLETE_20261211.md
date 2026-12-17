# SWSE Non-Droid NPC Audit — Remaining 78 Printed-Source Reviews Complete

Snapshot date: 2026-12-11

## Completed target

All **78** records in the four-book target have now been reviewed at the **printed-source/provenance tier**. This is not a declaration that mechanical legality, canonical ownership, or runtime Actors are complete.

| Target sourcebook | Previously reviewed | Added in final pass | Total reviewed |
|---|---:|---:|---:|
| Core Rulebook | 26 | 0 | 26/26 |
| Galaxy of Intrigue | 24 | 2 | 26/26 |
| Unknown Regions | 0 | 15 | 15/15 |
| Galaxy at War | 0 | 11 | 11/11 |
| **Total** | **50** | **28** | **78/78** |

## Final tranche

- **28** source statblock identities, **290** feat/talent grant references.
- **238** provisional partial-Core UUID links; **52** unresolved complete item lookups.
- Critical selected numerical/class fields missing: **0** in the 28 new source records.
- Official Galaxy at War printed character index cross-checked for all eleven identities; duplicate Zolghast statblock not double counted.
- Every printed feat/talent anomaly and mechanically conditional effect remains a separate claim/flag. No corrections were silently converted into Actor mechanics.
- Final sourcebook PDFs and supplied OCR text were used as evidence. Image-only Galaxy at War is backed by rendered raster hashes.

## Global sourcebook review count (excluding Threats deeper-review work)

| Sourcebook | Reviewed non-droid character statblocks |
|---|---:|
| Legacy Era | 76 |
| Knights of the Old Republic | 74 |
| Clone Wars | 57 |
| Scum and Villainy | 52 |
| Force Unleashed | 58 |
| Rebellion Era | 39 |
| Jedi Academy Training Manual | 36 |
| Core Rulebook | 26 |
| Galaxy of Intrigue | 26 |
| Unknown Regions | 15 |
| Galaxy at War | 11 |
| **Total ordinary/mutated/spirit profiles** | **470** |
| Additional Jedi Academy holocron gatekeeper special statblocks | 2 |

## Test results

- Legacy through Galaxy of Intrigue first 24: **2,618/2,618 passing** historical tests.
- Final closeout: **296/296 passing** new source evidence and prior-archive preservation tests.
- **2,914/2,914 passing** cumulative offline assertions. This is not V2 mechanics certification.

## Important unresolved work

- **Threats of the Galaxy**: 48 deeper-mechanics source reviews remain (separate from these 78).
- **Census identity crosswalks**: inherited KOTOR, Clone Wars, Force Unleashed, and Jedi Academy population divergences were preserved, not erased to make totals match. The new four target books match their inherited counts by total only; a full original-to-printed identity crosswalk remains separate.
- **Canonical item authority**: all partial Core links are provisional and unmatched names need the full multi-sourcebook identity lookup. A non-match is not automatically a missing compendium item.
- **V2 legality**: class levels, prerequisites, repeatable feats and talents, scopes, exceptions, conditional traits, choices, actual Actor embedded items, and live runtime behavior remain uncertified.
- **Excluded**: droids, vehicles, starships, beasts and reprinted duplicate statblocks (tracked separately where relevant).

## Authoritative new paths

- `galaxy_of_intrigue_bookfirst/phase1/SWSE_NPC_Galaxy_of_Intrigue_Source_Grant_Ledger_Print_Closeout_26_20261211.json`
- `unknown_regions_bookfirst/phase1/unknown_regions_15_closeout_source_ledger_20261211.json`
- `galaxy_at_war_bookfirst/phase1/galaxy_at_war_11_closeout_source_ledger_20261211.json`
- `remaining_28_bookfirst/phase1/build_remaining_28.py`
- `remaining_28_bookfirst/phase1/test_remaining_28.py`
- `remaining_28_bookfirst/phase1/run_all_evidence_tests_readonly.py`
- `remaining_28_bookfirst/phase1/remaining_28_cumulative_offline_qa_results_20261211.txt`

## Repository mutation rule

No GitHub branch, repository runtime, compendium, or Foundry Actor was modified. All current work is in the local rolling artifact, pending explicit permission for the next push.