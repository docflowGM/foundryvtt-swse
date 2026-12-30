# Architecture changes since the previous published snapshot

Previous source tree `573a7f3297cdc1bd…` → `6eba2951e83cac2c…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 17 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/wp23-foundry-checklist.md`
- `tests/wp23-job-settlement-view.test.mjs`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/vehicles/vehicle-installation-service.js`
- `scripts/engine/vehicles/vehicle-logistics-service.js`
- `tests/helpers/vehicle-weapon-world.mjs`
- `tests/vehicle-postcondition.test.mjs`

## Dependency edges added

- `docs/audits/wp23-foundry-checklist.md -> docs/audits/wp23-slice1-live-test.md [source-string-reference]`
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
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/domain/vehicles/vehicle-installation-ledger.js [import:dynamic]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/domain/vehicles/vehicle-installation-ledger.js [test-import]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/engine/vehicles/vehicle-logistics-service.js [import:dynamic]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/engine/vehicles/vehicle-logistics-service.js [test-import]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`

