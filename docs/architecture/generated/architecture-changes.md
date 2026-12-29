# Architecture changes since the previous published snapshot

Previous source tree `9c0b0af5f3286105…` → `c6d4ac4296c6705d…`

| Change | Count |
|---|---:|
| Files added | 8 |
| Files removed | 0 |
| Files modified | 1 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 3 / 0 |
| Dependency edges added / removed | 57 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/post-1294/wave20/amendment-33-D9-tokenless-ship-fire-DRAFT.md`
- `docs/audits/post-1294/wave20/amendment-34-FC030-vehicle-authority-feedback-DRAFT.md`
- `docs/audits/post-1294/wave20/amendment-35-aid-another-attack-side-DRAFT.md`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-action-handler.mjs`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-attack-declared-input.mjs`
- `tests/pending-defects/wave20/d9-ship-fire-declared-target/d9-ship-fire-declared-target.mjs`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs`

## Files modified

- `docs/audits/swse-rules-decisions-pending.md`

## Directories added

- `tests/pending-defects/wave20/aid-another-attack-side/`
- `tests/pending-defects/wave20/d9-ship-fire-declared-target/`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/`

## Dependency edges added

- `docs/audits/post-1294/wave20/amendment-33-D9-tokenless-ship-fire-DRAFT.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-34-FC030-vehicle-authority-feedback-DRAFT.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-34-FC030-vehicle-authority-feedback-DRAFT.md -> lang/en.json [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-34-FC030-vehicle-authority-feedback-DRAFT.md -> packs/ship-combat-actions.db [source-string-reference]`
- `docs/audits/post-1294/wave20/amendment-35-aid-another-attack-side-DRAFT.md -> packs/combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/combat/rolls/enhanced-rolls.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/combat/rolls/enhanced-rolls.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/combat/utils/combat-actions-mapper.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/combat/utils/combat-actions-mapper.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/sheets/v2/character-like-sheet.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> scripts/sheets/v2/character-like-sheet.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-action-handler.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-action-handler.mjs -> tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs [import:static]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-action-handler.mjs -> tests/pending-defects/wave20/aid-another-attack-side/_sheet-harness.mjs [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-attack-declared-input.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-attack-declared-input.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-attack-declared-input.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/pending-defects/wave20/aid-another-attack-side/aid-another-attack-declared-input.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/pending-defects/wave20/d9-ship-fire-declared-target/d9-ship-fire-declared-target.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/pending-defects/wave20/d9-ship-fire-declared-target/d9-ship-fire-declared-target.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-commander.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-commander.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-engineer.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-engineer.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-pilot.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-pilot.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-shields.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/enhanced-shields.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/subsystem-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/subsystem-engine.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/vehicle-turn-controller.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/starship/vehicle-turn-controller.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/vehicle/VehicleRules.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/engine/combat/vehicle/VehicleRules.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [import:dynamic]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`

