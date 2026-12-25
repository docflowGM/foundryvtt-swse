# Architecture changes since the previous published snapshot

Previous source tree `1d0ded8aa9436883…` → `fc7ba1ee1f4a8ed3…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 0 |
| Doctor findings new / resolved | 0 / 2 |

## Files added

- `tools/functional-coverage/finding-notes.mjs`
- `tools/functional-coverage/live-tests.mjs`
- `tools/functional-coverage/master-report.mjs`
- `tools/functional-coverage/master-report.template.md`

## Files modified

- `scripts/apps/allies/ally-assignment-modal.js`
- `scripts/ui/shell/AlliesSurfaceController.js`

## Dependency edges added

- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`
- `tools/functional-coverage/audit-reports.mjs -> tools/functional-coverage/master-report.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> docs/testing/live-ui-regression-matrix.md [source-string-reference]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/finding-notes.mjs [import:static]`
- `tools/functional-coverage/master-report.mjs -> tools/functional-coverage/live-tests.mjs [import:static]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./live-tests.mjs`
- `IMPORT_OUTSIDE_GRAPH tools/functional-coverage/audit-reports.mjs ./master-report.mjs`

