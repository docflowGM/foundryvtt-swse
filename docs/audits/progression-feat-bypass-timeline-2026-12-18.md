# P0 Feat Step Bypass — 2026-12-18 live trace and repair

## Reproduction evidence

Source: owner-provided Foundry console export, `Pasted text(20261218-010232).txt` (fresh Soldier chargen).

- FeatRegistry loaded **353** records.
- `[FEAT STEP TRACE] STEP_ENTER_START` showed `general-feat` / `heroic`.
- `LEGAL_FEATS_RESULT` returned **90** legal choices, **353** total, `noChoicesAvailable:false`.
- `Render #121`, `#122`, and `#124` were on `general-feat` while `renderDetailsPanel` logged `DETAILS_EMPTY` (`focusedFeatId:null`). These details-rail logs alone do *not* prove that the legal catalog was empty.
- `SuggestionEngineCoordinator` later returned **69** legal / **36** ranked suggestions.
- A second checkpoint save for `skills` preceded `Render #125` on `class-talent`, **before** the delayed feat `GROUPING_COMPLETE` event.
- No required General Feat was selected; the run still reached successful finalization in the pre-fix build.

This does **not** indicate that the 353 canonical feat records were missing. It is a race plus a UI readiness coupling.

## Independent causes

1. **Navigation:** Before PR #1246, `_onNextStep` had no single-flight transition guard. `_activateStepBase` changed the current step ID before async `onStepEnter` settled. A second manual/automatic Next request could evaluate unhydrated values and advance to Class Talent.
2. **Browser readiness:** FeatStep awaited `_getSuggestedFeats` **before** `_refreshGroupedFeats`, choosing an active category, setting default focus, or marking the legal feat catalog ready. Even when 90 legal feats were known, the workspace stayed in its pre-grouped state while advisory work ran.
3. **Finalization:** Before PR #1246, finalization did not independently validate required general-feat entitlements.

## Remediation stack

- PR #1246: navigation-wide single-flight, hydration-state gating, no waiver on catalog failure, finalizer legality gate.
- PR #1247: `_hydrateStep` now groups the 90 **legal feats first**, sets the browser category/focus, and marks canonical hydration ready without awaiting recommendations. The existing suggestion service still runs, but only advisory cards/badges update later.
- Late advisory responses are discarded when their entry token is stale or when the active step has changed. Updating suggestions preserves the category being browsed and doesn't trigger a structural rerender.
- The suggestion **engine itself** and Mentor Survey release/behavior are untouched, since they are being developed separately.

## Regressions

`tests/progression-mandatory-step-lifecycle.test.mjs` now additionally covers:

- A required General Feat selection with 90 legal records becomes ready and grouped even while the suggestion promise remains unresolved.
- Slow suggestions do not allow mandatory Next to succeed with zero selected feats.
- Stale results from an earlier step entry cannot replace current suggestions.
- Suggestion failures do not convert a ready feat catalog into a failed/skippable step.

## Outstanding verification

- Run rolling CI and architecture/check guards on the final PR head.
- Reproduce the exact Soldier navigation in live Foundry with intentionally slow suggestions and repeated Next.
- Confirm feats are visually present before suggestions resolve, selection commits once, backtracking remains sound, and finalization refuses incomplete builds.
- Verify normal fast suggestions populate without moving the player's chosen category/focus.

The code review and original trace establish the original failure path. **The new behavior is not yet Foundry-tested.**
