# Architecture changes since the previous published snapshot

Previous source tree `6695ebdcc38fe44e…` → `67e50593e73ad8ab…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 16 / 9 |
| Doctor findings new / resolved | 1 / 1 |

## Files added

- `docs/audits/post-1294/wave20/FC-032-published-vehicle-hp-drift.md`
- `scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js`
- `tests/vehicle-designed-starship-speed.test.mjs`
- `tests/vehicle-fc032-published-save-numeric.test.mjs`
- `tests/vehicle-rule-controls-fc030.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/skill-check-caller-census.md`
- `lang/en.json`
- `scripts/domain/vehicles/custom-vehicle-construction.js`
- `scripts/sheets/v2/vehicle-actor-sheet.js`
- `scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js`
- `templates/actors/vehicle/v2/partials/vehicle-commander-order-panel.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-pilot-maneuver-panel.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-power-summary-panel.hbs`
- `templates/actors/vehicle/v2/partials/vehicle-turn-phase-panel.hbs`

## Dependency edges added

- `scripts/domain/vehicles/custom-vehicle-construction.js -> scripts/utils/movement-normalizer.js [import:static]`
- `scripts/sheets/v2/vehicle-actor-sheet.js -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [import:static]`
- `tests/vehicle-designed-starship-speed.test.mjs -> data/canonical/vehicles/construction/stock-frames.json [source-string-reference]`
- `tests/vehicle-designed-starship-speed.test.mjs -> data/stock-ships.json [source-string-reference]`
- `tests/vehicle-designed-starship-speed.test.mjs -> scripts/domain/vehicles/custom-vehicle-construction.js [import:static]`
- `tests/vehicle-designed-starship-speed.test.mjs -> scripts/domain/vehicles/custom-vehicle-construction.js [test-import]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> scripts/domain/vehicles/vehicle-runtime-contract.js [import:static]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> scripts/domain/vehicles/vehicle-runtime-contract.js [test-import]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> scripts/domain/vehicles/vehicle-source-identity.js [import:static]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> scripts/domain/vehicles/vehicle-source-identity.js [test-import]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js [import:static]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js [test-import]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> tools/build-universal-vehicle-pack-sources.mjs [import:static]`
- `tests/vehicle-fc032-published-save-numeric.test.mjs -> tools/build-universal-vehicle-pack-sources.mjs [test-import]`
- `tests/vehicle-rule-controls-fc030.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [import:static]`
- `tests/vehicle-rule-controls-fc030.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [test-import]`

## Dependency edges removed

- `templates/actors/vehicle/v2/partials/vehicle-commander-order-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:set-order]`
- `templates/actors/vehicle/v2/partials/vehicle-pilot-maneuver-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:set-maneuver]`
- `templates/actors/vehicle/v2/partials/vehicle-power-summary-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:power-adjust]`
- `templates/actors/vehicle/v2/partials/vehicle-shield-management-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:shield-equalize]`
- `templates/actors/vehicle/v2/partials/vehicle-shield-management-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:shield-focus]`
- `templates/actors/vehicle/v2/partials/vehicle-subsystem-detail-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:repair-subsystem]`
- `templates/actors/vehicle/v2/partials/vehicle-subsystem-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:repair-subsystem]`
- `templates/actors/vehicle/v2/partials/vehicle-turn-phase-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:advance-phase]`
- `templates/actors/vehicle/v2/partials/vehicle-turn-phase-panel.hbs -> scripts/sheets/v2/vehicle-actor-sheet.js [ui-action-candidate:action:reset-turn]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/utils/movement-normalizer.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/utils/movement-normalizer.js`

