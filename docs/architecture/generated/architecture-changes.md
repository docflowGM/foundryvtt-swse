# Architecture changes since the previous published snapshot

Previous source tree `943a64f7273f4080…` → `11e1d55745bc9f9c…`

| Change | Count |
|---|---:|
| Files added | 25 |
| Files removed | 0 |
| Files modified | 70 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 126 / 0 |
| Doctor findings new / resolved | 7 / 2 |

## Files added

- `.github/workflows/swse-ci-failure-triage.yml`
- `docs/audits/SWSE_Galactic_Profiles_v3_Softlock_Repair.md`
- `docs/audits/chargen-completion-guard.md`
- `docs/audits/galactic-profiles-v3-audit-scripts/pre-repair-status.json`
- `docs/audits/progression-engine-stabilization.md`
- `docs/audits/progression-feat-bypass-timeline-2026-12-18.md`
- `docs/audits/proposals/combat-declared-status-amendment-review-2026-12-18.md`
- `docs/audits/proposals/combat-declared-status-attack-consumption.md`
- `docs/audits/proposals/combat-declared-status-attack-consumption.patch`
- `scripts/engine/progression/profile/galactic-profile-diagnostics.js`
- `scripts/engine/progression/utils/chargen-completion.js`
- `scripts/engine/progression/utils/chargen-legality-gate.js`
- `scripts/engine/progression/utils/chargen-reconciliation.js`
- `tests/chargen-completion-guard.test.mjs`
- `tests/chargen-legality-gate.test.mjs`
- `tests/combat-declared-status-attack-resolution.test.mjs`
- `tests/fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json`
- `tests/galactic-profile-softlock-repair.test.mjs`
- `tests/mentor-aurebesh-stable-reveal.test.mjs`
- `tests/mentor-survey-l1-alpha-release.test.mjs`
- `tests/progression-mandatory-step-lifecycle.test.mjs`
- `tests/progression-talent-hydration-guard.test.mjs`
- `tests/store-catalog-foundry-index-identity.test.mjs`
- `tests/store-catalog-required-packs-and-refresh.test.mjs`
- `tests/talent-foundation-tree-data-integrity.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `data/mentor-survey/release-manifest.json`
- `docs/audits/SWSE_Galactic_Profiles_v3_Certification_Matrix.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/levelup-shell.js`
- `scripts/apps/progression-framework/progression-entry.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/apps/progression-framework/steps/galactic-profile-step.js`
- `scripts/apps/progression-framework/steps/intro-step.js`
- `scripts/apps/progression-framework/steps/talent-step.js`
- `scripts/apps/store/store-main.js`
- `scripts/apps/store/store-shared.js`
- `scripts/combat/combat-status.js`
- `scripts/combat/rolls/attacks.js`
- `scripts/engine/combat/class-command-cover.js`
- `scripts/engine/progression/profile/galactic-profile-apply.js`
- `scripts/engine/progression/profile/galactic-profile-compiler.js`
- `scripts/engine/progression/profile/galactic-profile-service.js`
- `scripts/engine/progression/utils/force-suite-resolution.js`
- `scripts/engine/store/store-catalog.js`
- `scripts/mentor/mentor-survey-v2/content-store.js`
- `scripts/mentor/mentor-survey-v2/contract.js`
- `scripts/mentor/mentor-survey-v2/finalization.js`
- `scripts/mentor/mentor-survey-v2/intent-ledger.js`
- `scripts/mentor/mentor-survey-v2/resolvers/l1.js`
- `scripts/mentor/mentor-survey-v2/survey-controller.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/ui/dialogue/aurebesh-translator.js`
- `scripts/ui/dialogue/dialogue-effects.css`
- `scripts/ui/shell/ShellHost.js`
- `scripts/ui/shell/ShellSurfaceRegistry.js`
- `scripts/ui/shell/StoreSurfaceController.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `styles/progression-framework/steps/intro.css`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs`
- `templates/actors/character/v2/partials/combat-status-panel.hbs`
- `templates/actors/character/v2/partials/effective-defenses-panel.hbs`
- `templates/apps/progression-framework/steps/feat-work-surface.hbs`
- `templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs`
- `templates/apps/progression-framework/steps/galactic-profile-review-work-surface.hbs`
- `templates/apps/progression-framework/steps/talent-tree-browser.hbs`
- `templates/apps/store/store-card-grid.hbs`
- `templates/shell/partials/surface-store.hbs`
- `tests/class-command-cover.test.mjs`
- `tests/class-realignment-iv-wave-b-target-observation.test.mjs`
- `tests/galactic-profile-compiler.test.mjs`
- `tests/galactic-profile-end-to-end.test.mjs`
- `tests/galactic-profile-gallery-ux.test.mjs`
- `tests/galactic-profile-service-integration.test.mjs`
- `tests/galactic-profile-session-apply.test.mjs`
- `tests/galactic-profile-step.test.mjs`
- `tests/mentor-recommendation-architecture.test.mjs`
- … 10 more

## Directories added

- `docs/audits/proposals/`

## Dependency edges added

- `.github/workflows/swse-ci-failure-triage.yml -> docs/audits/h1-module-disposition-review.md [source-string-reference]`
- `docs/audits/chargen-completion-guard.md -> tests/fixtures/actor-NsbuP2T9X6CHKyom.reconstructed.json [source-string-reference]`
- `docs/audits/proposals/combat-declared-status-amendment-review-2026-12-18.md -> docs/audits/proposals/combat-declared-status-attack-consumption.patch [source-string-reference]`
- `scripts/apps/progression-framework/levelup-shell.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/progression-entry.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/progression-entry.js -> scripts/engine/progression/utils/chargen-reconciliation.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/apps/progression-framework/shell/active-step-computer.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/chargen-legality-gate.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/class-resolution.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-finalizer.js -> scripts/engine/progression/utils/nonheroic-class-model.js [import:dynamic]`
- `scripts/apps/progression-framework/shell/progression-shell.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/apps/progression-framework/steps/galactic-profile-step.js -> scripts/engine/progression/profile/galactic-profile-diagnostics.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `scripts/engine/progression/profile/galactic-profile-diagnostics.js -> scripts/utils/logger.js [import:static]`
- `scripts/engine/progression/profile/galactic-profile-service.js -> scripts/engine/progression/profile/galactic-profile-diagnostics.js [import:static]`
- `scripts/engine/progression/utils/chargen-legality-gate.js -> scripts/engine/progression/feats/chargen-feat-entitlement.js [import:static]`
- `scripts/engine/progression/utils/chargen-legality-gate.js -> scripts/engine/progression/utils/levelup-event-context.js [import:static]`
- `scripts/engine/progression/utils/chargen-reconciliation.js -> docs/audits/chargen-completion-guard.md [source-string-reference]`
- `scripts/engine/progression/utils/chargen-reconciliation.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/engine/progression/utils/chargen-reconciliation.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/combat/class-command-cover.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/ui/shell/ShellHost.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/ui/shell/ShellSurfaceRegistry.js -> scripts/engine/progression/utils/chargen-completion.js [import:static]`
- `scripts/ui/shell/StoreSurfaceService.js -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:swse-combat-command-cover-allies]`
- `templates/actors/character/v2/partials/combat-status-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:swse-combat-command-cover-allies]`
- `templates/apps/progression-framework/steps/feat-work-surface.hbs -> scripts/apps/progression-framework/steps/feat-step.js [ui-action-candidate:action:retry-feat-hydration]`
- `templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs -> scripts/apps/progression-framework/steps/galactic-profile-step.js [ui-action-candidate:action:profile-back-to-setup]`
- `templates/apps/progression-framework/steps/talent-tree-browser.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:retry-talent-hydration]`
- `templates/apps/progression-framework/steps/talent-tree-browser.hbs -> scripts/apps/progression-framework/steps/talent-step.js [ui-action-candidate:action:retry-talent-tree]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:standalone-store-retry]`
- `templates/shell/partials/surface-store.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:store-retry]`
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
- `tests/chargen-legality-gate.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/chargen-legality-gate.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/chargen-legality-gate.test.mjs -> scripts/engine/progression/utils/chargen-legality-gate.js [import:dynamic]`
- `tests/chargen-legality-gate.test.mjs -> scripts/engine/progression/utils/chargen-legality-gate.js [test-import]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/chargen-legality-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/combat-declared-status-attack-resolution.test.mjs -> docs/audits/proposals/combat-declared-status-attack-consumption.patch [source-string-reference]`
- `tests/combat-declared-status-attack-resolution.test.mjs -> scripts/combat/combat-status.js [import:dynamic]`
- `tests/combat-declared-status-attack-resolution.test.mjs -> scripts/combat/combat-status.js [test-import]`
- `tests/combat-declared-status-attack-resolution.test.mjs -> scripts/combat/rolls/attacks.js [import:dynamic]`
- `tests/combat-declared-status-attack-resolution.test.mjs -> scripts/combat/rolls/attacks.js [test-import]`
- `tests/combat-declared-status-attack-resolution.test.mjs -> scripts/utils/schema-adapters.js [import:dynamic]`
- … 66 more

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-aurebesh-stable-reveal.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-l1-alpha-release.test.mjs`
- `UNUSED_EXPORT_CANDIDATE scripts/apps/progression-framework/steps/galactic-profile-step.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/profile/galactic-profile-diagnostics.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/profile/galactic-profile-service.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/utils/chargen-completion.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/progression/utils/chargen-legality-gate.js`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/progression-card-select-actions.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/progression-completion-reader.test.mjs`

