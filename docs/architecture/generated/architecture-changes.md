# Architecture changes since the previous published snapshot

Previous source tree `673153c9b54c2f4a…` → `03d420ddc125b8f5…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 7 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/custom-skill-roll-fc087.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/sheets/v2/custom-skills-helpers.js`
- `scripts/utils/skill-use-filter.js`

## Dependency edges added

- `scripts/sheets/v2/custom-skills-helpers.js -> scripts/utils/math-utils.js [import:static]`
- `scripts/utils/skill-use-filter.js -> scripts/utils/math-utils.js [import:static]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

