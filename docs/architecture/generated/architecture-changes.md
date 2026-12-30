# Architecture changes since the previous published snapshot

Previous source tree `eebfe7ed8d970e80…` → `9a48de7a646bec62…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 15 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 16 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-40.md`
- `tests/droid-size-amend-40-two-handed-strength.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/rolls/loadout-preview.js`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/ui/CombatUIAdapter.js`
- `scripts/ui/weapon-tooltip.js`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-40.md [source-string-reference]`
- `scripts/combat/systems/enhanced-combat-system.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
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

