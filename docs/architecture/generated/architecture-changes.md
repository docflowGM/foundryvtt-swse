# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `d71f2380eecd4cfa…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 3 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/attribute-build-differentiation.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/suggestion/attribute-planner.js`

## Dependency edges added

- `tests/attribute-build-differentiation.test.mjs -> scripts/engine/registries/classes-registry.js [import:dynamic]`
- `tests/attribute-build-differentiation.test.mjs -> scripts/engine/registries/classes-registry.js [test-import]`
- `tests/attribute-build-differentiation.test.mjs -> scripts/engine/suggestion/attribute-planner.js [import:dynamic]`
- `tests/attribute-build-differentiation.test.mjs -> scripts/engine/suggestion/attribute-planner.js [test-import]`
- `tests/attribute-build-differentiation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/attribute-build-differentiation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/attribute-build-differentiation.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/attribute-build-differentiation.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

