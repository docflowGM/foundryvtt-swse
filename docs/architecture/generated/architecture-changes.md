# Architecture changes since the previous published snapshot

Previous source tree `70758704deed34c4…` → `c600afa1b0aa249b…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 32 / 0 |
| Doctor findings new / resolved | 0 / 1 |

## Files added

- `scripts/chat/dc-label.js`
- `tests/chat-dc-label.test.mjs`
- `tests/fc113-class-defense-bonus-readonly.test.mjs`
- `tests/poison-sith-force-point-recurrence.test.mjs`
- `tests/roll-outcome-no-dc-semantics.test.mjs`

## Files modified

- `scripts/engine/customization/tech-specialist-modification-service.js`
- `scripts/engine/force/force-power-maintenance.js`
- `scripts/engine/poison/poison-engine.js`
- `scripts/engine/rolls/swse-roll-engine.js`
- `scripts/engine/talent/lightsaber-talent-actions.js`
- `templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs`
- `templates/actors/character/v2/partials/defenses-panel.hbs`
- `templates/partials/defenses.hbs`

## Dependency edges added

- `scripts/engine/customization/tech-specialist-modification-service.js -> scripts/chat/dc-label.js [import:static]`
- `scripts/engine/force/force-power-maintenance.js -> scripts/chat/dc-label.js [import:static]`
- `scripts/engine/poison/poison-engine.js -> scripts/engine/force/force-point-trigger-registry.js [import:static]`
- `scripts/engine/talent/lightsaber-talent-actions.js -> scripts/chat/dc-label.js [import:static]`
- `tests/chat-dc-label.test.mjs -> scripts/chat/dc-label.js [import:static]`
- `tests/chat-dc-label.test.mjs -> scripts/chat/dc-label.js [test-import]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs [source-string-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs [template-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs [source-string-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2-concept/partials/panels/defenses-panel.hbs [template-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [source-string-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2-concept/partials/panels/misc-column-cell.hbs [template-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2/partials/defenses-panel.hbs [source-string-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/actors/character/v2/partials/defenses-panel.hbs [template-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/partials/defenses.hbs [source-string-reference]`
- `tests/fc113-class-defense-bonus-readonly.test.mjs -> templates/partials/defenses.hbs [template-reference]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> scripts/engine/force/force-point-trigger-registry.js [import:dynamic]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> scripts/engine/force/force-point-trigger-registry.js [test-import]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> scripts/engine/poison/poison-engine.js [import:dynamic]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> scripts/engine/poison/poison-engine.js [test-import]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/poison-sith-force-point-recurrence.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`
- `tests/roll-outcome-no-dc-semantics.test.mjs -> scripts/engine/rolls/swse-roll-engine.js [import:dynamic]`
- `tests/roll-outcome-no-dc-semantics.test.mjs -> scripts/engine/rolls/swse-roll-engine.js [test-import]`
- `tests/roll-outcome-no-dc-semantics.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/roll-outcome-no-dc-semantics.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/roll-outcome-no-dc-semantics.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/roll-outcome-no-dc-semantics.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/force/force-point-trigger-registry.js`

