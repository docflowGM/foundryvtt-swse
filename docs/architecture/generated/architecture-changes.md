# Architecture changes since the previous published snapshot

Previous source tree `4c6f41e97f1ebc50…` → `ac91eb205c4b3844…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 43 / 0 |
| Doctor findings new / resolved | 0 / 8 |

## Files added

- `scripts/utils/drag-data.js`
- `tests/equipment-gear-hand-workflow.test.mjs`
- `tests/equipment-journal-persistence.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/character-sheet/equipment-workspace-ui.js`
- `scripts/sheets/v2/equipment-reconcile-dialog.js`

## Dependency edges added

- `scripts/apps/talent-tree-workbench/custom-talent-tree-workbench.js -> scripts/utils/drag-data.js [import:static]`
- `scripts/engine/crew/vehicle-crew-assignment-service.js -> scripts/utils/drag-data.js [import:static]`
- `scripts/services/drop-service.js -> scripts/utils/drag-data.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/utils/drag-data.js [import:static]`
- `scripts/sheets/v2/character-sheet/drop-ui.js -> scripts/utils/drag-data.js [import:static]`
- `scripts/sheets/v2/character-sheet/equipment-workspace-ui.js -> scripts/sheets/v2/equipment-reconcile-dialog.js [import:dynamic]`
- `scripts/sheets/v2/equipment-reconcile-dialog.js -> scripts/engine/equipment/equipment-state-coordinator.js [import:static]`
- `scripts/ui/dragdrop/dossier-drag-drop-service.js -> scripts/utils/drag-data.js [import:static]`
- `scripts/ui/shell/AlliesSurfaceController.js -> scripts/utils/drag-data.js [import:static]`
- `tests/equipment-gear-hand-workflow.test.mjs -> scripts/combat/rolls/attack-readiness-gate.js [import:dynamic]`
- `tests/equipment-gear-hand-workflow.test.mjs -> scripts/combat/rolls/attack-readiness-gate.js [test-import]`
- `tests/equipment-gear-hand-workflow.test.mjs -> scripts/engine/equipment/combat-readiness.js [import:dynamic]`
- `tests/equipment-gear-hand-workflow.test.mjs -> scripts/engine/equipment/combat-readiness.js [test-import]`
- `tests/equipment-gear-hand-workflow.test.mjs -> scripts/sheets/v2/character-sheet/equipment-workspace-placement.js [import:dynamic]`
- `tests/equipment-gear-hand-workflow.test.mjs -> scripts/sheets/v2/character-sheet/equipment-workspace-placement.js [test-import]`
- `tests/equipment-gear-hand-workflow.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/equipment-gear-hand-workflow.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/equipment-gear-hand-workflow.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/equipment-gear-hand-workflow.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/equipment-gear-hand-workflow.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/equipment-gear-hand-workflow.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/equipment/combat-readiness.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/equipment/combat-readiness.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/equipment/equipment-state-coordinator.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/equipment/equipment-state-coordinator.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/equipment/equipment-transaction-journal.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/equipment/equipment-transaction-journal.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/inventory/InventoryEngine.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/engine/inventory/InventoryEngine.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/sheets/v2/equipment-reconcile-dialog.js [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> scripts/sheets/v2/equipment-reconcile-dialog.js [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/equipment-coordinator-harness.mjs [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/equipment-coordinator-harness.mjs [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/equipment-journal-persistence.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`

## Resolved Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/apps/talent-tree-workbench/custom-talent-tree-workbench.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/crew/vehicle-crew-assignment-service.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/services/drop-service.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-like-sheet.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-sheet/drop-ui.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-sheet/equipment-workspace-ui.js /systems/foundryvtt-swse/scripts/sheets/v2/equipment-journal-dialog.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/dragdrop/dossier-drag-drop-service.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/shell/AlliesSurfaceController.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`

