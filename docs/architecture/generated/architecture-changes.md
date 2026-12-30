# Architecture changes since the previous published snapshot

Previous source tree `302f0d9f4da3dfde…` → `fd17c2855644d1a0…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-job-payout-chain.test.mjs`

## Files modified

- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

