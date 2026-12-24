# Architecture changes since the previous published snapshot

Previous source tree `e82dc452ad342f33…` → `6eae1d87a472e847…`

| Change | Count |
|---|---:|
| Files added | 37 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 162 / 0 |
| Doctor findings new / resolved | 0 / 1 |

## Files added

- `docs/audits/functional-coverage/context-specific-transaction-gaps.md`
- `docs/audits/functional-coverage/contextual-entry-point-registry.json`
- `docs/audits/functional-coverage/contextual-journey-matrix.md`
- `docs/audits/functional-coverage/contextual-live-test-checklist.md`
- `docs/audits/functional-coverage/cross-application-context-integrity.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/investigation-summary.md`
- `docs/audits/functional-coverage/lifecycle-certification-matrix.md`
- `docs/audits/functional-coverage/lifecycle-certification-summary.md`
- `docs/audits/functional-coverage/lifecycle-cross-system-map.md`
- `docs/audits/functional-coverage/lifecycle-defects.md`
- `docs/audits/functional-coverage/lifecycle-live-test-plan.md`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/force.md`
- `docs/audits/functional-coverage/lifecycle-traces/games.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/functional-coverage/player-journey-completion-matrix.md`
- `docs/audits/functional-coverage/player-journey-cross-system-gaps.md`
- `docs/audits/functional-coverage/player-journey-executive-summary.md`
- `docs/audits/functional-coverage/player-journey-live-test-plan.md`
- `docs/audits/functional-coverage/player-journey-registry.json`
- `docs/audits/functional-coverage/player-journey-transaction-audit.md`
- `tools/functional-coverage/audit-reports.mjs`
- `tools/functional-coverage/certification.mjs`
- `tools/functional-coverage/entry-points.mjs`
- `tools/functional-coverage/findings-phase3.mjs`
- `tools/functional-coverage/journeys.mjs`

## Files modified

- `docs/audits/functional-coverage/README.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/testing/live-ui-regression-matrix.md`
- `tools/functional-coverage/findings.mjs`

## Directories added

- `docs/audits/functional-coverage/lifecycle-traces/`

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-defects.md -> packs/combat-actions.db [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> packs/droids.db [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/apps/gm-datapad/surfaces/store/transactions-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/apps/gm-store-dashboard.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/apps/theme-picker-dialog.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-defects.md -> templates/shell/partials/surface-messenger.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-live-test-plan.md -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/actors/character/v2-concept/partials/tabs/abilities-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/action-footer.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/details-panel/background-details.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/details-panel/class-details.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/details-panel/language-details.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/details-panel/species-details.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/details-panel/summary-business-details.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/dialogs/background-choice-dialog.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/dialogs/custom-language-dialog.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/dialogs/custom-planet-background-dialog.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/dialogs/recovery-session-dialog.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/splash.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/background-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/droid-builder-details.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/droid-builder-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/final-droid-configuration-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/galactic-profile-review-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/intro-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/mentor-survey-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/nonheroic-starting-feats-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/skills-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/species-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md -> templates/apps/progression-framework/steps/summary-work-surface.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/action-economy-strip.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/combat-action-library.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/combat-attacks-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/combat-features-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/combat-status-compact.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/character/v2-concept/partials/panels/second-wind-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/droid/v2/partials/droid-systems-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/actors/shared/partials/current-conditions-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md -> templates/chat/holo-roll.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/gm-datapad/surfaces/approvals/queue.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/gm-datapad/surfaces/store/approvals-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/gm-datapad/surfaces/store/transactions-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/gm-datapad/surfaces/trade/economy-repair.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/gm-store-dashboard.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md -> templates/actors/droid/v2/partials/droid-systems-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md -> templates/apps/customization/partials/customization-bay-content.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md -> templates/apps/customization/partials/workbench-content.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md -> templates/actors/character/v2-concept/partials/panels/combat-attacks-panel.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md -> templates/actors/character/v2-concept/partials/tabs/force-tab.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md -> templates/actors/character/v2-concept/partials/tabs/gear-tab.hbs [source-string-reference]`
- … 102 more

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/build.mjs ./audit-reports.mjs`

