# Autonomous backlog completion: execution journal

Branch `refactor/coordinated-backlog-completion` (base `main` 25052d6c5). Statuses: IMPLEMENTED / OFFLINE_TESTED / BLOCKED / DEFERRED. Nothing is FOUNDRY_TESTED.
Resume rule: read this file, take the first `QUEUED` row in the queue below, do not redo `DONE` rows.

## Queue (priority = player-blocking > data integrity/mechanics > architecture > UX)
| # | Task | Status | Evidence / note |
| --- | --- | --- | --- |
| Q1 | GC-LIB-05 Recent Results excludes terminal sessions (query fix) | DONE (OFFLINE_TESTED) | tests/games-recent-results-shelf.test.mjs |
| Q2 | HIN-04/05/06 Hintaro seat avatar class + positioned seats + action dock layout (static CSS/HBS) | DONE static layout (OFFLINE_TESTED; Foundry sizing pending) | needs Foundry measurement for final sizing |
| Q3 | PZ-11 Pazaak turn-loop tests (bust repair, 20, full board, set/match end) | DONE (OFFLINE_TESTED) | |
| Q4 | S-03/S-04 Sabacc disabled-credit reason + practice vs campaign labels | DONE (OFFLINE_TESTED): reasons + practice/campaign labels; tests/games-rules-modes.test.mjs | |
| Q5 | VC-05 System Operator role; VC-07 per-actor action budget; VC-09 unknown crew quality fail-closed | PARTIAL: VC-07 (per-actor spend for printed standard actions, shared across roles) + VC-09 (unknown quality fails closed) DONE; VC-05 System Operator role mapping BLOCKED (design decision, see blockers) | |
| Q6 | VC-06 crew action catalog (VM), UI-04/06 | PARTIAL: catalog + honest button categories/costs/effects (UI-04) DONE; UI-06 weapon readiness projection not started | depends Q5 |
| Q7 | Force V2 status matrix generator (212 definitions) | DONE (OFFLINE_TESTED): data/force-v2/coverage-matrix.json + docs/audits/force-v2/force-v2-mechanical-coverage-matrix.md (212 rows; generator tools/build-force-v2-status-matrix.mjs) | |
| Q8 | Force V2 comparison-driven results (damage dice) | BLOCKED (FV2-DMG): damage application from the comparison needs FP-RD-016 and per-power damage types | FP-RD-016 limits scope |
| Q9 | Tracker OPEN findings reconciliation (evidence-supported only) | PARTIAL: F-ACT-006 set from existing evidence; remaining OPEN findings not individually re-verified in this pass | |
| Q10 | Held PR reconciliation, doc convergence | NOT STARTED (#1184 needs census regeneration; other held PRs unverified) | |

## Log

### Batch 1 (suite 891/891)
- Q1 `game-session-shelf.js` + GamesSurfaceService: Recent Results from terminal-inclusive listing; filter-then-cap so invites are not hidden (GC-LIB-05/06 partially: live count mismatch still needs a Foundry session set).
- Q2 `styles/system/games-hintaro-table.css` (registered in system.json), avatar class, rules/ranks/callout moved into a drawer; `tests/hintaro-layout-contract.test.mjs`. Hintaro dock/feld sizing numbers are unverified until measured in Foundry.
- Q3 `tests/pazaak-turn-loop-outcomes.test.mjs`: auto-20, bust, one side card, Stand after side card, mandatory draw; Pazaak tests stub the AI think delay.

### Batch 2 (suite 893/893, ratchet OK)
- Q4 `game-rules-modes.js`: disabled Credit Buy-In now explains why (settings gates), Sabacc/Hintaro 'Practice Table' wording, economy line on tables (campaign vs practice chips). Engine ids/gates unchanged.
- Q5/Q6 `vehicle-crew-action-catalog.js`: each crew button classified Core action vs roll helper with printed cost + page; named crew are charged their own standard action for Aid Pilot (refused -> no roll; failed roll -> rollback); roll helpers never charged; Recharge Shields (3 swift across turns) not tracked yet; unknown crew quality no longer defaults to 'normal'.

### Batch 3 (suite 894/894)
- Q7 coverage matrix: derived from engine evidence, excluding display-only name lists (summaries/categories), which had inflated a first pass (58 of 65 powers 'referenced'; true count 28 handler + 28 resolver-only + 7 maintained + 2 registry-only). Techniques 56/58, secrets 15/15, overlays 11/11, lightsaber forms 24/24, maneuvers 27/27 have NO per-definition runtime logic. These are the Force V2 implementation gap, not just a documentation gap.

### Batch 4
- Dejarik: art/engine geometry mismatch measured (blocker DJ-ART); Sabacc smoke test triaged (blocker SAB-SMOKE); Dejarik half preserved as tests/dejarik-board-rules-smoke.test.mjs.
- Closeout written (PARTIAL CHECKPOINT). Next unfinished: Games landing page (GC-LIB-01..04), Pazaak drag/art, Sabacc dock, UI-06, tracker re-verification.

### Batch 5 (resumed after #1190 CI green; suite 896/896, ratchet OK)
- CI fix: pazaak-turn-loop-outcomes isolated per scenario (cb6b527ad).
- Games landing page (GC-LIB-01/02/03/04/07/08/12): library recomposed as 2x2 gallery + featured panel + activity shelf (`styles/system/games-library-launcher.css`, templates library/detail/rail); developer phase/build/guardrail/status copy removed from the player view; player-facing `blurb` per game in the registry; primary action first in the featured panel; per-game CSS motif (no external assets). Evidence: tests/games-library-launcher-contract.test.mjs plus a headless Chromium render of the REAL templates' structure with the REAL stylesheets at 1200x760 (tiles 297x253, shelf ends at 748/760) and 800x600 (single scrolling column, no overlap). The render used a hand-built HTML copy of the template output, not Foundry.
- NOT verified: Foundry's `.is-shell-compact` rules in app-responsive-games.css (many `!important`) and concept-parity styles may still override the launcher layout in a real shell window. Needs a Foundry check.
- Next unfinished: Pazaak card art/drag-drop, Sabacc dock/layout, UI-06 weapon readiness, tracker re-verification, GC-LIB-06 (live active-count mismatch).

### Batch 6 (suite 897/897, ratchet OK)
- GC-LIB-06: shelves show `(+N more)` when capped, so the header count and shelf can no longer silently disagree (live data check still needs Foundry).
- S-05 / HIN-12: Sabacc and Hintaro bet/raise inputs carry aria-labels with min/max. Hintaro view model is now affordability-aware (`buildBettingVm` exported): bet needs credits >= min; raise cost is toCall + raiseBy so max raise = credits - toCall; call needs credits >= toCall; the old suggestedRaise (toCall + minRaise) over-suggested and the raise input used the bet maximum. Evidence: tests/hintaro-betting-affordability.test.mjs; engine costs read from hintaro-engine applyBettingAction.
- Sabacc betting limits NOT reworked: engine cost rules for Sabacc not read in this pass.

### Batch 7 (suite 900/900)
- Sabacc raise input bounded by credits - toCall (engine cost toCall + raiseBy): tests/sabacc-raise-bound.test.mjs.
- UI-10 vehicle tabs: tablist/tab/tabpanel roles, aria-selected/controls/labelledby with per-sheet unique ids, roving tabindex, Arrow/Home/End/Enter/Space: `vehicle-tab-navigation.js`, tests/vehicle-tab-navigation.test.mjs (pure logic + fake-DOM glue; real focus behaviour needs Foundry).
- UI-13 (partial): subsystem detail lines in a real <ul>; arrow-glyph buttons named; resource bars have progressbar semantics: tests/vehicle-sheet-accessibility.test.mjs. Not done: contrast/zoom checks, inline tiny text, focus rings.

### Batch 8 (suite 902/902, ratchet OK)
- UI-17: the systems-browser catch is no longer silent: structured warning with the vehicle id, `vehicleSystemsBrowserUnavailable` flag, short status notice (no stack): tests/vehicle-systems-browser-error-visibility.test.mjs.
- UI-03: crew summary shows 'Stations staffed' and 'Crew complement' as separate facts (no filled/total fraction); header strip 'N staffed · M crew' without a ratio bar: tests/vehicle-crew-summary-concepts.test.mjs. View-model field names unchanged (existing pinned tests pass).

### Batch 9 (suite 903/903 before the final wiring; re-run below)
- UI-05/06: crew actor's own action budget shown in the crew panel during combat (`ActionEconomyPersistence.getTurnState`, only for actors in the combat); read-only weapon readiness chips from resolved facts (never a promise the weapon can fire). Tests: tests/vehicle-crew-action-catalog.test.mjs, tests/vehicle-sheet-presentation.test.mjs.
- Pazaak card faces per the owner's reference screenshots: generated SVG faces (plus blue, minus red, +/- blue with red/blue split bottom, special gold, main green), three translucent glossy bands, solid border, triangles, round badge, dark value box with live white text (`styles/system/games-pazaak-cards.css`, `assets/cards/pazaak/face-*.svg`, `tools/build-pazaak-card-faces.mjs`); face labels as in the reference (+1, -2, ±3, D, 2&4, 3&6, 1±2, ±1T) via `pazaakFaceLabel`/`pazaakFaceKind`. Opponent side hand now renders as face-down backs (`card-back-opponent.svg`, one per card held, no card data); empty play spaces are dark recessed voids. Tests: tests/pazaak-card-faces.test.mjs. Verified by headless renders of the real stylesheets against the reference, not in Foundry.

### Batch 10 (suite 904/904, ratchet OK)
- Pazaak game space rebuilt to the owner's reference screenshot (`styles/system/games-pazaak-arcade.css`, `templates/.../surface-games-pazaak-table.hbs`): brushed-metal frame; top bar with both players (red disc = current turn) and score pills; player (left) and opponent (right) halves, each a 3x3 grid of play spaces (dark voids when empty) with set lights on the outer side; Player Hand and Opponent Hand boxes (4 places each, face-down backs for the opponent); End Turn / Stand / Forfeit Game as gold-on-black buttons; table info and log collapsed under the arcade. Old rails/board shell/hand dock removed; every action (play, stand, end turn, forfeit, deck lock) still wired. Forfeit shows in the arcade while playing and in the shared frame in other phases.
- Player Hand: dealt cards are selectable (radiogroup, click / arrow keys), one play panel offers the choice each card needs (plain / +,- / +1,+2,-1,-2); unplayable cards can be inspected but not played (`pazaak-hand-selection.js`).
- Drag and drop: playable cards drag onto your table; a plain card plays on drop, a +/- card is selected and asks for its sign, unplayable cards cannot start a drag, a drop during a pending play is ignored. Click/keyboard remains (touch has no HTML5 drag). Nothing is applied until the engine accepts the play.
- Verification: tests/pazaak-arcade-layout.test.mjs (pure logic + template/controller/CSS contract); the production `_bindPazaakHandSelection` method was run in headless Chromium against template-shaped markup with real DragEvents (select, drag, drop, choice drop, refusal, foreign drag, keyboard); layout rendered at 1024x780 against the reference. NOT verified in Foundry (Handlebars output of the new template was checked for balanced blocks only; no Handlebars engine here).
- Not implemented from the reference: owned-copies numbers, the 'You win the set' modal, per-slot label bars.

## Sabacc layout and dock (S-01/02/05/06/07/09)
- New scoped stylesheet `styles/system/games-sabacc-table.css` (registered after `games-table-unification.css`), mirroring the Hintaro contract: playmat is a flex column; the felt takes the remaining height and scrolls; the player dock (hand | actions | credits) is a normal-flow child, never overlaid or `overflow:hidden`; seat avatars are bounded 40px icons; market and table message stay inside the felt; the lower log/reference strip is shown as a bounded scrolling strip instead of `display:none`. Narrow layout stacks seats and dock.
- Evidence: `tests/sabacc-layout-contract.test.mjs` (scoping, ordering, dock in flow, every live action inside the dock); headless Chromium render of the real CSS against a structural mock confirmed the dock is fully visible below the felt. Not tested against live Foundry window chrome (status OFFLINE_TESTED, not FOUNDRY_TESTED).
- Sabacc betting limits and engine rules untouched.

## VC-11 / VC-02 legacy crew cleanup (partial)
- Census: `CrewInteractionEngine` (separate `system.crew.roles/gunners` writer, +1-per-crew bonus) was already deleted in an earlier cleanup (3O). In `vehicle-crew-positions.js`, eight statics had no caller outside the file and one test: `_calculateSkillBonus` (duplicate skill math), `getAvailableSkillsForPosition`, `_getCrewActorSkill`, `getCrewManeuvers` (zeroed placeholder), `canFillMultiplePositions` (an unsourced "level 5+ fills multiple positions" rule), `buildCrewRoster`, `getPilotSoloMode`, `isForceSensitive`, plus `SKILL_KEY_MAP`. All removed; `POSITION_SKILLS`, `_formatSkillName`, `getPositionDisplayName` kept (crew-resolver consumes them).
- Test change: the Dex-20 case that exercised the removed `_calculateSkillBonus` in `consumer-batch-ability-authority.test.mjs` was dropped with the function (ability authority for crew skills now lives only in the crew skill router). Guard: `tests/vehicle-crew-legacy-cleanup.test.mjs`.
- NOT done (needs a reader/writer census and migration plan first): the `system.ownedActors` / `system.relationships` mirror writes in assignment, and the read-only legacy fallback. No removal without that census.

## VC-10 role-and-weapon capability predicate
- Established rule (code, not new): for a certified installation the attack preflight (`vehicle-crew-station-evidence.js`) forces the station to the sealed mount's `operatorRole` and refuses a contradicting request. The sheet selector showed every station and the service accepted any existing station, so a choice valid in the UI could fail at Fire.
- Change: `stationCanOperateMount(station, certifiedOperatorRole)` in `weapon-station-mapping.js` is the single predicate. `resolveWeaponOperatorStation` returns `forbidden` for a disallowed explicit mapping (no Fire button, readiness "Station not allowed"); the sheet selector lists only allowed stations; `VehicleWeaponStationService.setOperatorStation` refuses a disallowed one. The sealed role is read via `sealed-operator-role.js`, which calls the same `classifyInstalledVehicleWeapon` as the preflight. Mounts with no sealed role get NO new restriction (provenance is not weakened and nothing is invented).
- Consequence to note, not decided here: a certified mount sealed to `gunner` is offered only the `gunner` station, so `gunner-2` is not selectable for it; this mirrors the existing preflight and is not a new rule. Whether certified mounts should be able to seal to `gunner-N` is a design question left open (VC-08).
- Cost: one provenance classification per item mount per sheet render (try/catch; null on failure).
- Evidence: `tests/vehicle-weapon-operator-predicate.test.mjs`; vehicle suite passes. Not exercised in live Foundry.

## VC-12 legacy dogfight / VC-13 optional-rule isolation
- VC-12 (liveness check, as the audit required before any change): `VehicleDogfighting.initiateDogfight` is reached only through the `CombatEngine.initiateDogfight` pass-through; no sheet, crew panel, action catalog or template calls either. It is NOT a Core dogfight (vehicle Actors not the assigned pilot, 6-square range, "tailing" effect instead of printed dogfight restrictions). Disposition: both entry points marked `@deprecated VC-12`; guard test keeps them unreachable from UI/crew surfaces and keeps the Dogfight action out of the crew catalog (`tests/vehicle-dogfight-legacy-isolation.test.mjs`). NOT deleted (a macro/global caller cannot be ruled out statically) and NOT replaced: a source-accurate, actor-aware dogfight (adjacent starship-scale square, -5 initiation, opposed Pilot checks, dogfight restrictions, disengagement as a move) is a new feature whose printed details must be verified from the source before implementation; recorded in the blocker report.
- VC-13: all five optional modules (Enhanced Shields/Engineer/Pilot/Commander, Vehicle Turn Controller) default off and read through `VehicleRules`/`HouseRuleService`. Behavioural test with a trap vehicle (any mutation throws): with the rules off every mutator is a no-op and the one unconditional call site (`CombatEngine` shield step) returns damage unchanged. `focusShields`/`equalizeShields` look unguarded but are guarded through `redistribute`. UI: each of the five panels now carries an "Optional house rule" chip with an explanatory title (new lang keys `SWSE.ActorUI.OptionalHouseRuleChip/Hint`). Evidence: `tests/vehicle-optional-rules-isolation.test.mjs`. Not exercised in live Foundry.

## Dispositions recorded (VC-08, UI-11/12/14/15/16/18, HOLOCOM-UX)
- See blockers VC-08, UI-11-18-SPEC, HOLOCOM-UX. No code changed; the register now carries the evidence for Sabacc layout, Pazaak drag-and-drop, VC-12/13.

## Pazaak rulings, F-ACT-002, S-09 (2026-11-29)
- Pazaak: owner rulings PZ-RD-001/002/003/009 implemented (918ab8d7c, bfe1bd4af) and recorded in the rules register with resolutions; earlier set-resolution corrections in d560bed32. PZ-RD-004..008 remain open.
- F-ACT-002 (ba9769a37): ActorEngine.moveEmbeddedDocuments now creates on the target before deleting from the source, with rollback; tests/actor-engine-move-embedded-atomic.test.mjs. F-STO-002 census recorded (no code change).
- S-09: Sabacc results banner shows winner, pots paid, each remaining hand's final standing and folded seats (offline test only).

## Pazaak AI strategy upgrade — Phase B (owner approved Phase B on 2026-11-29; later phases and the open policy questions not yet approved)
- Source: owner-supplied "SWSE Pazaak AI Strategy Upgrade Specification" (design proposal, marked NOT APPROVED until the owner authorizes). Its code claims AI-01/02/05/06/09 were re-verified against the repository before any change.
- Implemented (a51577baf): AI-01 turn parity — an automated seat now keeps the turn after its one side card (like a human) and chooses Stand or End Turn with the SAME threshold rule as before (no new strategy); a rejected automated action (e.g. a second side card) is recorded as a GM-only `ai-fallback` event and falls back to End Turn without consuming anything or spinning the loop; AI-10 — after the thinking delay the stored session is re-read and a stale AI action (cancel, forfeit, another committed action, different set/seat) is dropped without persisting over the newer state. Evidence: tests/pazaak-ai-turn-parity.test.mjs (0/40 flaky runs). A bug found by that test while writing it: a dropped stale action still let submitAction persist its older state; fixed in the same commit.
- NOT done / awaiting owner answers: gmControlled handling (AI-05), Force insight removal (AI-06), droid Force sensitivity (AI-07), thinking-delay UX, seeded RNG injection (AI-09), the redacted observation, opponent-aware evaluation, simulations and personality/difficulty calibration (Phases C-F). The AI still ignores its opponent (AI-02) and still reads `state.mainDeck[0]` for the Force nudge (AI-06); neither was touched.

## Hintaro AI upgrade (owner instruction 2026-11-29; plan: docs/audits/hintaro-ai-upgrade-plan.md)
- Implemented: `scripts/games/games/hintaro/hintaro-ai.js` — a pure module (frozen fair observation with no field for the special die or randomness; legal actions mirroring the engine's limits, no all-in; exact probability engine over the printed faces applying the SAME special-die face to every player in each scenario, seeded sampling above a budget; reroll chosen by expected pot share; pot-odds betting, deliberate Bet/Raise sizing, bankroll caution at Pro/Grandmaster; difficulty tiers built on the shared profile's `mistakeRate` (Medium+ mistakes only in weak spots); ten personalities adjusting margin, raise bias, bluff rate and caution; bounded seeded bluffing, never for Easy). `HintaroEngine.processAi` now consumes intents.
- Defects fixed with failing-first evidence: an unaffordable AI call no longer stalls the table (the AI drops, with a GM-only `ai-fallback` event if an intent is rejected); `gmControlled` seats are no longer acted for during betting (the reroll step already honoured it).
- Evidence: tests/hintaro-ai.test.mjs (observation fairness, legality, probability engine incl. shared cancellation, reroll/raise/bluff/pot-odds decisions, determinism, stall and GM-control through the engine, 100 whole rounds across every difficulty x personality); the benchmark in docs/audits/hintaro-ai-benchmark.md (modest gains, Hard/Pro not yet clearly above Medium).
- Not done: fold-equity modelling, multi-round bankroll planning, a Hintaro-specific opponent profile adapter (the shared Pazaak-named generator is still used), a GM interface for controlled seats (the AI only declines to act; the open `gmControlled` question is unchanged), HIN-RULE-16 socket seat-ownership proof, Foundry multiplayer validation.

## Template-helper integrity (found 2026-11-30 while triaging F-CLS-005)
- Defect found and fixed: `optionCardLabel` and `optionCardAria` were registered ONLY in `scripts/core/init.js`, which nothing imports (index.js says so; `system.json` esmodules = `index.js`). `templates/apps/progression-framework/partials/option-card-action.hbs` calls both and is included by at least ten progression work surfaces (species, feat, force power, force regimen, language, starship maneuver, ...), so in a live world those steps would hit "Missing helper". Fix: both helpers (plus `mul` and `roundPercent`, used by `templates/partials/suggestion-card.hbs`) now live in `index.js` `registerLegacyHandlebarsHelpers`; the contract test `tests/progression-suggestion-and-render-contracts.test.mjs` reads them from there.
- Not fixed, owner call needed on intended formats (no registration of these names exists anywhere): `formatDate` (gm-store-dashboard.hbs, stock-droid-provenance-panel.hbs), `humanize` (applications/droid/droid-customization.hbs), `percentage` (character summary hp-shield-wrapper.hbs, which nothing includes). Recommend a template-helper integrity test after those are decided.
- Not Foundry-tested: confirm in a live world that the Force Regimen, Species and Feat steps render.

## Pazaak AI phases C–F (owner approved 2026-11-30) — offline
- Implemented observation, rollout policy and facade integration (see `docs/audits/pazaak-ai-benchmark.md` for measured results, fairness audit, live-validation checklist). Tests: `tests/pazaak-ai-observation.test.mjs`, `tests/pazaak-ai-policy.test.mjs`; harness `tools/pazaak-ai-benchmark.mjs`.
- Not Foundry-tested. `houseEdge` has no effect on the policy path (product decision, not invented).
- RESUME POINT: after this commit is pushed and CI-green, do the F-MEN-005 ranking-stability tests (temporary bonuses, enhancements, missing derived data), then continue the backlog-elimination reconciliation.

## Operation Zero Backlog — progress journal (owner directive 2026-11-30; live Foundry testing moved to the post-merge phase)
- Queue: `docs/audits/v2-180-findings-queue.json` (180 findings, priority-ordered by authority chain). Post-merge acceptance items accumulate in `docs/audits/post-merge-foundry-acceptance-register.md`.
- Baseline: OPEN 141, PARTIALLY_COMPLETE_BLOCKED 28, OWNER_DECISION_REQUIRED 11. After batch 5 (head `9cab1115f`, CI green on `bbd66071c`): OPEN 124, PARTIAL 26, OWNER 11; OFFLINE_TESTED 53, IMPLEMENTED 37, VERIFIED_NO_CHANGE_NEEDED 23.
- Closed this operation: F-STO-006, F-GOV-005, F-HOL-007, F-ABL-004, F-ABL-005, F-ROL-001 (part), F-PRG-013, F-PRG-015, F-PRG-020, F-CLS-003, F-CLS-004, F-FRC-009, F-FRC-011, F-EQP-002, F-DRD-003, F-CUS-003 (part), F-CUS-004, F-CUS-008, F-SPC-003, F-MEN-010, F-UIS-004, F-CHT-001 (part), plus earlier F-GAL-008, F-SKL-003, F-VEH-010, F-ACT-008, F-EQP-008, F-SPC-004, F-FEA-011.
- RESUME POINT: queue priority 5-10 not yet worked: F-PRG-005 (remove unused legacy imports), F-PRG-021/023, F-FEA-010, F-FRC-004 (DSS owner API + 7 writers), F-FRC-007/008, F-TAL-001/006, F-CMB-006/009, F-NPC-001, F-DAT-001/003, F-SKL-001/002/005/006, F-UIS-005/006/009/011, F-INF-*, F-HRL-*, F-MIG-*, F-PAT-*, doc-link findings (F-ABL-009, F-CMB-012, F-PRG-022, F-STO-009, F-HRL-005, F-MIG-004). Then a second reconciliation pass over all 274 entries.
- Always run `node tools/architecture-census/tracker.mjs check` before pushing (CI enforces a commit on every OFFLINE_TESTED finding).

## Operation Zero Backlog — resume point (updated 2026-12-01)
- Pushed head after batch "F-ROL-005/F-CMB-011/docs" is recorded in git; every push since the policy change had CI verified on the exact commit (two pushes failed CI and were fixed in the next commit: combat-math SSOT guard path; pazaak legacy-heuristic test used an unpinned Math.random).
- Policy: live Foundry testing is post-merge; per-finding live checks accumulate in `docs/audits/post-merge-foundry-acceptance-register.md`.
- Local CI mirror: stage new files first (`git add -A`; the census scans tracked files), then run every workflow step (suite, syntax, ratchet, shell-mutation contract, canonical build checks, tracker check).
- NEXT: remaining non-owner OPEN findings are large extractions (F-ACT-013, F-ABL-008, F-CUS-007, F-DAT-003, F-EQP-007, F-FRC-007, F-HOL-001, F-PRG-007, F-ROL-004, F-UIS-008), patch-folding (F-FEA-002, F-FRC-008, F-TAL-006, F-PAT-003/004, F-PRG-001), perf hypotheses needing production data (F-ACT-011, F-GOV-004, F-HOL-008, F-STO-008, F-SPC-005, F-UIS-010/013), plus smaller items F-CLS-001/002, F-CMB-005, F-DAT-001, F-FEA-009/010, F-GAM-005, F-INF-006/008, F-PRG-021/023, F-X-006. Then the second reconciliation pass over all 274 entries and the three final reports.


## Operation Architectural Completion (owner-authorized implementation, 2026-12-01)

- `dbce650c6` planning foundation (22-package plan, generator, validator, module-disposition ledger) — CI green.
- `ab8e950a1` PKG-H3 layer ratchet (D-21, AD-011..AD-016 recorded) — CI green.
- `7bc15e568` PKG-E4 flag namespace convergence (D-4): F-ACT-009, F-PAT-005, F-INF-005 OFFLINE_TESTED; F-MIG-003 SUPERSEDED (D-22). Findings F-MEN-001, F-GAL-003, F-HOL-005, F-UIS-003 (nonmechanical-metadata exception classification/writer routing) remain open in PKG-E4.
- Work is performed in a detached worktree (`/tmp/wt`) and pushed with `git push origin HEAD:refactor/coordinated-backlog-completion`; the 11 preexisting staged files remain staged in the primary checkout (patch saved at `/tmp/staged11.patch`, sha256 9295cc90…) and are in no commit.
- Next: PKG-A1 (public-API inventory, plan-entry convergence), PKG-C1, PKG-C2, then D1/B1/E-wave per `docs/audits/v2-realignment-execution-proposal.md`.
