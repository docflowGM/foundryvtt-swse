# Architecture changes since the previous published snapshot

Previous source tree `70758704deed34c4…` → `f08d1a639b88ae53…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 18 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp02-job-reward-settlement.test.mjs`

## Files modified

- `scripts/engine/progression/xp-engine.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `tests/wp02-job-reward-settlement.test.mjs -> scripts/allies/faction-registry-service.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/allies/faction-registry-service.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/engine/progression/xp-engine.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/engine/progression/xp-engine.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/holonet/subsystems/holonet-socket-service.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/holonet/subsystems/holonet-socket-service.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp02-job-reward-settlement.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp02-job-reward-settlement.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp02-job-reward-settlement.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

