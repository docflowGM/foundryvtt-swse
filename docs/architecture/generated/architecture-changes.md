# Architecture changes since the previous published snapshot

Previous source tree `67b6d6f6096e5df2…` → `9eab8b2d87c4350d…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 16 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/multiclass-scoped-starting-feats.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/mutation/feat-talent-plan-builder.js`
- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/data/prerequisite-checker.js`
- `scripts/engine/feats/legacy-weapon-proficiency-alias.js`
- `scripts/engine/progression/ProgressionRules.js`
- `scripts/engine/progression/content/progression-content-authority.js`
- `scripts/engine/progression/engine/autogrants/class-autogrants.js`
- `scripts/engine/progression/feats/feat-choice-resolver.js`
- `scripts/engine/progression/utils/class-grant-ledger-builder.js`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/character-sheet/concept-context.js`
- `tests/prg-mannequin-parity-stage-c.test.mjs`

## Dependency edges added

- `scripts/apps/progression-framework/steps/feat-step.js -> scripts/engine/progression/content/progression-content-authority.js [import:static]`
- `scripts/data/prerequisite-checker.js -> scripts/engine/progression/ProgressionRules.js [import:static]`
- `scripts/engine/progression/utils/class-grant-ledger-builder.js -> scripts/engine/progression/ProgressionRules.js [import:static]`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/engine/feats/legacy-weapon-proficiency-alias.js [import:static]`
- `scripts/engine/progression/utils/levelup-entitlement-manifest.js -> scripts/utils/logger.js [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/pack-shim.mjs [import:static]`
- `tests/multiclass-scoped-starting-feats.test.mjs -> tests/helpers/pack-shim.mjs [test-import]`

## Dependency edges removed

- `scripts/engine/progression/feats/feat-choice-resolver.js -> scripts/engine/progression/engine/autogrants/class-autogrants.js [import:static]`

