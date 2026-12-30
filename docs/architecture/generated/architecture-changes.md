# Architecture changes since the previous published snapshot

Previous source tree `513761c4422ee02c…` → `8795680e4d8fd828…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 11 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 28 / 0 |
| Doctor findings new / resolved | 2 / 1 |

## Files added

- `node_modules`
- `scripts/engine/store/settlement/job-entitlements.js`
- `tests/wp23-job-entitlements.test.mjs`
- `tests/wp23-settlement-routing.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/module-disposition-ledger.json`
- `docs/audits/h1-module-disposition-review.md`
- `scripts/core/settings.js`
- `scripts/engine/progression/xp-engine.js`
- `scripts/engine/store/credit-settlements.js`
- `scripts/engine/store/gm-credit-edit.js`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/engine/store/settlement/slot-chain.js`
- `tests/wp23-settlement-gate.test.mjs`

## Dependency edges added

- `scripts/engine/progression/xp-engine.js -> scripts/engine/store/settlement/foundry-adapters.js [import:dynamic]`
- `scripts/engine/progression/xp-engine.js -> scripts/engine/store/settlement/settlement-service.js [import:dynamic]`
- `scripts/engine/store/credit-settlements.js -> scripts/engine/store/settlement/settlement-service.js [import:static]`
- `scripts/engine/store/gm-credit-edit.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `scripts/engine/store/settlement/job-entitlements.js -> docs/audits/proposed-amendment-wp23-transaction-integrity.md [source-string-reference]`
- `scripts/engine/store/settlement/settlement-service.js -> scripts/engine/equipment/equipment-executor-lease.js [import:static]`
- `tests/wp23-job-entitlements.test.mjs -> scripts/engine/store/settlement/job-entitlements.js [import:static]`
- `tests/wp23-job-entitlements.test.mjs -> scripts/engine/store/settlement/job-entitlements.js [test-import]`
- `tests/wp23-job-entitlements.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:static]`
- `tests/wp23-job-entitlements.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-job-entitlements.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-job-entitlements.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/equipment/equipment-executor-lease.js [import:dynamic]`
- `tests/wp23-settlement-gate.test.mjs -> scripts/engine/equipment/equipment-executor-lease.js [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/engine/progression/xp-engine.js [import:dynamic]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/engine/progression/xp-engine.js [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/engine/store/gm-credit-edit.js [import:dynamic]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/engine/store/gm-credit-edit.js [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/utils/logger.js [import:dynamic]`
- `tests/wp23-settlement-routing.test.mjs -> scripts/utils/logger.js [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-settlement-routing.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-settlement-routing.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-settlement-routing.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## New Doctor findings

- `ORPHAN_CANDIDATE scripts/engine/store/settlement/job-entitlements.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/equipment/equipment-executor-lease.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/engine/equipment/equipment-executor-lease.js`

