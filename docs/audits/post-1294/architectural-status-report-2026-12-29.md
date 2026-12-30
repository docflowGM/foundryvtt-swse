# SWSE V2 architectural status report, 2026-12-29

Baseline `origin/main` **ce1b4068** (merge of #1324, after #1323 at 39fc9f50). No code was changed for this report; it is read-only analysis plus a ledger. Nothing is FOUNDRY_TESTED. All merged fixes below are **MERGED, OFFLINE VERIFIED, LIVE VALIDATION PENDING**. Full per-finding data: `reconciliation-ledger.md` / `.json` in this folder (the original audit is untouched).

## 1. Repository baseline
- Main `ce1b4068`. Rolling System Validation on ce1b4068 was still running when checked; 39fc9f50 (#1323) finished green. Treat 39fc9f50 as unconfirmed until it finishes.
- Merged since #1294: 1295-1301, 1304-1310, 1312, 1313, 1315-1323 (28 PRs incl. #1324; #1311 chip label and #1320 re-entry guard, which map to no FC id).
- Open: #1302 job payouts (HELD for WP-23), #1314 WP-23 design (docs only, design review), #1250 unrelated Mentor docs.
- Architecture Context Graph v4: refreshed against 39fc9f50, then republished (8,724 files, 31,754 static edges). `doctor` shows about 1,200 findings, almost all ORPHAN_CANDIDATE; per policy these are leads, not defects. I did not run `publish` because this PR changes docs only.

## 2. Audit reconciliation (146 findings, derived from the ledger)
| Status | Count | P0 |
|---|---|---|
| RESOLVED_LIVE | 0 | 0 |
| RESOLVED_OFFLINE | 39 | 1 (FC-026) |
| PARTIALLY_RESOLVED | 5 | 2 (FC-024, FC-143) |
| OPEN | 21 | 1 (FC-001) |
| BLOCKED | 55 | 3 (FC-002, 025, 063) |
| UNPROVEN | 3 | 0 |
| INTENTIONALLY_DEFERRED | 23 | 0 |

**Roll-up:** 39 fixed offline, 5 partial, 102 still open (OPEN + BLOCKED + UNPROVEN + DEFERRED), 0 live-certified.

**Comparison with the owner's list of 43 findings with merged repairs:** the sets match except FC-096, which merged after the owner's list was written (#1324, `ce1b4068`) and is in the ledger only (44 fixed-or-partial). The rest differ only in grading: 38 of those are RESOLVED_OFFLINE and 5 (FC-016, 024, 028, 143, 144) are PARTIAL. For the P0s, FC-002 and FC-025 are "Open" in the owner list and BLOCKED here (still open; repair gated on WP-41 and probes P5/P6), and FC-063 is BLOCKED because #1302 is held.

**How each row was traced (every row, on main 39fc9f50; main then gained #1324, which touches only progression-shell.js, session-storage.js and one test):**
- Fixed rows: the fix is mapped to its merged PR and the cited test was run at this baseline (33 of 33 pass at 39fc9f50, plus the FC-096 test at ce1b4068).
- Open rows: either I read current source and confirmed the audited behavior (FC-001, 002, 005, 008, 009, 010, 012, 013, 021, 025, 031, 049, 051, 063, 095, 130, and others named in the Trace column), or I confirmed no file in the causal chain changed. Only 70 runtime files (scripts, templates, styles, packs, data) changed between the audit commit ffddb35 and main, and none of them belongs to the rows traced that way. The list: `git diff --name-only ffddb35 HEAD`.
- This second form is real evidence of unchanged behavior but not a fresh execution; the ledger says which form each row uses.
- UNPROVEN, with the reason source cannot settle it: FC-099 (freeze depends on Foundry v13 render/close behavior; launch path intact), FC-032 (source shows what refuses the write, not whether a normal published ship drifts), FC-034 (whether v13 still provides `token.toggleEffect` is a runtime API fact). FC-049 moved from UNPROVEN to OPEN: store-checkout.js treats a missing actor id as "busy", which is the message the audit saw.
- Weak evidence inside the 38: 30 execute production code, 3 are a static checker (FC-036/057/061), 6 assert source strings only (FC-114, 107, 128, 035, 103, 112). FC-114's test confirms the call sites changed, not that the doubling is gone.
- BLOCKED is broad: it means an owner decision (D8-D14), a protected-contract amendment, or probe results are needed first, not that the repair is hard.

## 3. Root-cause closure and Phase 4 authority audit
Per-root-cause counts are in the ledger. Whether the canonical authority is now the only active one, by system (source evidence; the grep counts are rough, not a certification):

**A. Actor mutation and transactions: NOT converged.**
- ActorEngine is the intended boundary, but a rough grep finds about 62 direct `actor.update(`, 31 `setFlag(`, 13 `createEmbeddedDocuments` and 8 `deleteEmbeddedDocuments` calls outside `governance/actor-engine` and `governance/mutation`. Many are legitimate (world items, sheets deferring to the engine); this has not been classified.
- Serialization exists only for Force Points (`withForcePointQueue`) and the Destiny ledger. HP, condition, credit and item writes have no per-actor queue, so FC-095 stands. `credit-settlements.js` and `damage-condition-orchestration.js` are unchanged since the audit.
- Credits: `tests/credit-write-authority.test.mjs` is a static ratchet with an allow-list; two modules remain as named LEGACY_DEBT (progression-event-processor, equipment-engine), both marked runtime-unreachable. Progression credits settle through `credit-grant-settlement.js` and TransactionEngine. The ratchet is text-based and says itself it is not proof of authority.
- Rollback (FC-070, 037) and pending-settlement markers (FC-102, 106) remain WP-23/24 design only. PR #1314 is unmerged.
- Competing path: job payouts still have the legacy direct path in `holonet-messenger-service.js` beside TransactionEngine (FC-063).

**B. Security and authorization: NOT converged, unproven.**
- Player-to-GM requests: no verified sender-identity mechanism (`VERIFIED_IDENTITY_MECHANISMS` is empty), so the equipment player route is off and player weapon draws are rejected (FC-002). Other flows still write world settings from the player client (resale `pendingSales`, FC-025).
- GM-only data: the Atlas registry lives in the world setting `gmLocationRegistry`, read by every client; "hidden" means filtered by the interface. Whether that reaches player clients is exactly probe Part A. Unproven.

**C. Progression: largely converged, live pending.**
- One entry resolver for NPCs (#1322), level-up opens without a sheet and class drops route to Level Up (#1296, #1297), chargen finalization refuses finished characters (#1320). Retired rollout modes were removed with a settings migration. Level-up drafts persist (#1324, FC-096). Remaining: FC-051 droid path, FC-043 followers lane undecided, and Reset is contained, not safe (no verified rollback).

**D. Foundry V2 application architecture: mostly converged.**
- 58 modules use the ApplicationV2 base or mixin; one module still extends the v1 `Application` and 13 still define `static get defaultOptions`. A CI check now enforces declarations (#1309). One sheet wiring authority (#1312) and per-render listener teardown (#1307) are in. Open: FC-099 freeze (unproven), minimize chrome (FC-091/092/094, owner decision), older Store window and two Stores (FC-042/073/049).

**E. Equipment, combat and vehicles: NOT converged.**
- Two Shipyard paths remain: the legacy `VehicleCustomizationEngine` still refuses canonical ships beside `VehicleInstallationService` (FC-031). Two Stores remain (old window vs shell). Combat tab dispatch still routes through `SWSECombat.runCombatAction`, which exists only in an adapter nobody registers (FC-005); Second Wind and action recording are blocked on protected files.
- Droid sizes: #1323 sourced 171 of 194 and removed the Customization Bay Medium fallback (commit 3b40962c is in main). Medium defaults confirmed still present from source: `EncumbranceEngine.js:39` (carrying capacity), `droid-actor-sheet.js:19` (droid sheet), `chat-interaction-bridge.js:87` (chat), `unarmed-attack-helper.js:58` (unarmed attacks), plus `combat-stat-rules.js`, `combat-utils.js`, `scale-engine.js`, `threshold-engine.js`, `droid-suggestion-engine.js:72`, `droid-trait-rules.js:363`. The Store/sheet "Size Unresolved" disclosure and GM override record are **recorded follow-up work, not started**.

**F. Cross-system workflows: partial.**
- Datapad, Allies and Mentor now repaint on the redraw rule table (#1318, #1321); two-client behavior unproven. Faction sync and GM job status override fixed (#1310). Job payout repeat (FC-063) held. Trade ownership (FC-117) still leaves the seller's permission; fix needs D10 and atomic trades.

**Select Background (FC-016):** the control is back: `character-record-header.hbs:98` renders `cmd-select-background` when `biographyPanel.identity.canEdit`, which `PanelContextBuilder` sets from `sheet.isEditable`; the handler maps it to the background step (`character-like-sheet.js:3325`). Present and wired by source only, not run in Foundry.

## 4. Remaining critical problems (P0 and P1 not resolved)
- **Data loss / correctness:** FC-001 (failed Apply Damage locks everyone out, still reproduces: `chat-interaction-bridge.js` records the receipt unconditionally after `DamageSystem` returns), FC-029 (Force power spent, no damage), FC-095 (lost concurrent update), FC-063 (payout repeats, held), FC-070/037 (undo does not restore).
- **Security and trust:** NEW-6 (GM-only data readable by clients; unproven until Part A) and WP-41 (no authenticated player-to-GM route: FC-002, 003, 025, 027, 048, 054, 097, 101).
- **Blocked workflows:** players cannot draw weapons or buy droids/ships fuel and ammo; Combat tab dispatch (FC-005, 033, 136, 085, 086); ship Save and Shipyard (FC-031, 079, 110); personal shields and ship Reflex (FC-083, 078); droid creation stops (FC-051); Workbench strip/templates (FC-060, 122).
- **Unproven mechanisms:** FC-099 picker freeze, FC-114 live behavior, FC-034, FC-032.
- **Contained, not fixed:** FC-143 Reset.

## 5. Completed work (verified)
Merged with executing or static tests passing at this baseline: FC-004, 006, 007, 016 (part), 026, 036, 038, 050, 052, 057, 058, 061, 062, 064, 066, 072, 075, 080, 104, 105, 107, 108, 114, 115, 121, 124, 128, 129, 131, 132, 133, 137, 138, 140, 145, 146, 035, 103, 112; partial: 024, 028, 143, 144, 016. PR to SHA mapping is in the ledger. This session added only `docs/audits/post-1294/*`.

## 6. Next repair roadmap (proposals; none authorized)
Ordered by risk-reduction and independence from the probes.
1. **Finish queue** (planning thread): keep #1302 held; #1314 design review.
2. **Part A probes** (Doc): gate for everything below that touches confidentiality or identity.
3. **WP-25 sheet-only slice** (FC-005, 033, 136): route Combat tab actions by action identity in the unprotected sheet layer; protected `combat-workflow-registry.js` untouched. Failing-first test must run the handler. Needs your go-ahead; could proceed now.
4. **WP-03 FC-001/FC-029** via the drafted amendment (`post-1294/amendments/DRAFT-amendment-FC-001-damage-receipt.md`): receipt only when damage landed, per actor. Protected; needs amendment + your label.
5. **WP-37 FC-099**: reproduce live first (probe), then fix.
6. **WP-35 follow-up (FC-051; droid-size Store disclosure, GM override record, remaining Medium fallbacks)**: recorded, NOT started; per your Store ruling; protected-adjacent EncumbranceEngine fallback needs an amendment proposal.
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

## Addendum 2026-12-29 (after wave 20 merges through main c568240e)
Totals recomputed from `reconciliation-ledger.json`: RESOLVED_LIVE 0, RESOLVED_OFFLINE 51, PARTIALLY_RESOLVED 10, OPEN 1 (FC-001, implementation is unmerged PR #1333), BLOCKED 59, UNPROVEN 2 (FC-034, FC-099), INTENTIONALLY_DEFERRED 23 = 146. Baseline above (39/5/21/55/3/23) is preserved as the earlier state. All 12 newly resolved rows have offline tests only; none is live-certified. FC-063 remains blocked on WP-23 (PR #1302 does not resolve it).

## Addendum 2026-12-29 (after PR 1333 merged as 828177d7)
FC-001 moves OPEN to RESOLVED_OFFLINE (merge 828177d7; 17 production-handler tests pass in CI). FC-028 and FC-144 stay PARTIALLY_RESOLVED; PR 1337 (50a949b8) adds the droid builder D5/D6 work and the follow-up record in `droid-size-followup-fc028-fc144.md` section 6. Totals recomputed from `reconciliation-ledger.json`: RESOLVED_LIVE 0, RESOLVED_OFFLINE 52, PARTIALLY_RESOLVED 10, OPEN 0, BLOCKED 59, UNPROVEN 2, INTENTIONALLY_DEFERRED 23 = 146. Open PRs not counted: 1336 (D7/D8), 1339 (Store launcher), 1340 (AMEND-27), 1341 (AMEND-29). Nothing is live-certified.
