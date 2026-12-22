# Architecture changes since the previous published snapshot

Previous source tree `61e5b5f01c2b6a3c…` → `0c4e63d3ab55bf21…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/mentor-reveal-survives-remount.test.mjs`
- `tests/talent-detail-rail.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/shell/mentor-rail.js`
- `scripts/apps/progression-framework/shell/mentor-recommendation-controller.js`
- `scripts/mentor/mentor-translation-integration.js`
- `scripts/ui/dialogue/aurebesh-translator.js`

## Dependency edges added

- `tests/mentor-reveal-survives-remount.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/mentor-reveal-survives-remount.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/mentor-reveal-survives-remount.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/mentor-reveal-survives-remount.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/talent-detail-rail.test.mjs -> templates/apps/progression-framework/details-panel/talent-tree-details.hbs [source-string-reference]`
- `tests/talent-detail-rail.test.mjs -> templates/apps/progression-framework/details-panel/talent-tree-details.hbs [template-reference]`

