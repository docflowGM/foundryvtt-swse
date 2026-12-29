# Architecture changes since the previous published snapshot

Previous source tree `7e9d6bd7e2e8c3fb…` → `fc49299e5b363105…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 14 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/store-browse-only-no-purchaser.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/ui/shell/StoreSurfaceController.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `scripts/ui/shell/store-launcher.js`
- `templates/shell/partials/surface-store.hbs`

## Dependency edges added

- `scripts/ui/shell/StoreSurfaceController.js -> scripts/ui/shell/store-launcher.js [import:static]`
- `templates/shell/partials/surface-store.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:choose-purchaser]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/apps/store/store-checkout.js [import:dynamic]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/apps/store/store-checkout.js [test-import]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/engine/store/store-catalog.js [test-import]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/ui/shell/StoreSurfaceController.js [import:dynamic]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/ui/shell/StoreSurfaceController.js [test-import]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [import:dynamic]`
- `tests/store-browse-only-no-purchaser.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [test-import]`
- `tests/store-browse-only-no-purchaser.test.mjs -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `tests/store-browse-only-no-purchaser.test.mjs -> templates/shell/partials/surface-store.hbs [template-reference]`
- `tests/store-browse-only-no-purchaser.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/store-browse-only-no-purchaser.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

