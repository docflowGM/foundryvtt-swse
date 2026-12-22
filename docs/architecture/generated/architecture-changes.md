# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `4c6f41e97f1ebc50…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 27 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 0 |
| Doctor findings new / resolved | 8 / 0 |

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/talent-tree-workbench/custom-talent-tree-workbench.js`
- `scripts/engine/crew/vehicle-crew-assignment-service.js`
- `scripts/engine/equipment/combat-readiness.js`
- `scripts/engine/equipment/equipment-state-coordinator.js`
- `scripts/engine/equipment/equipment-state-reader.js`
- `scripts/engine/equipment/equipment-transaction-journal.js`
- `scripts/services/drop-service.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/combat-loadout-context.js`
- `scripts/sheets/v2/character-sheet/drop-ui.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-context.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-placement.js`
- `scripts/sheets/v2/character-sheet/equipment-workspace-ui.js`
- `scripts/ui/dragdrop/dossier-drag-drop-service.js`
- `scripts/ui/shell/AlliesSurfaceController.js`
- `styles/sheets/equipment-workspace.css`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs`
- `tests/combat-tab-ux-contract.test.mjs`
- `tests/equipment-e4c1-wp3a-coordinator.test.mjs`
- `tests/equipment-e4c1-wp5-c1-attack-gate-and-firestate.test.mjs`
- `tests/equipment-e4c1-wp5-combat-readiness.test.mjs`
- `tests/equipment-g36-reconciliation.test.mjs`

## Dependency edges added

- `templates/actors/character/v2-concept/partials/panels/combat-attacks-panel.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:action:toggle-weapon-readiness]`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:action:draw-and-ignite-lightsaber]`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:action:toggle-weapon-readiness]`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:selector:data-eqw-drag]`
- `templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs -> scripts/sheets/v2/character-sheet/equipment-workspace-ui.js [ui-action-candidate:selector:data-eqw-journal]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/apps/talent-tree-workbench/custom-talent-tree-workbench.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/crew/vehicle-crew-assignment-service.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/services/drop-service.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-like-sheet.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-sheet/drop-ui.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/sheets/v2/character-sheet/equipment-workspace-ui.js /systems/foundryvtt-swse/scripts/sheets/v2/equipment-journal-dialog.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/dragdrop/dossier-drag-drop-service.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`
- `IMPORT_OUTSIDE_GRAPH scripts/ui/shell/AlliesSurfaceController.js /systems/foundryvtt-swse/scripts/utils/drag-data.js`

