# Architecture changes since the previous published snapshot

Previous source tree `57639d9673df1887…` → `3affc6483412da8d…`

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
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs`

## Files modified

- `scripts/sheets/v2/actor-sheet-base.js`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs`
- `tests/class-force-v2-direct-fp-writer-classification.test.mjs`
- `tests/credit-write-authority.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `tests/shell-wp13-reset-containment.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [source-string-reference]`
- `tests/shell-wp13-reset-containment.test.mjs -> templates/actors/character/v2-concept/partials/frame/header-block.hbs [template-reference]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/allies/faction-registry-service.js [import:dynamic]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/allies/faction-registry-service.js [test-import]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/holonet/subsystems/holonet-socket-service.js [import:dynamic]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/holonet/subsystems/holonet-socket-service.js [test-import]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp02a-job-faction-sync-and-status-override.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/sheets/v2/actor-sheet-base.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:static]`
- `templates/actors/character/v2-concept/partials/frame/header-block.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:reset-character]`

