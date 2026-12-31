# Architecture changes since the previous published snapshot

Previous source tree `ef0cc8f3a5ce9e25…` → `8f902660ec9f5163…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/athletics-consolidated-display-total.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/utils/skill-normalization.js`

## Dependency edges added

- `scripts/sheets/v2/character-like-sheet.js -> scripts/utils/skill-normalization.js [import:static]`
- `tests/athletics-consolidated-display-total.test.mjs -> scripts/utils/skill-normalization.js [import:dynamic]`
- `tests/athletics-consolidated-display-total.test.mjs -> scripts/utils/skill-normalization.js [test-import]`
- `tests/athletics-consolidated-display-total.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/athletics-consolidated-display-total.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/athletics-consolidated-display-total.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/athletics-consolidated-display-total.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

