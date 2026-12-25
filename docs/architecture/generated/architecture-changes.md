# Architecture changes since the previous published snapshot

Previous source tree `1d0ded8aa9436883…` → `875cee67ad92cca2…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 21 / 0 |
| Doctor findings new / resolved | 0 / 2 |

## Files added

- `tests/wp02-job-reward-settlement.test.mjs`
- `tools/functional-coverage/finding-notes.mjs`
- `tools/functional-coverage/live-tests.mjs`
- `tools/functional-coverage/master-report.mjs`
- `tools/functional-coverage/master-report.template.md`

## Files modified

- `scripts/holonet/subsystems/holonet-messenger-service.js`

## Dependency edges added

- `tests/wp02-job-reward-settlement.test.mjs -> scripts/allies/faction-registry-service.js [import:dynamic]`
- `tests/wp02-job-reward-settlement.test.mjs -> scripts/allies/faction-registry-service.js [test-import]`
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
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/master-report.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/finding-notes.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./live-tests.mjs`
- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./master-report.mjs`

