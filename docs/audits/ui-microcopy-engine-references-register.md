# UI Microcopy — player-facing references to internal engines / architecture (review register)

Design principle (owner, 2026-12-17): **hide the implementation, reveal the reasoning when it helps the player.** Mentors give advice; the system offers suggestions. Do not expose engine names.

This register is **proposal only**. Nothing here is changed by PR #1232 except the two approved labels in the next section. Rows overlap with Phase 1/2/3 registers where noted. Audience: P = player-visible, GM = GM/editor only, DIAG = diagnostic/error.

## Owner decisions applied in PR #1232 (lang values only; keys unchanged)
| Decision | Key | Before → After | Where |
|---|---|---|---|
| #72 | — | **Force Suite kept exactly**: no change | — |
| #92 | `SWSE.Progression.Talent.Tree.SuggestionEngine` | `Suggestion Engine` → `Suggestions` | `details-panel/talent-tree-details.hbs:40`: system-generated recommendation block (source `treeRecommendation.reason` in `talent-step.js`; **not mentor-attributed**) |
| #92 refinement | `SWSE.Progression.Talent.Tree.MentorReadTitle` | `{mentor}'s Read` → `{mentor}'s Advice` | same screen, line 27: the personalized mentor commentary (`mentorRead`). Keeps the mentor's name via the existing placeholder; revert if you wanted the literal generic `Mentor's Advice` |
`Mentor's Suggestions` (mentor-attributed recommendations) has no matching section on this screen, so it is unused so far. Candidates: the `Mentor Fit` badge (`…Tree.MentorFit`, line 8), `{count} mentor suggestion(s)` strings (`…MentorSuggestionOne/Many`). Not changed.
Remaining labels on that screen left as-is: `Build Read` (`…Tree.BuildRead`), `Mentor Fit`, `LeadingLegalTalent`.

## Register of other references (not changed)
| ID | Aud | Where | Current text | Note |
|---|---|---|---|---|
| ER-1 | P | `lang/en.json` `SWSE.Progression.Talent.Recommendation.NoLegalPicksReason` (shown in the same details block) | `…so it is not considered by the suggestion engine.` | Same screen as #92; recommend `…so it is not suggested.` |
| ER-2 | P | `templates/dialogs/welcome-dialog.hbs:78` | `They give the suggestion engine a sense of who the character is…` | Reasoning sentence is valuable; only the noun needs rewording |
| ER-3 | P | `…/steps/galactic-profile-review-work-surface.hbs:6, :41` | `what the rules engine still needs you to choose` / `The V2 compil…` | Line 41 is also #106 (Phase 3A) |
| ER-4 | P | `…/panels/action-economy-indicator.hbs:5` | `Live turn-state telemetry from the combat action engine.` | = NEW-1 of the Phase 1 register |
| ER-5 | P | `…/panels/resources-panel.hbs:5` | `Engine-owned combat telemetry and heroic resource pools.` | = NEW-2 |
| ER-6 | P | `…/panels/racial-ability-panel.hbs:7` | `Passive species features and inherent abilities applied by the actor engine.` | not previously registered |
| ER-7 | P | `templates/actors/npc/v2/partials/npc-concept-content.hbs:238` | `…statblock authority controls the source values…` | = #146 (Phase 3A) |
| ER-8 | P | `lang/en.json` `SWSE.ActorUI.ProgressionAuthority`, `StatblockAuthority`, `UsesLevelClassSpeciesProgressionAsTheMain` | `Progression authority:`, `Statblock authority:`, `…as the main authority for derived values.` | related to #144 (Phase 2 label already `Stat Sources`); check where each renders |
| ER-9 | P | `lang/en.json` `SWSE.ActorUI.CapitalSubsystemContextIsPendingThisPanelIs…` | `…reserved for the enhanced subsystem engine.` | vehicle sheet placeholder |
| ER-10 | P | `lang/en.json` `SWSE.ActorUI.EncounterTelemetryAppearsWhenThisNPCIsIn` | `Encounter telemetry appears when…` | developer vocabulary |
| ER-11 | P | `lang/en.json` `SWSE.ActorUI.AppendageStrikeDamageBeforeStrength…` | `…from roll pipeline` | check visibility (may be tooltip) |
| ER-12 | P | `…/games/surface-games-pazaak-table.hbs:251` and lang `ShellUI.OpponentDecks…` | `TransactionEngine ledger records remain the source of truth.` / `…existing Pazaak engine…` | = #209/#210 (Phase 3A) |
| ER-13 | P | `…/surface-progression.hbs:49`, `surface-chargen.hbs:48`, lang `ProgressionShellRenderedNoHTML…` | `Progression shell rendered no HTML. Check ProgressionSurfaceAdapter canonical render.` | **DIAG** error text; keep for GM/troubleshooting but not for players; needs a split |
| ER-14 | P | `lang/en.json` `SWSE.CharacterSheet.Tooltips.OpenAttributeStep` | `Open the progression engine on the attribute step` | = #207 (not live) |
| ER-15 | GM | `templates/apps/meta-tuning-config.hbs:3` | `Suggestion Engine Configuration` | GM tuning dialog; consistent term would be `Suggestion Settings` (needs approval) |
| ER-16 | GM | `templates/gm/suggestion-panel-content.hbs:5` and lang `Discovery.Tooltip.GMSuggestion.Body` | `…as the suggestion engine detects conditions.` / `Advisory insight from the suggestion engine.` | |
| ER-17 | GM | `templates/dialogs/entity/parts/body-item.hbs:111` | `…used by the equipment skill-use resolver and suggestion engine.` | item editor hint |
| ER-18 | GM | `…/unified-customization-workbench.hbs:7, :148`; `customization/partials/workbench-content.hbs:281` | `engine-authority`, `engine-validated`, `engine-authorized` | = NEW-7 |
| ER-19 | GM | `templates/apps/vehicle-import-wizard.hbs:107` | `…Vehicle Import Engine and ActorEngine update pathway.` | = NEW-6 |
| ER-20 | GM | `templates/apps/gm-store-dashboard.hbs:103` | `title="Resolve the pending sale through TransactionEngine."` | tooltip |
| ER-21 | GM | `templates/apps/gm-datapad/surfaces/trade.hbs:20`, `intel.hbs:325`, `store.hbs:19` | `…Messenger, TransactionEngine, and ActorEngine…` / `Credits use the Transaction Engine.` / `Transaction Engine authority` | trade.hbs:20 is #191; store.hbs:19 heading was kept in Phase 1 |
| ER-22 | GM | `templates/apps/gm-grant-dialog.hbs:7, :18` | `character ledger`, `GM/player ledger` | wording only |
| ER-23 | GM | `templates/dialogs/entity/parts/validation-panel.hbs:12` | `Save still uses the normal item sheet pipeline.` | |
| ER-24 | DIAG | `templates/shell/partials/shell-overlay-layer.hbs:165` | `vm.engineFindings` list with raw codes | diagnostic overlay; keep, confirm GM-only |
| ER-25 | — | `lang/en.json` `PlayerUI.CombatRoll.ForcePointDetail`, `CombatEnginePreview`, `ExecutionNote` | engine names | **no consumers** (dead keys) |
| ER-26 | P/GM | `lang/en.json` `Progression.Shell.TrainingMatrixSubtitle` | `…concept shell restoration pass` | element removed in Phase 1; key unused |

Mentor-dialogue strings that contain the word "authority" are in-fiction mentor speech and are not implementation references.

Priority suggestion: ER-1 and ER-2 (same recommendation experience as #92), then ER-3–ER-7, then GM-facing items.
