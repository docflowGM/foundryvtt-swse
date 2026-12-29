# SWSE V2 architectural status report, 2026-12-29

Baseline `origin/main` **39fc9f50** (merge of #1323). No code was changed for this report; it is read-only analysis plus a ledger. Nothing is FOUNDRY_TESTED. All merged fixes below are **MERGED, OFFLINE VERIFIED, LIVE VALIDATION PENDING**. Full per-finding data: `reconciliation-ledger.md` / `.json` in this folder (the original audit is untouched).

## 1. Repository baseline
- Main `39fc9f50`. Rolling System Validation on that SHA was still running when checked; the previous main SHAs (`aef2561d`, `6c726d0b`) were green. Treat 39fc9f50 as unconfirmed until it finishes.
- Merged since #1294: 1295-1301, 1304-1310, 1312, 1313, 1315-1323 (27 PRs incl. #1311 chip label and #1320 re-entry guard, which map to no FC id).
- Open: #1324 level-up drafts (draft, unstable, head c9a5d0e8; merge owned by the planning thread), #1302 job payouts (HELD for WP-23), #1314 WP-23 design (docs only, design review), #1250 unrelated Mentor docs.
- Architecture Context Graph v4: refreshed against 39fc9f50 (8,724 files, 31,754 static edges). `doctor` shows about 1,200 findings, almost all ORPHAN_CANDIDATE; per policy these are leads, not defects. I did not run `publish` because this PR changes docs only.

## 2. Audit reconciliation (146 findings, derived from the ledger)
| Status | Count | P0 |
|---|---|---|
| RESOLVED_LIVE | 0 | 0 |
| RESOLVED_OFFLINE | 38 | 1 (FC-026) |
| PARTIALLY_RESOLVED | 5 | 2 (FC-024, FC-143) |
| OPEN | 21 | 1 (FC-001) |
| BLOCKED | 55 | 3 (FC-002, 025, 063) |
| UNPROVEN | 4 | 0 |
| INTENTIONALLY_DEFERRED | 23 | 0 |

Caveats you should weigh:
- **How much I re-checked.** I ran the 33 test files added or touched by the merged PRs against main: all 33 pass. I spot-read source for FC-001, FC-029 and FC-095 (still present). Every OPEN, BLOCKED and UNPROVEN row otherwise carries the audit baseline and is marked `*` as not re-traced. Some may have been changed incidentally by merged PRs; none was found to be.
- **Weak evidence inside the 38.** 29 rows have tests that execute production code, 3 are a static checker (FC-036/057/061), and 6 only assert strings in source (FC-114, 107, 128, 035, 103, 112). FC-114 (active effects double-applied) is the notable one: the test confirms the call sites changed, not that the doubling is gone.
- **BLOCKED is broad.** 55 rows wait on an owner decision (D8-D14), a protected-contract amendment, or probe results. It does not mean they are hard.
- FC-020 is counted as deferred by your 2026-12-28 ruling (not a defect). FC-043 followers is BLOCKED on an undecided lane.

## 3. Root-cause closure
Counts by member findings (table in the ledger). My reading:
- **Eliminated offline (live pending):** RC-7 (sheet removes data templates need; all 6 resolved, 5 only by source-text tests), RC-16/RC-11 mostly (AppV2 declarations, listeners, wiring; 8 of 15 and 4 of 5).
- **Partial:** RC-8 (published records missing fields: droid sizes 171/194, 22 species records repaired, 22 unresolved; FC-032 unproven), RC-2 (sheet controls: temp HP, Destiny, background unconfirmed), RC-17 (own save refused: 5 of 15), RC-18 (multi-client sync: 3 of 9).
- **Active, no repair authorized:** RC-1 player-to-GM route (0 of 9; WP-41), RC-13 value paid but never read (0 of 16; mostly equipment rules and protected ModifierEngine), RC-15 success reported without checking (FC-001 still reproduces on main), RC-10 unexplained refusals (0 of 15), RC-9 older routes live beside replacements (Store, Shipyard).
- **Convergence by area:** Progression entry points are single-authority now (#1296, #1297, #1322, #1320). Sheet wiring has one authority (#1312). Actor mutation is NOT converged: ActorEngine has no per-actor queue (grep), rollback is incomplete, and several consumers still write around it. Equipment and vehicles still have competing Store, Shipyard and Workbench routes.

## 4. Remaining critical problems (P0 and P1 not resolved)
- **Data loss / correctness:** FC-001 (failed Apply Damage locks everyone out, still reproduces: `chat-interaction-bridge.js` records the receipt unconditionally after `DamageSystem` returns), FC-029 (Force power spent, no damage), FC-095 (lost concurrent update), FC-063 (payout repeats, held), FC-070/037 (undo does not restore).
- **Security and trust:** NEW-6 (GM-only data readable by clients; unproven until Part A) and WP-41 (no authenticated player-to-GM route: FC-002, 003, 025, 027, 048, 054, 097, 101).
- **Blocked workflows:** players cannot draw weapons or buy droids/ships fuel and ammo; Combat tab dispatch (FC-005, 033, 136, 085, 086); ship Save and Shipyard (FC-031, 079, 110); personal shields and ship Reflex (FC-083, 078); droid creation stops (FC-051); Workbench strip/templates (FC-060, 122).
- **Unproven mechanisms:** FC-099 picker freeze, FC-114 live behavior, FC-034, FC-032, FC-049.
- **Contained, not fixed:** FC-143 Reset.

## 5. Completed work (verified)
Merged with executing or static tests passing at this baseline: FC-004, 006, 007, 016 (part), 026, 036, 038, 050, 052, 057, 058, 061, 062, 064, 066, 072, 075, 080, 104, 105, 107, 108, 114, 115, 121, 124, 128, 129, 131, 132, 133, 137, 138, 140, 145, 146, 035, 103, 112; partial: 024, 028, 143, 144, 016. PR to SHA mapping is in the ledger. This session added only `docs/audits/post-1294/*`.

## 6. Next repair roadmap (proposals; none authorized)
Ordered by risk-reduction and independence from the probes.
1. **Finish queue** (planning thread): #1324 merge; keep #1302 held; #1314 design review.
2. **Part A probes** (Doc): gate for everything below that touches confidentiality or identity.
3. **WP-25 sheet-only slice** (FC-005, 033, 136): route Combat tab actions by action identity in the unprotected sheet layer; protected `combat-workflow-registry.js` untouched. Failing-first test must run the handler. Needs your go-ahead; could proceed now.
4. **WP-03 FC-001/FC-029** via the drafted amendment (`post-1294/amendments/DRAFT-amendment-FC-001-damage-receipt.md`): receipt only when damage landed, per actor. Protected; needs amendment + your label.
5. **WP-37 FC-099**: reproduce live first (probe), then fix.
6. **WP-35 follow-up (FC-051, FC-028 Store disclosure)** per your Store ruling; protected-adjacent EncumbranceEngine fallback needs an amendment proposal.
7. **WP-17/18 (FC-078, 083)**: derived-calculator is protected; amendment first.
8. **WP-23/24 then WP-41** only after probe evidence and review of #1314. These unlock about 25 BLOCKED findings (RC-1 and the mutation family).
9. **Rules-decision items (D9, FC-076/122/060/123/008)** remain with you; no code.

Acceptance for each: failing-first test that runs production code, focused tests, `run-rolling-tests`, protected-manifest recheck, snapshot regeneration, then live check in the list below.

## 7. Owner decisions (only unresolved ones)
D8 (retire older Store; vehicle credits source; player Atlas), D9 (equipment rules), D10 (trade ownership), D11 part 2 (followers lane), D12 (retire older Shipyard; vehicle HP source; fire without map), D13 (implement or stop offering inactive features and house rules, per-use skill coverage), D14 parts 1 and 2 (minimize; limited-viewer controls). Details in `post-1294/leftovers-and-open-questions.md`. No previously approved question is reopened.

## 8. Foundry checklist (disposable world; one GM, GM2, two players)
Order is unchanged from your sheet `post-1294/foundry-probe-sheet-new6-wp41.md`:
1. **Part A (first gate):** P1, P1b, P2, P2b-f. Bring raw console results for classification before Part B.
2. Part B P5/P6 sender identity. Part C PX-1, PX-2, PX-2C, PX-5. Part D P8, PX-3. Part E P9, PX-6, P10. Part F strict vs normal (localhost and network address). All keep two GMs; transaction probes report EXCLUSION WORKS / FAILURE DETECTED AND RECOVERED / CORRECTNESS UNPROVEN.
3. Part G, Wave 1 and 2 live checks, plus: FC-114 (L3) active effects once after reload and Refresh; FC-099 reproduction; FC-007/016 temp HP, Destiny, background controls render and save; FC-107 Biography survives reload; four actor-type sheets render; Allies/Mentor refresh when another client edits.
