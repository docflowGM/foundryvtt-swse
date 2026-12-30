# Architecture changes since the previous published snapshot

Previous source tree `ae7d16d0aae4c280…` → `94789f148c8dcab2…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 23 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 16 / 4 |
| Doctor findings new / resolved | 2 / 1 |

## Files added

- `docs/audits/shipyard-retirement-d3-d4-status.md`
- `scripts/ui/shell/canonical-shipyard-route.js`
- `tests/shipyard-legacy-retirement-d3.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/contextual-entry-point-registry.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/player-journey-registry.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/applications/vehicle/vehicle-customization-router.js`
- `scripts/apps/customization/customization-bay-app.js`
- `scripts/drag-drop/drop-handler.js`
- `scripts/engine/upgrades/UpgradeService.js`
- `scripts/engine/vehicles/vehicle-factory.js`
- `scripts/sheets/v2/vehicle-actor-sheet.js`
- `scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js`
- `scripts/ui/shell/AssetBaySurfaceService.js`
- `scripts/ui/shell/HomeSurfaceService.js`
- `scripts/ui/shell/ShellHost.js`
- `templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs`
- `tests/customization-bay-foundation-contract.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/applications/vehicle/vehicle-customization-router.js -> scripts/ui/shell/canonical-shipyard-route.js [import:static]`
- `scripts/sheets/v2/vehicle-actor-sheet.js -> scripts/ui/shell/canonical-shipyard-route.js [import:static]`
- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/canonical-shipyard-route.js [import:dynamic]`
- `scripts/ui/shell/ShellHost.js -> scripts/ui/shell/canonical-shipyard-route.js [import:static]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> scripts/applications/vehicle/vehicle-customization-router.js [import:dynamic]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> scripts/applications/vehicle/vehicle-customization-router.js [test-import]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js [import:dynamic]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-edit-form-contract.js [test-import]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> scripts/ui/shell/canonical-shipyard-route.js [import:dynamic]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> scripts/ui/shell/canonical-shipyard-route.js [test-import]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [source-string-reference]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [template-reference]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/shipyard-legacy-retirement-d3.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/applications/vehicle/vehicle-customization-router.js -> scripts/ui/shell/ShellRouter.js [import:static]`
- `scripts/engine/upgrades/UpgradeService.js -> scripts/engine/customization/vehicle-customization-engine.js [import:static]`
- `scripts/ui/shell/ShellHost.js -> scripts/applications/vehicle/vehicle-customization-router.js [import:dynamic]`
- `tests/vehicle-universal-phase4e-v2-rendering.test.mjs -> templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs [source-string-reference]`

## New Doctor findings

- `ORPHAN_CANDIDATE scripts/applications/vehicle/vehicle-customization-router.js`
- `UNUSED_EXPORT_CANDIDATE scripts/ui/shell/canonical-shipyard-route.js`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/applications/vehicle/vehicle-customization-router.js`

