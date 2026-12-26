# Architecture changes since the previous published snapshot

Previous source tree `6a1bdb27432c68b3…` → `d5d7e4404f4ce862…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 2 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/shell-wp13-reset-containment.test.mjs`

## Files modified

- `scripts/sheets/v2/actor-sheet-base.js`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `tests/class-force-v2-direct-fp-writer-classification.test.mjs`
- `tests/credit-write-authority.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `tests/shell-wp13-reset-containment.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/shell-wp13-reset-containment.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`

## Dependency edges removed

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:static]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:reset-character]`

