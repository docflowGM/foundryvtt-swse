# Architecture changes since the previous published snapshot

Previous source tree `180ac792527c0338…` → `9578d84d22a40333…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/wave20/amendment-42-condition-track-houserule-readers-DRAFT.md`
- `tests/houserule-auto-remove-on-rest.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/core/settings.js`
- `scripts/houserules/houserule-settings.js`
- `scripts/houserules/houserule-status-effects.js`
- `scripts/houserules/houserules-manifest.js`
- `tests/houserule-hide-nonfunctional.test.mjs`
- `tests/houserule-manifest-status-truth.test.mjs`

## Dependency edges added

- `scripts/houserules/houserule-settings.js -> scripts/houserules/houserule-status-effects.js [import:static]`
- `scripts/houserules/houserule-status-effects.js -> scripts/utils/responsible-gm.js [import:static]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> scripts/houserules/houserule-status-effects.js [import:dynamic]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> scripts/houserules/houserule-status-effects.js [test-import]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> scripts/houserules/houserules-manifest.js [import:dynamic]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> scripts/houserules/houserules-manifest.js [test-import]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/houserule-auto-remove-on-rest.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `scripts/houserules/houserule-status-effects.js -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`

