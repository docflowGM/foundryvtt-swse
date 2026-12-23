# Architecture changes since the previous published snapshot

Previous source tree `64182363d4bb6485…` → `07e4dc3a8b68beb8…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 12 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/applications/lightsaber/attunement-status.js`
- `tests/gear-attune-lightsaber.test.mjs`
- `tests/template-actions-have-handlers.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/testing/live-ui-regression-matrix.md`
- `scripts/applications/lightsaber/miraj-attunement-app.js`
- `scripts/apps/customization/item-customization-workbench.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-context.js`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs`
- `templates/apps/customization/partials/customization-bay-content.hbs`

## Dependency edges added

- `scripts/sheets/v2/character-like-sheet.js -> scripts/applications/lightsaber/miraj-attunement-app.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/concept-context.js -> scripts/applications/lightsaber/attunement-status.js [import:static]`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-like-sheet.js [ui-action-candidate:action:attune-lightsaber]`
- `tests/gear-attune-lightsaber.test.mjs -> scripts/applications/lightsaber/attunement-status.js [import:dynamic]`
- `tests/gear-attune-lightsaber.test.mjs -> scripts/applications/lightsaber/attunement-status.js [test-import]`
- `tests/gear-attune-lightsaber.test.mjs -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [source-string-reference]`
- `tests/gear-attune-lightsaber.test.mjs -> templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs [template-reference]`
- `tests/gear-attune-lightsaber.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/gear-attune-lightsaber.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/gear-attune-lightsaber.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/gear-attune-lightsaber.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

