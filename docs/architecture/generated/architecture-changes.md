# Architecture changes since the previous published snapshot

Previous source tree `2d3687a6f5b37331…` → `acf5cc3295b88c96…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 31 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 16 / 3 |
| Doctor findings new / resolved | 1 / 1 |

## Files added

- `tests/shell-wp10-single-wiring-authority.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/module-disposition-ledger.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/infrastructure/hooks/directory-hooks.js`
- `scripts/infrastructure/hooks/ui-hooks.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/ui/shell/MentorSurfaceService.js`
- `scripts/ui/shell/ShellHost.js`
- `styles/sheets/v2-concept-sheet.css`
- `system.json`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs`
- `templates/actors/droid/v2/partials/droid-build-status-card.hbs`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs`
- `templates/shell/partials/surface-mentor.hbs`
- `tests/holonet-home-feed-integration.test.mjs`
- `tests/mentor-hologram-contract.test.mjs`
- `tools/architecture-census/h1-module-review.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/infrastructure/hooks/directory-hooks.js -> scripts/infrastructure/hooks/hooks-registry.js [import:static]`
- `scripts/infrastructure/hooks/ui-hooks.js -> scripts/infrastructure/hooks/directory-hooks.js [import:static]`
- `system.json -> styles/ui/directory-buttons.css [source-string-reference]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/apps/progression-framework/steps/language-step.js [ui-action-candidate:action:add-language]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/apps/progression-framework/steps/language-step.js [ui-action-candidate:action:remove-language]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:add-language]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:remove-language]`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [source-string-reference]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/sheets/v2/actor-sheet-base.js [import:dynamic]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/sheets/v2/actor-sheet-base.js [test-import]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/ui/shell/ShellHost.js [import:dynamic]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> scripts/ui/shell/ShellHost.js [test-import]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/shell-wp10-single-wiring-authority.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/ui/shell/ShellHost.js -> scripts/engine/core/CommandBus.js [import:dynamic]`
- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/StoreSurfaceController.js [import:dynamic]`
- `templates/apps/upgrade/partials/upgrade-footer.hbs -> scripts/ui/shell/ShellHost.js [ui-action-candidate:action:finalize-upgrades]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/actor-sheet-base.js /systems/foundryvtt-swse/scripts/ui/shell/surface-route-patches.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/infrastructure/hooks/directory-hooks.js`

