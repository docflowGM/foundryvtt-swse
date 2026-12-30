# Architecture changes since the previous published snapshot

Previous source tree `da0fb4d1fa2810a9…` → `a0f6c9d79a5e49ad…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 12 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/houserule-hide-nonfunctional.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/core/settings.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserules-manifest.js`
- `scripts/ui/shell/gm/GMHouseRulesSurfaceService.js`
- `templates/apps/houserules/combat.hbs`
- `tests/equipment-weight-convergence.test.mjs`
- `tests/houserule-manifest-status-truth.test.mjs`

## Dependency edges added

- `scripts/houserules/houserule-settings.js -> scripts/houserules/houserules-manifest.js [import:static]`
- `tests/houserule-hide-nonfunctional.test.mjs -> scripts/houserules/houserule-settings.js [import:dynamic]`
- `tests/houserule-hide-nonfunctional.test.mjs -> scripts/houserules/houserule-settings.js [test-import]`
- `tests/houserule-hide-nonfunctional.test.mjs -> scripts/houserules/houserules-manifest.js [import:dynamic]`
- `tests/houserule-hide-nonfunctional.test.mjs -> scripts/houserules/houserules-manifest.js [test-import]`
- `tests/houserule-hide-nonfunctional.test.mjs -> scripts/ui/shell/gm/GMHouseRulesSurfaceService.js [import:dynamic]`
- `tests/houserule-hide-nonfunctional.test.mjs -> scripts/ui/shell/gm/GMHouseRulesSurfaceService.js [test-import]`
- `tests/houserule-hide-nonfunctional.test.mjs -> templates/apps/houserules/combat.hbs [source-string-reference]`
- `tests/houserule-hide-nonfunctional.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/houserule-hide-nonfunctional.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/houserule-hide-nonfunctional.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/houserule-hide-nonfunctional.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

