# Architecture changes since the previous published snapshot

Previous source tree `2a79cbb34dd2a26e…` → `e738144605c16e84…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/holonet-secret-note-not-divider.test.mjs`

## Files modified

- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `tests/holonet-secret-note-not-divider.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/holonet-secret-note-not-divider.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/holonet-secret-note-not-divider.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/holonet-secret-note-not-divider.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/holonet-secret-note-not-divider.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/holonet-secret-note-not-divider.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

