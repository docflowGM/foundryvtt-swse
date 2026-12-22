# Architecture changes since the previous published snapshot

Previous source tree `f055da85e8b28513…` → `06eeaec225119a96…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 22 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 12 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/attack-refused-before-action-spend.test.mjs`
- `tests/roll-async-option-removed.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/progression-framework/shell/footer-explanation.js`
- `scripts/apps/progression-framework/steps/follower-steps/follower-confirm-step.js`
- `scripts/apps/progression-framework/steps/follower-steps/follower-droid-builder-step.js`
- `scripts/apps/progression-framework/steps/talent-step.js`
- `scripts/engine/equipment/equipment-state-reader.js`
- `scripts/engine/force/force-executor.js`
- `scripts/engine/force/phase6-force-direct-damage.js`
- `scripts/engine/poison/poison-engine.js`
- `scripts/engine/species/species-activated-ability-engine.js`
- `scripts/houserules/houserule-mechanics.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/sheets/v2/context/RowTransformers.js`
- `scripts/sheets/v2/droid-actor-sheet.js`
- `scripts/sheets/v2/npc-actor-sheet.js`
- `scripts/ui/shell/gm/LocationSceneBridgeService.js`
- `tests/progression-attribute-footer-rail.test.mjs`
- `tests/progression-global-ask-mentor-footer.test.mjs`
- `tests/weapon-runtime-builder-negative.test.mjs`

## Dependency edges added

- `scripts/sheets/v2/context/RowTransformers.js -> scripts/engine/equipment/equipment-state-reader.js [import:static]`
- `tests/attack-refused-before-action-spend.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/attack-refused-before-action-spend.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/attack-refused-before-action-spend.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/attack-refused-before-action-spend.test.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`
- `tests/attack-refused-before-action-spend.test.mjs -> tools/playtest-bot/offline/offline-env.mjs [import:static]`
- `tests/attack-refused-before-action-spend.test.mjs -> tools/playtest-bot/offline/offline-env.mjs [test-import]`
- `tests/progression-attribute-footer-rail.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-attribute-footer-rail.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:dynamic]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/progression-global-ask-mentor-footer.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Dependency edges removed

- `tests/progression-global-ask-mentor-footer.test.mjs -> scripts/apps/progression-framework/shell/action-footer.js [import:static]`

