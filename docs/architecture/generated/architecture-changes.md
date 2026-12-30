# Architecture changes since the previous published snapshot

Previous source tree `573a7f3297cdc1bd…` → `08ade656d8155c74…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 13 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/wp23-foundry-checklist.md`
- `tests/wp23-job-settlement-view.test.mjs`

## Files modified

- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js`
- `templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs`

## Dependency edges added

- `docs/audits/wp23-foundry-checklist.md -> docs/audits/wp23-slice1-live-test.md [source-string-reference]`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js -> scripts/actors/derived/level-split.js [import:static]`
- `scripts/ui/shell/gm/GMJobBoardSurfaceService.js -> scripts/engine/shared/xp-system.js [import:static]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/ui/shell/gm/GMJobBoardSurfaceService.js [import:dynamic]`
- `tests/wp23-job-settlement-view.test.mjs -> scripts/ui/shell/gm/GMJobBoardSurfaceService.js [test-import]`
- `tests/wp23-job-settlement-view.test.mjs -> templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs [source-string-reference]`
- `tests/wp23-job-settlement-view.test.mjs -> templates/apps/gm-datapad/surfaces/jobs/kanban-and-detail.hbs [template-reference]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-job-settlement-view.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

