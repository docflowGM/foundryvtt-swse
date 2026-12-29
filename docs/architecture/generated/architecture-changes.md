# Architecture changes since the previous published snapshot

Previous source tree `53adf35f15059111…` → `2db640ab31b036c1…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 15 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `data/audits/droids/stock-droid-size-sourcing.json`
- `tests/stock-droid-size-sourcing.test.mjs`
- `tools/generate-stock-droid-sizes.mjs`

## Files modified

- `data/audits/phase-5c-authority-classification.json`
- `data/store/stock-droid-certification.json`
- `docs/audits/phase-5c-authority-classification.md`
- `packs/droids.db`
- `scripts/apps/customization/customization-bay-app.js`
- `scripts/domain/droids/stock-droid-normalizer.js`
- `scripts/engine/customization/droid-customization-engine.js`
- `scripts/engine/import/stock-droid-importer-engine.js`
- `scripts/engine/store/store-catalog.js`

## Dependency edges added

- `data/audits/droids/stock-droid-size-sourcing.json -> data/audits/droids/droid-publication-census.json [source-string-reference]`
- `data/audits/droids/stock-droid-size-sourcing.json -> packs/droids.db [source-string-reference]`
- `data/audits/phase-5c-authority-classification.json -> data/audits/droids/stock-droid-size-sourcing.json [source-string-reference]`
- `tests/stock-droid-size-sourcing.test.mjs -> data/audits/droids/stock-droid-size-sourcing.json [source-string-reference]`
- `tests/stock-droid-size-sourcing.test.mjs -> packs/droids.db [source-string-reference]`
- `tests/stock-droid-size-sourcing.test.mjs -> scripts/domain/droids/stock-droid-normalizer.js [import:dynamic]`
- `tests/stock-droid-size-sourcing.test.mjs -> scripts/domain/droids/stock-droid-normalizer.js [test-import]`
- `tests/stock-droid-size-sourcing.test.mjs -> scripts/engine/import/stock-droid-importer-engine.js [import:dynamic]`
- `tests/stock-droid-size-sourcing.test.mjs -> scripts/engine/import/stock-droid-importer-engine.js [test-import]`
- `tests/stock-droid-size-sourcing.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/stock-droid-size-sourcing.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/stock-droid-size-sourcing.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/stock-droid-size-sourcing.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tools/generate-stock-droid-sizes.mjs -> data/audits/droids/droid-publication-census.json [source-string-reference]`
- `tools/generate-stock-droid-sizes.mjs -> data/audits/droids/stock-droid-size-sourcing.json [source-string-reference]`

## Dependency edges removed

- `tools/migrate-phase-5c-weapon-references.mjs -> packs/droids.db [source-string-reference]`

