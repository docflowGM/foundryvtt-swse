# Architecture changes since the previous published snapshot

Previous source tree `914764e87d4f5c15…` → `da0fb4d1fa2810a9…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 17 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 30 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/ui/shell/gm/GMStoreBrowseApp.js`
- `templates/shell/gm-store-browse.hbs`
- `tests/gm-store-browse-window.test.mjs`
- `tests/store-browse-only-no-purchaser.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/load-templates.js`
- `scripts/ui/shell/ShellRouter.js`
- `scripts/ui/shell/StoreSurfaceController.js`
- `scripts/ui/shell/StoreSurfaceService.js`
- `scripts/ui/shell/store-launcher.js`
- `templates/shell/partials/surface-store.hbs`
- `tests/store-launcher-routing-wp32.test.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `scripts/load-templates.js -> templates/shell/gm-store-browse.hbs [source-string-reference]`
- `scripts/load-templates.js -> templates/shell/gm-store-browse.hbs [template-reference]`
- `scripts/ui/shell/ShellRouter.js -> scripts/ui/shell/gm/GMStoreBrowseApp.js [import:dynamic]`
- `scripts/ui/shell/StoreSurfaceController.js -> scripts/ui/shell/store-launcher.js [import:static]`
- `scripts/ui/shell/gm/GMStoreBrowseApp.js -> scripts/ui/shell/StoreSurfaceController.js [import:static]`
- `scripts/ui/shell/gm/GMStoreBrowseApp.js -> scripts/ui/shell/StoreSurfaceService.js [import:static]`
- `scripts/ui/shell/gm/GMStoreBrowseApp.js -> templates/shell/gm-store-browse.hbs [source-string-reference]`
- `scripts/ui/shell/gm/GMStoreBrowseApp.js -> templates/shell/gm-store-browse.hbs [template-reference]`
- `templates/shell/gm-store-browse.hbs -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `templates/shell/partials/surface-store.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:choose-purchaser]`
- `tests/gm-store-browse-window.test.mjs -> scripts/ui/shell/StoreSurfaceController.js [import:dynamic]`
- `tests/gm-store-browse-window.test.mjs -> scripts/ui/shell/StoreSurfaceController.js [test-import]`
- `tests/gm-store-browse-window.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [import:dynamic]`
- `tests/gm-store-browse-window.test.mjs -> scripts/ui/shell/StoreSurfaceService.js [test-import]`
- `tests/gm-store-browse-window.test.mjs -> scripts/ui/shell/gm/GMStoreBrowseApp.js [import:dynamic]`
- `tests/gm-store-browse-window.test.mjs -> scripts/ui/shell/gm/GMStoreBrowseApp.js [test-import]`
- `tests/gm-store-browse-window.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/gm-store-browse-window.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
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

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/ui/shell/gm/GMStoreBrowseApp.js`

