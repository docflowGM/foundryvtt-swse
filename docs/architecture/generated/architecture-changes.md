# Architecture changes since the previous published snapshot

Previous source tree `180ac792527c0338…` → `d38dd3c7499e3704…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 9 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/houserule-chargen-restrictions.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/adapters/default-subtypes.js`
- `scripts/apps/progression-framework/follower-shell.js`
- `scripts/apps/progression-framework/steps/species-step.js`
- `scripts/engine/chargen/ChargenRules.js`
- `scripts/houserules/houserules-manifest.js`
- `tests/houserule-hide-nonfunctional.test.mjs`
- `tests/houserule-manifest-status-truth.test.mjs`

## Dependency edges added

- `scripts/apps/progression-framework/steps/species-step.js -> scripts/engine/chargen/ChargenRules.js [import:static]`
- `tests/houserule-chargen-restrictions.test.mjs -> scripts/engine/chargen/ChargenRules.js [import:dynamic]`
- `tests/houserule-chargen-restrictions.test.mjs -> scripts/engine/chargen/ChargenRules.js [test-import]`
- `tests/houserule-chargen-restrictions.test.mjs -> scripts/houserules/houserules-manifest.js [import:dynamic]`
- `tests/houserule-chargen-restrictions.test.mjs -> scripts/houserules/houserules-manifest.js [test-import]`
- `tests/houserule-chargen-restrictions.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/houserule-chargen-restrictions.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/houserule-chargen-restrictions.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/houserule-chargen-restrictions.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

