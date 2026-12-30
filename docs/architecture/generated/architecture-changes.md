# Architecture changes since the previous published snapshot

Previous source tree `82849a53e494587d…` → `2e1c094a24a124c9…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 19 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 44 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-40.md`
- `tests/droid-size-amend-40-callers.test.mjs`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `data/audits/weapon-phase-5d-h-closure-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/combat/rolls/attacks.js`
- `scripts/combat/rolls/damage.js`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/rolls/loadout-preview.js`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/ui/CombatUIAdapter.js`
- `scripts/ui/weapon-tooltip.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-40.md [source-string-reference]`
- `scripts/combat/systems/enhanced-combat-system.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/combat/rolls/loadout-preview.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/combat/rolls/loadout-preview.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/combat/utils/combat-utils.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/combat/utils/combat-utils.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/inventory/ammo-system.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/inventory/ammo-system.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/ui/weapon-tooltip.js [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> scripts/ui/weapon-tooltip.js [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/droid-size-amend-40-callers.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/combat/rolls/damage.js [import:dynamic]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/combat/rolls/damage.js [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/engine/combat/combat-stat-rules.js [import:dynamic]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/engine/combat/combat-stat-rules.js [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`

