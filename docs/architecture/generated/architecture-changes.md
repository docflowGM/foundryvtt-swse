# Architecture changes since the previous published snapshot

Previous source tree `2db640ab31b036c1…` → `70758704deed34c4…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/progression-levelup-draft-persistence.test.mjs`

## Files modified

- `scripts/apps/progression-framework/shell/progression-shell.js`
- `scripts/apps/progression-framework/shell/session-storage.js`

## Dependency edges added

- `tests/progression-levelup-draft-persistence.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [import:dynamic]`
- `tests/progression-levelup-draft-persistence.test.mjs -> scripts/apps/progression-framework/shell/progression-shell.js [test-import]`
- `tests/progression-levelup-draft-persistence.test.mjs -> scripts/apps/progression-framework/shell/session-storage.js [import:dynamic]`
- `tests/progression-levelup-draft-persistence.test.mjs -> scripts/apps/progression-framework/shell/session-storage.js [test-import]`
- `tests/progression-levelup-draft-persistence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/progression-levelup-draft-persistence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/progression-levelup-draft-persistence.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-levelup-draft-persistence.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

