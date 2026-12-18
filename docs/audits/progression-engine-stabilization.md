# Progression Engine Stabilization (P0) — implementation record

Branch `claude/progression-engine-stabilization`, based on `claude/chargen-completion-guard` (PR #1243) because both touch the finalizer and shell.
Coordination: the Level-1/Level-up routing + completion invariants live in #1243 (unchanged here); the Galactic Profile soft-lock lives in #1242
(unchanged here — profile-applied sessions pass through the same finalizer gate below, so deferred profile choices are enforced, not waived).

## P0-A — mandatory step bypass (root causes, from source)
1. `ProgressionShell._onNextStep` had **no single-flight guard** (`isProcessing` is only set during finalization).
2. `_activateStepBase` moves `currentStepIndex` to the destination **before** `await plugin.onStepEnter()` finishes. A second Next/auto-advance in that window
   evaluates the destination's `getBlockingIssues()` against its un-hydrated defaults (`_requiredFeatCount` 0 / no selection) -> passes -> General Feat skipped.
3. `FeatStep` turned **any failure into "no choices"**: a thrown legal-feat lookup (`legalFeats = []`), an empty registry (`_catalogUnavailable`) and the
   "Show all" fallback all set `_noChoicesAvailable = true`, which makes the step valid/skippable. A required feat could be waived by a failed lookup.
4. Stale async: nothing invalidated a superseded `onStepEnter`.

**Fix:** shell single-flight (`_beginNavigation`, rejects duplicate Next/Back, refuses while `_stepHydrating`); auto-advance refuses during hydration;
shell blocks Next unless the plugin's `getHydrationState().state === 'ready'`; `FeatStep` has an explicit `idle|loading|ready|failed` state, a stale-`onStepEnter`
token, `retryHydration()` + a Retry button, and READY-with-zero-legal is **not** a waiver for a required chargen general feat. Suggestions can no longer hide the legal pool.

## P0-B — finalizer accepted an incomplete character
`_validateReadiness` (chargen) only checked class, attributes and credits. New `engine/progression/utils/chargen-legality-gate.js` (pure) +
`ProgressionFinalizer._assessChargenEntitlements` run before any compile/apply: class resolves, species present (droids exempt), General Feat count
(`getChargenGeneralFeatCount`, separate from the class starting feat), class starting feat and class talent (via ActiveStepComputer applicability + `countClassFeatureChoicesAtLevel`),
duplicate feat/talent, unverifiable entitlements (refused, never assumed). Refusal returns `{success:false, committed:false, chargenIncomplete:true, firstStepId}`; the shell navigates the player to the unfinished step. Nothing is mutated.

## Force resolution
`force-suite-resolution.js`: a resolver that ran and found zero entitlements is a valid result (debug log); only "no data" warns, once per session+class.

## Level 1 Mentor Survey alpha
New release state `alpha` (manifest): the five foundation L1 scopes play their draft text. Answers are PREVIEW-provenance on `releaseChannel: 'alpha'`,
excluded from survey influence (`activeSurveyEvents`), so no uncertified tag/weight is fabricated. Multiclass/prestige stay withheld. Three tests that pinned "all withheld" were updated for this explicit owner authorization.

## Talent trees (offline)
`tests/talent-foundation-tree-data-integrity.test.mjs`: all five foundation classes' tree bindings (three forms agree), every tree non-empty, every claimed talent resolves; Mercenary has 5/5. The live
"hydration incomplete" / "no allowed trees" warnings are therefore runtime ordering (registry readiness), **not source data** — not reproducible offline; see follow-ups.

## Not done in this pass (honest scope)
- Talent picker runtime readiness states + retry UI (same pattern as FeatStep) — NOT implemented; blocked-with-error behaviour for the talent step is unverified.
- Force: Soldier-with-Force-Training entitlement test and a `forcePowers > entitlement` finalizer check — not added.
- Trained-skill **minimum**: see PG-RD-001; only the upper bound is enforceable without a ruling, and the finalizer does not yet pass `skillAllowance` (avoids false refusals).
- Performance measurements (render/hydration/grouping costs) — not measured; no live runtime.
- Attribute-step regression: this clone is shallow (493 commits) so the November design cannot be diffed. Current template has the Lock control (`attribute-lock`) and an `attr-method-btn` tab row
  rather than four method cards; recommended follow-up: restore from the November commit once history is available. No cosmetic change made.
- Live Foundry v13/v14 verification: NOT run.
