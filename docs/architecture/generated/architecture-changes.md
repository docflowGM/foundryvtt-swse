# Architecture changes since the previous published snapshot

Previous source tree `882c9ab2a4abc9c1…` → `877cf28efad1e7ef…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/helpers/level-chain.mjs`
- `tests/skill-training-across-levels.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`

## Dependency edges added

- `tests/helpers/level-chain.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/helpers/level-chain.mjs -> tests/helpers/recon-fixture.mjs [test-import]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/levelup-chain.mjs [import:static]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/levelup-chain.mjs [test-import]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/offline-env.mjs [import:static]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/offline-env.mjs [test-import]`
- `tests/skill-training-across-levels.test.mjs -> scripts/engine/progression/feats/feat-choice-resolver.js [import:dynamic]`
- `tests/skill-training-across-levels.test.mjs -> scripts/engine/progression/feats/feat-choice-resolver.js [test-import]`
- `tests/skill-training-across-levels.test.mjs -> tests/helpers/level-chain.mjs [import:static]`
- `tests/skill-training-across-levels.test.mjs -> tests/helpers/level-chain.mjs [test-import]`

