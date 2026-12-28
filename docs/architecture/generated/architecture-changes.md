# Architecture changes since the previous published snapshot

Previous source tree `d77a7af9f8b15c04…` → `ab2c42775c48bb98…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 48 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `data/audits/template-helper-collisions-baseline.json`
- `data/audits/undefined-names-baseline.json`
- `tests/wp01-dead-references-sweep.test.mjs`
- `tools/check-template-helpers.mjs`
- `tools/check-undefined-names.mjs`

## Files modified

- `.github/workflows/rolling-system-validation.yml`
- `data/audits/phase-5c-authority-classification.json`
- `docs/audits/phase-5c-authority-classification.md`
- `helpers/handlebars/utility-helpers.js`
- `scripts/ui/shell/gm/controllers/GMStoreControlSurfaceController.js`
- `templates/apps/custom-roll/custom-roll-dialog.hbs`
- `templates/apps/gm-datapad/surfaces/store/transactions-tab.hbs`
- `templates/apps/gm-store-dashboard.hbs`
- `templates/chat/combat-banner.hbs`
- `templates/chat/combat-status-card.hbs`

## Dependency edges added

- `.github/workflows/rolling-system-validation.yml -> data/audits/undefined-names-baseline.json [source-string-reference]`
- `data/audits/phase-5c-authority-classification.json -> data/audits/template-helper-collisions-baseline.json [source-string-reference]`
- `data/audits/phase-5c-authority-classification.json -> data/audits/undefined-names-baseline.json [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/actors/character/v2/partials/defense-breakdown-tooltip.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/custom-roll/custom-roll-dialog.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/customization/partials/customization-bay-content.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/customization/partials/workbench-content.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/force-alchemy/force-alchemy-workbench.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/gm-datapad/surfaces/locations.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/gm-debug-panel.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/houserules/houserules-config.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/details-panel/empty-state.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/details-panel/medical-secret-details.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/details-panel/skill-details.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/partials/option-card-action.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/steps/attribute-work-surface.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/steps/follower-template-work-surface.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/steps/galactic-profile-archetype-work-surface.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/steps/share-talent-work-surface.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/progression-framework/utility-bar.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/apps/skill-modifier-breakdown.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/dialogs/entity/entity-create-browser.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/dialogs/swse-generic-dialog.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/gm/suggestion-panel-content.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/partials/actor/persistent-header.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/partials/suggestion-card.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/shell/partials/concept/empty-state.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/shell/partials/concept/metric-strip.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/shell/partials/concept/surface-header.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/shell/partials/surface-atlas.hbs [source-string-reference]`
- `data/audits/template-helper-collisions-baseline.json -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `tests/wp01-dead-references-sweep.test.mjs -> helpers/handlebars/utility-helpers.js [import:dynamic]`
- `tests/wp01-dead-references-sweep.test.mjs -> helpers/handlebars/utility-helpers.js [test-import]`
- `tests/wp01-dead-references-sweep.test.mjs -> scripts/ui/shell/gm/controllers/GMStoreControlSurfaceController.js [import:dynamic]`
- `tests/wp01-dead-references-sweep.test.mjs -> scripts/ui/shell/gm/controllers/GMStoreControlSurfaceController.js [test-import]`
- `tests/wp01-dead-references-sweep.test.mjs -> templates/apps/custom-roll/custom-roll-dialog.hbs [source-string-reference]`
- `tests/wp01-dead-references-sweep.test.mjs -> templates/chat/combat-banner.hbs [source-string-reference]`
- `tests/wp01-dead-references-sweep.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp01-dead-references-sweep.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp01-dead-references-sweep.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp01-dead-references-sweep.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tools/check-template-helpers.mjs -> templates/actors/character/v2/partials/summary/hp-shield-wrapper.hbs [source-string-reference]`
- `tools/check-template-helpers.mjs -> templates/applications/droid/droid-customization.hbs [source-string-reference]`
- `tools/check-template-helpers.mjs -> templates/apps/modifier-inspector.hbs [source-string-reference]`
- `tools/check-template-helpers.mjs -> templates/apps/progression-framework/steps/near-human-work-surface.hbs [source-string-reference]`
- `tools/check-template-helpers.mjs -> templates/partials/chargen/near-human.hbs [source-string-reference]`
- `tools/check-template-helpers.mjs -> templates/partials/skill-row-static.hbs [source-string-reference]`

