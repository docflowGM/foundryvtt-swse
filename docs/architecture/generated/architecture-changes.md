# Architecture changes since the previous published snapshot

Previous source tree `54e1a58fa5e78869…` → `6d2bda567fa2bf3a…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp14-drop-handling.test.mjs`

## Files modified

- `scripts/engine/interactions/drop-resolution-engine.js`
- `scripts/engine/progression/utils/chargen-completion.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `tests/reconciliation-phase6-advisory.test.mjs`

## Dependency edges added

- `tests/wp14-drop-handling.test.mjs -> scripts/engine/interactions/drop-resolution-engine.js [import:dynamic]`
- `tests/wp14-drop-handling.test.mjs -> scripts/engine/interactions/drop-resolution-engine.js [test-import]`
- `tests/wp14-drop-handling.test.mjs -> scripts/engine/progression/utils/chargen-completion.js [import:dynamic]`
- `tests/wp14-drop-handling.test.mjs -> scripts/engine/progression/utils/chargen-completion.js [test-import]`
- `tests/wp14-drop-handling.test.mjs -> tests/helpers/session-harness.mjs [import:static]`
- `tests/wp14-drop-handling.test.mjs -> tests/helpers/session-harness.mjs [test-import]`

