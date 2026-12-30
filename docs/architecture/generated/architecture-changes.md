# Architecture changes since the previous published snapshot

Previous source tree `d429b4dd00e20754…` → `c81f0d6bd754e77f…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-job-gm-actions.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`

## Dependency edges added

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

