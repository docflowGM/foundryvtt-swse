# Architecture changes since the previous published snapshot

Previous source tree `9eab8b2d87c4350d…` → `f1faa05d92ac1494…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 2 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `tests/class-starting-feat-invariant.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `scripts/data/prerequisite-checker.js`
- `scripts/engine/progression/engine/autogrants/class-autogrants.js`
- `scripts/engine/progression/utils/class-grant-ledger-builder.js`

## Dependency edges added

- `scripts/engine/progression/engine/autogrants/class-autogrants.js -> scripts/engine/progression/ProgressionRules.js [import:static]`
- `tests/class-starting-feat-invariant.test.mjs -> scripts/engine/registries/classes-registry.js [import:dynamic]`
- `tests/class-starting-feat-invariant.test.mjs -> scripts/engine/registries/classes-registry.js [test-import]`
- `tests/class-starting-feat-invariant.test.mjs -> scripts/registries/feat-registry.js [import:dynamic]`
- `tests/class-starting-feat-invariant.test.mjs -> scripts/registries/feat-registry.js [test-import]`
- `tests/class-starting-feat-invariant.test.mjs -> tools/playtest-bot/offline/offline-env.mjs [import:static]`
- `tests/class-starting-feat-invariant.test.mjs -> tools/playtest-bot/offline/offline-env.mjs [test-import]`

## Dependency edges removed

- `scripts/data/prerequisite-checker.js -> scripts/engine/progression/ProgressionRules.js [import:static]`
- `scripts/engine/progression/utils/class-grant-ledger-builder.js -> scripts/engine/progression/ProgressionRules.js [import:static]`

## New Doctor findings

- `BROKEN_IMPORT tests/class-starting-feat-invariant.test.mjs /systems/foundryvtt-swse/scripts/registries/classes-registry.js`

