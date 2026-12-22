# Architecture changes since the previous published snapshot

Previous source tree `e3a2ddc933f73806…` → `882c9ab2a4abc9c1…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 5 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 5 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/pending-skill-training-dependency.test.mjs`
- `tools/macros/repair-skill-training.js`

## Files modified

- `scripts/apps/progression-framework/shell/progression-finalizer.js`
- `scripts/apps/progression-framework/steps/feat-step.js`
- `scripts/engine/progression/feats/feat-choice-resolver.js`
- `scripts/engine/progression/validation/finalization-prerequisite-validator.js`
- `tests/npc-pr1158-review-corrections.test.mjs`

## Directories added

- `tools/macros/`

## Dependency edges added

- `tests/pending-skill-training-dependency.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-skill-training-dependency.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-skill-training-dependency.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-skill-training-dependency.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tools/macros/repair-skill-training.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`

