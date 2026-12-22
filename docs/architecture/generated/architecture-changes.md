# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `4723f2cbe1adf97b…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 15 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/apps/progression-framework/shell/shell-modal-controller.js`
- `tests/progression-presentation-fixes.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`
- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/steps/mentor-survey-step.js`
- `scripts/sheets/v2/character-sheet/resource-editor.js`
- `styles/progression-framework/progression-shell.css`
- `styles/progression-framework/steps/mentor-survey-step.css`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `templates/actors/npc/v2/partials/npc-header-dossier.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs`
- `tests/mentor-survey-step.test.mjs`

## Dependency edges added

- `scripts/apps/progression-framework/shell/progression-shell.js -> scripts/apps/progression-framework/shell/shell-modal-controller.js [import:static]`
- `tests/progression-presentation-fixes.test.mjs -> scripts/apps/progression-framework/shell/shell-modal-controller.js [import:dynamic]`
- `tests/progression-presentation-fixes.test.mjs -> scripts/apps/progression-framework/shell/shell-modal-controller.js [test-import]`
- `tests/progression-presentation-fixes.test.mjs -> scripts/sheets/v2/character-sheet/resource-editor.js [import:dynamic]`
- `tests/progression-presentation-fixes.test.mjs -> scripts/sheets/v2/character-sheet/resource-editor.js [test-import]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [source-string-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/npc/v2/partials/npc-header-dossier.hbs [template-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [source-string-reference]`
- `tests/progression-presentation-fixes.test.mjs -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [template-reference]`
- `tests/progression-presentation-fixes.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/progression-presentation-fixes.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/progression-presentation-fixes.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-presentation-fixes.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

