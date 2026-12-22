# Architecture changes since the previous published snapshot

Previous source tree `d43c3a4d1c82dbec…` → `af70745d87c5cfeb…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/shell/footer-explanation.js`
- `tests/progression-attribute-footer-rail.test.mjs`
- `tests/progression-global-ask-mentor-footer.test.mjs`

## Dependency edges added

- `tests/progression-attribute-footer-rail.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-attribute-footer-rail.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:dynamic]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:static]`

