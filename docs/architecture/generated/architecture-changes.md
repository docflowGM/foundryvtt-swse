# Architecture changes since the previous published snapshot

Previous source tree `834596fe23ec34bc…` → `fd25892bc9032d58…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 0 |
| Doctor findings new / resolved | 0 / 1 |

## Files added

- `tests/wp23-job-gm-actions.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/wp23-slice1-live-test.md`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/engine/store/transaction-engine.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `tests/wp23-job-payout-chain.test.mjs`

## Dependency edges added

- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/settlement/job-entitlements.js [import:static]`
- `tests/wp23-job-gm-actions.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-job-gm-actions.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-job-gm-actions.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/wp23-job-gm-actions.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/wp23-job-gm-actions.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp23-job-gm-actions.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp23-job-gm-actions.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-job-gm-actions.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-job-gm-actions.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-job-gm-actions.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/engine/store/settlement/job-entitlements.js`

