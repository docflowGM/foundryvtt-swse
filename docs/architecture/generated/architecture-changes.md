# Architecture changes since the previous published snapshot

Previous source tree `70bdd30867170643…` → `64dc2f74e289462e…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/xp-duplicate-award-receipt.test.mjs`

## Files modified

- `scripts/engine/progression/xp-engine.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/engine/progression/xp-engine.js [import:dynamic]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/engine/progression/xp-engine.js [test-import]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/xp-duplicate-award-receipt.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/xp-duplicate-award-receipt.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/xp-duplicate-award-receipt.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/xp-duplicate-award-receipt.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/xp-duplicate-award-receipt.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

