# Architecture changes since the previous published snapshot

Previous source tree `ae7d16d0aae4c280…` → `9eae67b10f7c543b…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 3 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/legacy-store-window-retired.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/steps/confirm-step.js`
- `scripts/apps/store/store-main.js`
- `templates/apps/store/store-card-grid.hbs`

## Dependency edges added

- `scripts/apps/progression-framework/steps/confirm-step.js -> scripts/ui/shell/store-launcher.js [import:dynamic]`
- `tests/legacy-store-window-retired.test.mjs -> templates/apps/store/store-card-grid.hbs [source-string-reference]`
- `tests/legacy-store-window-retired.test.mjs -> templates/apps/store/store-card-grid.hbs [template-reference]`
- `tests/legacy-store-window-retired.test.mjs -> templates/shell/partials/surface-store.hbs [source-string-reference]`
- `tests/legacy-store-window-retired.test.mjs -> templates/shell/partials/surface-store.hbs [template-reference]`

## Dependency edges removed

- `scripts/apps/progression-framework/steps/confirm-step.js -> scripts/apps/store/store-main.js [import:dynamic]`
- `scripts/apps/store/store-main.js -> scripts/apps/customization/item-customization-router.js [import:static]`
- `templates/apps/store/store-card-grid.hbs -> scripts/apps/store/store-main.js [ui-action-candidate:action:detail-customize-item]`

