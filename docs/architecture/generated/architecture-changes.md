# Architecture changes since the previous published snapshot

Previous source tree `7b43172b3c6e2b1d…` → `c86b7298bfbd9028…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 30 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/flanking-declaration-confirmation.test.mjs`
- `tests/flanking-legacy-token-path-inert.test.mjs`

## Files modified

- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `scripts/combat/rolls/attacks.js`
- `scripts/engine/combat/combat-option-resolver.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/rolls/roll-config.js`
- `tests/attack-bonus-math-integrity.test.mjs`
- `tests/flanking-prevention-published-creatures.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `scripts/engine/combat/combat-option-resolver.js -> scripts/engine/execution/rules/rule-enum.js [import:static]`
- `scripts/engine/combat/combat-option-resolver.js -> scripts/engine/resolution/resolution-context.js [import:static]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/abilities/passive/published-rule-passive-adapter.js [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/abilities/passive/published-rule-passive-adapter.js [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/combat/combat-option-resolver.js [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/combat/combat-option-resolver.js [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/effects/modifiers/ModifierTypes.js [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/effects/modifiers/ModifierTypes.js [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/execution/rules/rule-collector.js [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/engine/execution/rules/rule-collector.js [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/rolls/roll-config.js [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> scripts/rolls/roll-config.js [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/flanking-declaration-confirmation.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/flanking-declaration-confirmation.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/flanking-declaration-confirmation.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/flanking-declaration-confirmation.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [import:dynamic]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> scripts/engine/combat/ui/CombatUIAdapter.js [test-import]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/flanking-legacy-token-path-inert.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`

