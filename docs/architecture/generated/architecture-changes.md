# Architecture changes since the previous published snapshot

Previous source tree `2f86cae29a1e75df…` → `b251819a8d5324bb…`

| Change | Count |
|---|---:|
| Files added | 7 |
| Files removed | 0 |
| Files modified | 0 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 22 / 0 |
| Doctor findings new / resolved | 3 / 1 |

## Files added

- `docs/audits/wp23-slice1-live-test.md`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/engine/store/settlement/slot-chain.js`
- `tests/helpers/wp23-sim-world.mjs`
- `tests/wp23-settlement-chain.test.mjs`
- `tests/wp23-settlement-gate.test.mjs`

## Directories added

- `scripts/engine/store/settlement/`

## Dependency edges added

- `scripts/engine/store/settlement/foundry-adapters.js -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `scripts/engine/store/settlement/foundry-adapters.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `scripts/engine/store/settlement/slot-chain.js -> docs/audits/proposed-amendment-wp23-transaction-integrity.md [source-string-reference]`
- `scripts/engine/store/transaction-engine.js -> scripts/engine/store/settlement/settlement-service.js [import:static]`
- `tests/wp23-settlement-chain.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `tests/wp23-settlement-chain.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-settlement-chain.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-settlement-chain.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/settlement-service.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/settlement/settlement-service.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/store/settlement/foundry-adapters.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/store/settlement/settlement-service.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/store/settlement/slot-chain.js`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/engine/store/transaction-engine.js /systems/foundryvtt-swse/scripts/engine/store/settlement/settlement-service.js`

