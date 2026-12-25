# Architecture changes since the previous published snapshot

Previous source tree `1d0ded8aa9436883…` → `11ba4521b477b5a1…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 13 / 0 |
| Doctor findings new / resolved | 0 / 2 |

## Files added

- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs`
- `tools/functional-coverage/finding-notes.mjs`
- `tools/functional-coverage/live-tests.mjs`
- `tools/functional-coverage/master-report.mjs`
- `tools/functional-coverage/master-report.template.md`

## Files modified

- `scripts/apps/force-alchemy/force-alchemy-context-resolver.js`
- `scripts/engine/force/alchemy/force-alchemy-state-service.js`

## Dependency edges added

- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> scripts/apps/force-alchemy/force-alchemy-context-resolver.js [import:dynamic]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> scripts/apps/force-alchemy/force-alchemy-context-resolver.js [test-import]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> scripts/engine/force/alchemy/force-alchemy-state-service.js [import:dynamic]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> scripts/engine/force/alchemy/force-alchemy-state-service.js [test-import]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc129-fc137-force-alchemy-state-and-targets.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/master-report.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/finding-notes.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./live-tests.mjs`
- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./master-report.mjs`

