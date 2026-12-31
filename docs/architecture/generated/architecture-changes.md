# Architecture changes since the previous published snapshot

Previous source tree `1169de08ba62db78…` → `fbf719444c66e1f6…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 15 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 15 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/engine/assets/asset-trade-ownership.js`
- `tests/fc117-asset-trade-ownership.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/consolidated-report.md`
- `docs/audits/functional-coverage/entry-point-inventory.md`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/progression/utils/chargen-completion.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `system.json`
- `tests/chargen-completion-guard.test.mjs`

## Dependency edges added

- `scripts/engine/assets/asset-trade-ownership.js -> scripts/engine/store/resale-authority.js [import:static]`
- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/assets/asset-trade-ownership.js [import:static]`
- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/resale-authority.js [import:static]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/fc117-asset-trade-ownership.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/fc117-asset-trade-ownership.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc117-asset-trade-ownership.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc117-asset-trade-ownership.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc117-asset-trade-ownership.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `docs/audits/functional-coverage/lifecycle-traces/skills.md -> templates/actors/npc/v2/partials/npc-concept-content.hbs [source-string-reference]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/assets/asset-trade-ownership.js`

