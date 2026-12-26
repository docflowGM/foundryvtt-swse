# Architecture changes since the previous published snapshot

Previous source tree `fc7ba1ee1f4a8ed3…` → `3a4c9ba4e2a1d97d…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 14 / 2 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/shell-wp13-reset-containment.test.mjs`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs`

## Files modified

- `scripts/sheets/v2/actor-sheet-base.js`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `tests/class-force-v2-direct-fp-writer-classification.test.mjs`
- `tests/credit-write-authority.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `tests/shell-wp13-reset-containment.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/shell-wp13-reset-containment.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> scripts/apps/allies/ally-assignment-modal.js [import:dynamic]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> scripts/apps/allies/ally-assignment-modal.js [test-import]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-base-card.hbs [source-string-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-base-card.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-faction-card.hbs [source-string-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-faction-card.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-organization-card.hbs [source-string-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> templates/shell/partials/surface-allies-organization-card.hbs [template-reference]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp16-allies-forms-and-assignment-modal.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:static]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:reset-character]`

