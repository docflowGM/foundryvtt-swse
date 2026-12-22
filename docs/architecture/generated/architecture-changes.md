# Architecture changes since the previous published snapshot

Previous source tree `f1faa05d92ac1494…` → `9a792afaff2da7ef…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 8 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/helpers/level-chain.mjs`
- `tests/multiclass-starting-feat-across-levels.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/engine/progression/utils/levelup-finalization-audit.js`
- `tests/class-starting-feat-invariant.test.mjs`

## Dependency edges added

- `tests/helpers/level-chain.mjs -> tests/helpers/recon-fixture.mjs [import:dynamic]`
- `tests/helpers/level-chain.mjs -> tests/helpers/recon-fixture.mjs [test-import]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/levelup-chain.mjs [import:static]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/levelup-chain.mjs [test-import]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/offline-env.mjs [import:static]`
- `tests/helpers/level-chain.mjs -> tools/playtest-bot/offline/offline-env.mjs [test-import]`
- `tests/multiclass-starting-feat-across-levels.test.mjs -> tests/helpers/level-chain.mjs [import:static]`
- `tests/multiclass-starting-feat-across-levels.test.mjs -> tests/helpers/level-chain.mjs [test-import]`

