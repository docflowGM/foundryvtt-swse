# Architecture changes since the previous published snapshot

Previous source tree `1d0ded8aa9436883…` → `6a1bdb27432c68b3…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 13 / 0 |
| Doctor findings new / resolved | 0 / 2 |

## Files added

- `tests/fc024-published-npc-species-evidence.test.mjs`
- `tools/functional-coverage/finding-notes.mjs`
- `tools/functional-coverage/live-tests.mjs`
- `tools/functional-coverage/master-report.mjs`
- `tools/functional-coverage/master-report.template.md`

## Files modified

- `scripts/engine/equipment/species-evidence-adapter.js`

## Dependency edges added

- `tests/fc024-published-npc-species-evidence.test.mjs -> scripts/engine/equipment/species-evidence-adapter.js [import:dynamic]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> scripts/engine/equipment/species-evidence-adapter.js [test-import]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> tests/helpers/species-registry-fixture.mjs [import:dynamic]`
- `tests/fc024-published-npc-species-evidence.test.mjs -> tests/helpers/species-registry-fixture.mjs [test-import]`
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/master-report.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/finding-notes.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./live-tests.mjs`
- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./master-report.mjs`

