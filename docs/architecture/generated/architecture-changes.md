# Architecture changes since the previous published snapshot

Previous source tree `25c613ed684e8b54…` → `12427c63cdfc854c…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 16 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 20 / 0 |
| Doctor findings new / resolved | 0 / 1 |

## Files added

- `scripts/ui/shell/surface-route-patches.js`
- `tests/shell-mentor-and-directory-controls.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/module-disposition-ledger.json`
- `docs/audits/h1-module-disposition-review.md`
- `scripts/infrastructure/hooks/directory-hooks.js`
- `scripts/infrastructure/hooks/ui-hooks.js`
- `scripts/sheets/v2/actor-sheet-base.js`
- `scripts/ui/shell/MentorSurfaceService.js`
- `styles/sheets/v2-concept-sheet.css`
- `system.json`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs`
- `templates/actors/droid/v2/partials/droid-build-status-card.hbs`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs`
- `templates/shell/partials/surface-mentor.hbs`
- `tests/galactic-profile-cutover.test.mjs`
- `tools/architecture-census/h1-module-review.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/infrastructure/hooks/directory-hooks.js -> scripts/infrastructure/hooks/hooks-registry.js [import:static]`
- `scripts/infrastructure/hooks/ui-hooks.js -> scripts/infrastructure/hooks/directory-hooks.js [import:static]`
- `scripts/sheets/v2/actor-sheet-base.js -> scripts/ui/shell/surface-route-patches.js [import:static]`
- `system.json -> styles/ui/directory-buttons.css [source-string-reference]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/apps/progression-framework/steps/language-step.js [ui-action-candidate:action:add-language]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/apps/progression-framework/steps/language-step.js [ui-action-candidate:action:remove-language]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:add-language]`
- `templates/actors/character/v2-concept/partials/panels/languages-panel.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:remove-language]`
- `templates/actors/droid/v2/partials/droid-systems-panel.hbs -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [source-string-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> scripts/ui/shell/surface-route-patches.js [import:dynamic]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> scripts/ui/shell/surface-route-patches.js [test-import]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> styles/ui/directory-buttons.css [source-string-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/actors/character/v2-concept/partials/panels/languages-panel.hbs [source-string-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/actors/character/v2-concept/partials/panels/languages-panel.hbs [template-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [source-string-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/actors/droid/v2/partials/droid-build-status-card.hbs [template-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/actors/droid/v2/partials/droid-systems-panel.hbs [source-string-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/actors/droid/v2/partials/droid-systems-panel.hbs [template-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/shell/partials/surface-mentor.hbs [source-string-reference]`
- `tests/shell-mentor-and-directory-controls.test.mjs -> templates/shell/partials/surface-mentor.hbs [template-reference]`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/infrastructure/hooks/directory-hooks.js`

