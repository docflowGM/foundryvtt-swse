# Architecture changes since the previous published snapshot

Previous source tree `255b4675a3345c08…` → `25c613ed684e8b54…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 13 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/workbench-lightsaber-selection-fc124.test.mjs`
- `tests/wp34a-near-human-portrait.test.mjs`

## Files modified

- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/near-human-builder.js`
- `scripts/ui/shell/ProgressionSurfaceAdapter.js`
- `styles/progression-framework/steps/near-human-builder.css`
- `templates/apps/progression-framework/steps/near-human-work-surface.hbs`
- `tools/check-template-helpers.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `templates/apps/progression-framework/details-panel/species-details.hbs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [ui-action-candidate:action:enter-near-human]`
- `templates/apps/progression-framework/steps/near-human-work-surface.hbs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [ui-action-candidate:action:back-to-species]`
- `templates/apps/progression-framework/steps/near-human-work-surface.hbs -> scripts/ui/shell/ProgressionSurfaceAdapter.js [ui-action-candidate:action:confirm-near-human]`
- `tests/wp34a-near-human-portrait.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [import:dynamic]`
- `tests/wp34a-near-human-portrait.test.mjs -> scripts/apps/progression-framework/shell/progression-finalizer.js [test-import]`
- `tests/wp34a-near-human-portrait.test.mjs -> scripts/apps/progression-framework/steps/near-human-builder.js [import:dynamic]`
- `tests/wp34a-near-human-portrait.test.mjs -> scripts/apps/progression-framework/steps/near-human-builder.js [test-import]`
- `tests/wp34a-near-human-portrait.test.mjs -> templates/apps/progression-framework/steps/near-human-work-surface.hbs [source-string-reference]`
- `tests/wp34a-near-human-portrait.test.mjs -> templates/apps/progression-framework/steps/near-human-work-surface.hbs [template-reference]`
- `tests/wp34a-near-human-portrait.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp34a-near-human-portrait.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp34a-near-human-portrait.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp34a-near-human-portrait.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `tools/check-template-helpers.mjs -> templates/apps/progression-framework/steps/near-human-work-surface.hbs [source-string-reference]`

