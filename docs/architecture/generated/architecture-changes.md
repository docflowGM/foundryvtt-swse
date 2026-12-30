# Architecture changes since the previous published snapshot

Previous source tree `9554b303e93680dc…` → `834596fe23ec34bc…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-party-fund-port.test.mjs`

## Files modified

- `scripts/core/settings.js`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `tests/wp23-job-payout-chain.test.mjs`

## Dependency edges added

- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [import:dynamic]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:dynamic]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`

