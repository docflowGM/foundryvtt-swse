# Architecture changes since the previous published snapshot

Previous source tree `41693f404d05fe0e…` → `1310029906039b2e…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 18 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 27 / 0 |
| Doctor findings new / resolved | 3 / 7 |

## Files added

- `docs/audits/chargen-completion-guard.md`
- `scripts/engine/progression/utils/chargen-completion.js`
- `scripts/engine/progression/utils/chargen-reconciliation.js`
- `tests/chargen-completion-guard.test.mjs`
- `tests/fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/mentor-survey/release-manifest.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/engine/progression/utils/force-suite-resolution.js`
- `scripts/mentor/mentor-survey-v2/content-store.js`
- `scripts/mentor/mentor-survey-v2/contract.js`
- `scripts/mentor/mentor-survey-v2/finalization.js`
- `scripts/mentor/mentor-survey-v2/intent-ledger.js`
- `scripts/mentor/mentor-survey-v2/resolvers/l1.js`
- `scripts/mentor/mentor-survey-v2/survey-controller.js`
- `templates/apps/progression-framework/steps/feat-work-surface.hbs`
- `tests/mentor-survey-l1.test.mjs`
- `tests/mentor-survey-q6-evidence-identity.test.mjs`
- `tests/mentor-survey-shared-q6.test.mjs`

## Dependency edges added

- `docs/audits/chargen-completion-guard.md -> tests/fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json [source-string-reference]`
- `scripts/apps/progression-framework/levelup-shell.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/progression-entry.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/apps/progression-framework/shell/active-step-computer.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/class-resolution.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/nonheroic-class-model.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-shell.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/engine/progression/utils/chargen-reconciliation.js -> docs/audits/chargen-completion-guard.md [source-string-reference]`
- `scripts/engine/progression/utils/chargen-reconciliation.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/engine/progression/utils/chargen-reconciliation.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/ui/shell/ShellHost.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/ui/shell/ShellSurfaceRegistry.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `templates/apps/progression-framework/steps/feat-work-surface.hbs -> scripts/apps/progression-framework/steps/feat-step.js [ui-action-candidate:action:retry-feat-hydration]`
- `tests/chargen-completion-guard.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/chargen-completion-guard.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/chargen-completion-guard.test.mjs -> scripts/engine/progression/utils/chargen-completion.js [import:dynamic]`
- `tests/chargen-completion-guard.test.mjs -> scripts/engine/progression/utils/chargen-completion.js [test-import]`
- `tests/chargen-completion-guard.test.mjs -> scripts/engine/progression/utils/chargen-reconciliation.js [import:dynamic]`
- `tests/chargen-completion-guard.test.mjs -> scripts/engine/progression/utils/chargen-reconciliation.js [test-import]`
- `tests/chargen-completion-guard.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/chargen-completion-guard.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/chargen-completion-guard.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/chargen-completion-guard.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`
- `tests/chargen-completion-guard.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/chargen-completion-guard.test.mjs -> tests/helpers/session-harness.mjs [test-import]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/apps/progression-framework/shell/progression-finalizer.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-legality-gate.js`
- `ORPHAN_CANDIDATE scripts/engine/progression/utils/chargen-reconciliation.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/utils/chargen-completion.js`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/apps/progression-framework/levelup-shell.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`
- `IMPORT_OUTSIDE_GRAPH scripts/apps/progression-framework/progression-entry.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`
- `IMPORT_OUTSIDE_GRAPH scripts/apps/progression-framework/shell/progression-finalizer.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`
- `IMPORT_OUTSIDE_GRAPH scripts/apps/progression-framework/shell/progression-shell.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-like-sheet.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/shell/ShellHost.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/shell/ShellSurfaceRegistry.js /systems/foundryvtt-swse/scripts/engine/progression/utils/chargen-completion.js`

