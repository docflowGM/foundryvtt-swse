# Architecture changes since the previous published snapshot

Previous source tree `180ac792527c0338…` → `49bb018c4dbe4f1c…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 12 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 10 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/houserule-treat-injury-gates.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js`
- `scripts/houserules/houserules-manifest.js`
- `tests/houserule-hide-nonfunctional.test.mjs`
- `tests/houserule-manifest-status-truth.test.mjs`

## Dependency edges added

- `tests/houserule-treat-injury-gates.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/houserule-treat-injury-gates.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/houserule-treat-injury-gates.test.mjs -> scripts/holonet/subsystems/gm-combat-recovery-service.js [import:dynamic]`
- `tests/houserule-treat-injury-gates.test.mjs -> scripts/holonet/subsystems/gm-combat-recovery-service.js [test-import]`
- `tests/houserule-treat-injury-gates.test.mjs -> scripts/houserules/houserules-manifest.js [import:dynamic]`
- `tests/houserule-treat-injury-gates.test.mjs -> scripts/houserules/houserules-manifest.js [test-import]`
- `tests/houserule-treat-injury-gates.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/houserule-treat-injury-gates.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/houserule-treat-injury-gates.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/houserule-treat-injury-gates.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

