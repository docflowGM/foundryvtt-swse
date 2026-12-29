# Architecture changes since the previous published snapshot

Previous source tree `70758704deed34c4…` → `657b43a13f931fc8…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 3 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/wave20/agent15-fc085-second-wind.md`
- `docs/audits/post-1294/wave20/agent17-fc087-custom-skills.md`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs`
- `tests/custom-skill-roll-fc087.test.mjs`

## Files modified

- `scripts/sheets/v2/custom-skills-helpers.js`
- `scripts/utils/skill-use-filter.js`

## Directories added

- `docs/audits/post-1294/`
- `docs/audits/post-1294/wave20/`
- `docs/audits/post-1294/wave20/pending-tests/`

## Dependency edges added

- `docs/audits/post-1294/wave20/agent15-fc085-second-wind.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> scripts/engine/combat/SecondWindRules.js [import:dynamic]`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `scripts/sheets/v2/custom-skills-helpers.js -> scripts/utils/math-utils.js [import:static]`
- `scripts/utils/skill-use-filter.js -> scripts/utils/math-utils.js [import:static]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/custom-skill-roll-fc087.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

