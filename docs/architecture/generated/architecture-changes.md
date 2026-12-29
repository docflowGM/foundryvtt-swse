# Architecture changes since the previous published snapshot

Previous source tree `a1e426684c3228f1…` → `0b3a15b0cea87b27…`

| Change | Count |
|---|---:|
| Files added | 16 |
| Files removed | 0 |
| Files modified | 2 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 2 / 0 |
| Dependency edges added / removed | 37 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/wave20/FC-099-investigation.md`
- `docs/audits/post-1294/wave20/agent13-hotbar.md`
- `docs/audits/post-1294/wave20/agent15-fc085-second-wind.md`
- `docs/audits/post-1294/wave20/agent17-fc087-custom-skills.md`
- `docs/audits/post-1294/wave20/agent18-fc029-force-power-integrity.md`
- `docs/audits/post-1294/wave20/agent18-fc029-repro.mjs`
- `docs/audits/post-1294/wave20/agent19-vehicle-defense-shields.md`
- `docs/audits/post-1294/wave20/agent20-transaction-dependency-map.md`
- `docs/audits/post-1294/wave20/amendment-FC-001-final.md`
- `docs/audits/post-1294/wave20/fc034-token-effect-contract.mjs`
- `docs/audits/post-1294/wave20/fc034-token-effect-investigation.md`
- `docs/audits/post-1294/wave20/pending-tests/fc001-damage-receipt.pending.mjs`
- `docs/audits/post-1294/wave20/pending-tests/fc085-second-wind-swift-check.mjs`
- `docs/audits/post-1294/wave20/wp23-acceptance.skipped.spec.mjs`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/skill-check-caller-census.md`

## Directories added

- `docs/audits/post-1294/wave20/pending-tests/`
- `tests/pending-defects/`

## Dependency edges added

- `docs/audits/post-1294/wave20/agent13-hotbar.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `docs/audits/post-1294/wave20/agent15-fc085-second-wind.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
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
- `tests/fc099-sheet-launch-render-cycle.test.mjs -> docs/audits/post-1294/wave20/FC-099-investigation.md [source-string-reference]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-calculator.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-calculator.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-generation.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/derived/derived-generation.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/v2/vehicle-derived-builder.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/actors/v2/vehicle-derived-builder.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/utils/schema-adapters.js [import:dynamic]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> scripts/utils/schema-adapters.js [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/fc-078-vehicle-reflex-async-overwrite.probe.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> scripts/actors/derived/derived-calculator.js [import:dynamic]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> scripts/actors/derived/derived-calculator.js [test-import]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> scripts/actors/derived/derived-generation.js [import:dynamic]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> scripts/actors/derived/derived-generation.js [test-import]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> scripts/engine/combat/resolvers/shield-mitigation-resolver.js [import:dynamic]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> scripts/engine/combat/resolvers/shield-mitigation-resolver.js [test-import]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/fc-083-personal-shield-item-projection.probe.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

