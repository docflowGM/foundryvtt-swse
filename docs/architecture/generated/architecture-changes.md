# Architecture changes since the previous published snapshot

Previous source tree `11b371cdf087fd01…` → `67b6d6f6096e5df2…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 18 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 16 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/conditional-starting-feat-grants.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `docs/audits/feat-mechanical-matrix.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `docs/testing/swse-playtest-bot.md`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/shell/projection-engine.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/apps/progression-framework/steps/force-power-step.js`
- `scripts/apps/progression-framework/steps/force-secret-step.js`
- `scripts/apps/progression-framework/steps/force-technique-step.js`
- `scripts/apps/progression-framework/steps/language-step.js`
- `scripts/apps/progression-framework/steps/nonheroic-starting-feats-step.js`
- `scripts/apps/progression-framework/steps/talent-step.js`
- `scripts/engine/progression/engine/language-engine.js`
- `scripts/engine/progression/feats/feat-grant-entitlement-resolver.js`
- `scripts/engine/progression/utils/class-grant-ledger-builder.js`
- `scripts/engine/progression/validation/finalization-prerequisite-validator.js`
- `tests/galactic-profile-end-to-end.test.mjs`

## Dependency edges added

- `tests/conditional-starting-feat-grants.test.mjs -> scripts/apps/progression-framework/shell/projection-engine.js [import:dynamic]`
- `tests/conditional-starting-feat-grants.test.mjs -> scripts/apps/progression-framework/shell/projection-engine.js [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> scripts/engine/progression/engine/language-engine.js [import:dynamic]`
- `tests/conditional-starting-feat-grants.test.mjs -> scripts/engine/progression/engine/language-engine.js [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/core/catalog.mjs [import:static]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/core/catalog.mjs [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/core/picker.mjs [import:static]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/core/picker.mjs [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/core/scenario.mjs [import:static]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/core/scenario.mjs [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/offline/levelup-chain.mjs [import:static]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/offline/levelup-chain.mjs [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/offline/offline-env.mjs [import:static]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/offline/offline-env.mjs [test-import]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/offline/run-offline.mjs [import:static]`
- `tests/conditional-starting-feat-grants.test.mjs -> tools/playtest-bot/offline/run-offline.mjs [test-import]`

