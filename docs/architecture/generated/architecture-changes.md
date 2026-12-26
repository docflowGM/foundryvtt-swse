# Architecture changes since the previous published snapshot

Previous source tree `25e7c258db5a1f44…` → `d3d0c9ea68e9b90c…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 4 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/shell-wp09-render-context-sanitizer.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/shared/sheet-render-context.js`

## Dependency edges added

- `tests/shell-wp09-render-context-sanitizer.test.mjs -> scripts/sheets/v2/shared/sheet-render-context.js [import:dynamic]`
- `tests/shell-wp09-render-context-sanitizer.test.mjs -> scripts/sheets/v2/shared/sheet-render-context.js [test-import]`
- `tests/shell-wp09-render-context-sanitizer.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/shell-wp09-render-context-sanitizer.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

