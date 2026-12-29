# Architecture changes since the previous published snapshot

Previous source tree `0b3a15b0cea87b27…` → `70bdd30867170643…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 4 |
| Files modified | 6 |
| Possible moves (identical content) | 1 |
| Directories added / removed | 2 / 1 |
| Dependency edges added / removed | 24 / 12 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/pending-defects/wave20/agent18-fc029-repro.mjs`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs`
- `tests/pending-defects/wave20/pending-tests/fc001-damage-receipt.pending.mjs`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs`

## Files removed

- `docs/audits/post-1294/wave20/agent18-fc029-repro.mjs`
- `docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs`
- `docs/audits/post-1294/wave20/pending-tests/fc001-damage-receipt.pending.mjs`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/post-1294/wave20/agent15-fc085-second-wind.md`
- `docs/audits/post-1294/wave20/agent20-transaction-dependency-map.md`
- `docs/audits/post-1294/wave20/amendment-FC-001-final.md`
- `docs/audits/post-1294/wave20/fc034-token-effect-investigation.md`
- `docs/audits/skill-check-caller-census.md`

## Possible moves (candidates, not proof of intent)

- `docs/audits/post-1294/wave20/wp23-acceptance.skipped.spec.mjs` → `tests/pending-defects/wave20/wp23-acceptance.skipped.spec.mjs` (identical content id)

## Directories added

- `tests/pending-defects/wave20/`
- `tests/pending-defects/wave20/pending-tests/`

## Directories removed

- `docs/audits/post-1294/wave20/pending-tests/`

## Dependency edges added

- `tests/pending-defects/wave20/agent18-fc029-repro.mjs -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `tests/pending-defects/wave20/agent18-fc029-repro.mjs -> scripts/engine/force/phase6-force-direct-damage.js [test-import]`
- `tests/pending-defects/wave20/agent18-fc029-repro.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/agent18-fc029-repro.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/agent18-fc029-repro.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/agent18-fc029-repro.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> scripts/combat/active-effects-manager.js [import:dynamic]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> scripts/combat/active-effects-manager.js [test-import]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/fc034-token-effect-contract.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/pending-defects/wave20/pending-tests/fc001-damage-receipt.pending.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `tests/pending-defects/wave20/pending-tests/fc001-damage-receipt.pending.mjs -> scripts/combat/damage-system.js [test-import]`
- `tests/pending-defects/wave20/pending-tests/fc001-damage-receipt.pending.mjs -> scripts/ui/chat/chat-interaction-bridge.js [import:dynamic]`
- `tests/pending-defects/wave20/pending-tests/fc001-damage-receipt.pending.mjs -> scripts/ui/chat/chat-interaction-bridge.js [test-import]`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> scripts/engine/combat/SecondWindRules.js [import:dynamic]`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> scripts/engine/combat/SecondWindRules.js [test-import]`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `docs/audits/post-1294/wave20/agent18-fc029-repro.mjs -> scripts/engine/force/phase6-force-direct-damage.js [import:dynamic]`
- `docs/audits/post-1294/wave20/agent18-fc029-repro.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `docs/audits/post-1294/wave20/agent18-fc029-repro.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs -> scripts/combat/active-effects-manager.js [import:dynamic]`
- `docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `docs/audits/post-1294/wave20/pending-tests/fc001-damage-receipt.pending.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `docs/audits/post-1294/wave20/pending-tests/fc001-damage-receipt.pending.mjs -> scripts/ui/chat/chat-interaction-bridge.js [import:dynamic]`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> scripts/engine/combat/SecondWindRules.js [import:dynamic]`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`

