# Architecture changes since the previous published snapshot

Previous source tree `b4d8d74d67bd475e…` → `92ee83193bce6c7c…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/utils/actor-utils.js`

## Dependency edges added

- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs -> scripts/utils/actor-utils.js [import:dynamic]`
- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs -> scripts/utils/actor-utils.js [test-import]`
- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wave20r5-remove-undefined-keep-replace-empties.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

