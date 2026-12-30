# Architecture changes since the previous published snapshot

Previous source tree `da0fb4d1fa2810a9…` → `2850744855039120…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 14 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/ui/shell/store-vehicle-ammo-surface.js`
- `tests/store-vehicle-ammo-surface-g1.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js`
- `scripts/ui/shell/StoreSurfaceController.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `templates/shell/partials/surface-store.hbs`
- `tests/equipment-weight-convergence.test.mjs`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs`

## Dependency edges added

- `scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js -> scripts/ui/shell/store-launcher.js [import:dynamic]`
- `scripts/ui/shell/StoreSurfaceController.js -> scripts/ui/shell/store-vehicle-ammo-surface.js [import:static]`
- `scripts/ui/shell/StoreSurfaceService.js -> scripts/ui/shell/store-vehicle-ammo-surface.js [import:static]`
- `scripts/ui/shell/store-vehicle-ammo-surface.js -> scripts/apps/store/store-vehicle-ammunition.js [import:static]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-vehicle-ammunition.js [ui-action-candidate:action:vehicle-ammo-cancel]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-vehicle-ammunition.js [ui-action-candidate:action:vehicle-ammo-confirm]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> scripts/ui/shell/store-vehicle-ammo-surface.js [import:dynamic]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> scripts/ui/shell/store-vehicle-ammo-surface.js [test-import]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> templates/shell/partials/surface-store.hbs [template-reference]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> tests/helpers/foundry-stubs.mjs [import:static]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> tests/helpers/foundry-stubs.mjs [test-import]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> tests/helpers/systems-resolver.mjs [import:static]`
- `tests/store-vehicle-ammo-surface-g1.test.mjs -> tests/helpers/systems-resolver.mjs [test-import]`

## Dependency edges removed

- `scripts/sheets/v2/vehicle-sheet/vehicle-ammunition-shortcuts.js -> scripts/apps/store/store-main.js [import:dynamic]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/ui/shell/store-vehicle-ammo-surface.js`

