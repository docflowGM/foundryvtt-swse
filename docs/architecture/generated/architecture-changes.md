# Architecture changes since the previous published snapshot

Previous source tree `08ade656d8155c74…` → `b4d8d74d67bd475e…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 3 |
| Files modified | 22 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 50 |
| Doctor findings new / resolved | 0 / 0 |

## Files removed

- `scripts/apps/store/store-card-interactions.js`
- `templates/apps/store/store-card-grid.hbs`
- `templates/apps/store/store.hbs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/wp23-foundry-checklist.md`
- `scripts/apps/store/store-main.js`
- `scripts/core/settings.js`
- `scripts/validate-store.mjs`
- `tests/legacy-store-window-retired.test.mjs`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs`
- `tools/check-appv2-declarations.mjs`
- `tools/functional-coverage/catalog.mjs`

## Dependency edges added

- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/store/store-splash.hbs [source-string-reference]`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs -> templates/shell/partials/surface-store.hbs [template-reference]`

## Dependency edges removed

- `assets/ui/UI-PHASE1-NOTES.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `assets/ui/UI-PHASE1-NOTES.md -> templates/apps/store/store.hbs [source-string-reference]`
- `data/audits/weapon-phase-5a-runtime-consumer-matrix.json -> templates/apps/store/store.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `docs/audits/functional-coverage/functional-registry.json -> templates/apps/store/store.hbs [source-string-reference]`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `scripts/apps/store/STORE_VISUAL_CONTRACT.md -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `scripts/apps/store/store-main.js -> scripts/apps/base/base-swse-appv2.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/apps/store/store-card-interactions.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/apps/store/store-vehicle-ammunition.js [import:static]`
- `scripts/apps/store/store-main.js -> scripts/engine/store/store-catalog.js [import:dynamic]`
- `scripts/apps/store/store-main.js -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `scripts/apps/store/store-main.js -> templates/apps/store/store-card-grid.hbs [template-reference]`
- `scripts/validate-store.mjs -> templates/apps/store/store.hbs [source-string-reference]`
- `scripts/validate-store.mjs -> templates/apps/store/store.hbs [template-reference]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:category-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:clear-filters]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-save-for-later]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:expand-product]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:family-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:remove-cart-row]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:show-browse]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:show-history]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:show-vehicle-ammunition]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:standalone-store-retry]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:subcategory-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:view-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-vehicle-ammunition.js [ui-action-candidate:action:vehicle-ammo-cancel]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-vehicle-ammunition.js [ui-action-candidate:action:vehicle-ammo-confirm]`
- `templates/apps/store/store-card-grid.hbs -> scripts/sheets/v2/actor-sheet-base.js [ui-action-candidate:action:category-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:category-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:clear-filters]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:detail-add-to-cart]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:expand-product]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:family-nav]`
- `templates/apps/store/store-card-grid.hbs -> scripts/ui/shell/StoreSurfaceController.js [ui-action-candidate:action:subcategory-nav]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:add-to-cart]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:category-nav]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:clear-filters]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-add-to-cart]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:expand-product]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:family-nav]`
- `templates/shell/partials/surface-store.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:subcategory-nav]`
- `tests/legacy-store-window-retired.test.mjs -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `tests/legacy-store-window-retired.test.mjs -> templates/apps/store/store-card-grid.hbs [template-reference]`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `tests/vehicle-universal-phase4e-p52-ammunition-shortcuts.test.mjs -> templates/apps/store/store-card-grid.hbs [template-reference]`

