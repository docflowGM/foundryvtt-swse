# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `12b7968d3193bbb1…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/archetype-registry-readiness.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/analysis/archetype-trend-registry.js`
- `scripts/engine/analysis/build-analysis-engine.js`
- `scripts/engine/archetype/archetype-registry.js`
- `scripts/engine/progression/hooks/system-init-hooks.js`
- `scripts/engine/suggestion/BuildIntent.js`
- `scripts/engine/suggestion/SuggestionEngine.js`
- `scripts/engine/suggestion/SuggestionService.js`

## Dependency edges added

- `scripts/engine/progression/hooks/system-init-hooks.js -> scripts/engine/archetype/archetype-registry.js [import:static]`
- `scripts/engine/suggestion/SuggestionService.js -> scripts/engine/archetype/archetype-registry.js [import:static]`
- `tests/archetype-registry-readiness.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/archetype-registry-readiness.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/archetype-registry-readiness.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/archetype-registry-readiness.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

