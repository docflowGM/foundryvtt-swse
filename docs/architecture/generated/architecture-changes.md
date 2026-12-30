# Architecture changes since the previous published snapshot

Previous source tree `d78c641fe877ad39…` → `83428ce46e019f69…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 19 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 37 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/refused-damage-settles-nothing.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/actors/base/swse-actor-base.js`
- `scripts/combat/damage-system.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/damage-engine.js`
- `scripts/engine/combat/recurring-damage-engine.js`
- `scripts/engine/combat/subsystems/vehicle/vehicle-collisions.js`
- `scripts/engine/feats/grapple-expanded-runtime-patches.js`
- `scripts/ui/chat/chat-interaction-bridge.js`

## Dependency edges added

- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/actors/base/swse-actor-base.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/actors/base/swse-actor-base.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/combat/damage-system.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/canonical-special-effects.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/canonical-special-effects.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/combat-option-resolver.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/combat-option-resolver.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/damage-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/damage-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/grapple-state-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/grapple-state-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/reactions/reaction-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/reactions/reaction-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/recurring-damage-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/recurring-damage-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/starship/subsystem-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/starship/subsystem-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/threshold-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/threshold-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/feats/grapple-expanded-runtime-patches.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/feats/grapple-expanded-runtime-patches.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/poison/poison-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/poison/poison-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> scripts/ui/chat/chat-interaction-bridge.js [test-import]`
- `tests/refused-damage-settles-nothing.test.mjs -> tests/helpers/foundry-shim/preload.mjs [import:dynamic]`
- `tests/refused-damage-settles-nothing.test.mjs -> tests/helpers/foundry-shim/preload.mjs [test-import]`

