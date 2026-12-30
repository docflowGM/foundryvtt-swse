# Architecture changes since the previous published snapshot

Previous source tree `9554b303e93680dc…` → `5d930f419c3c4c10…`

| Change | Count |
|---|---:|
| Files added | 4 |
| Files removed | 0 |
| Files modified | 33 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 21 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-36.md`
- `tests/droid-size-amend-d-derived-sizes.test.mjs`
- `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/actors/derived/defense-calculator.js`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/combat/rolls/attacks.js`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/systems/enhanced-combat-system.js`
- `scripts/combat/systems/grappling-system.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/domain/droids/droid-size-rules.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/grapple-legality-engine.js`
- `scripts/engine/combat/threshold-engine.js`
- `scripts/engine/combat/weapon-control-effects.js`
- `scripts/rolls/roll-config.js`
- `scripts/sheets/v2/context/PanelContextBuilder.js`
- `scripts/ui/combat-stats-tooltip.js`
- `templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs`
- `tests/ecg025c-designated-dodge-and-aoo.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`
- `tests/target-defense-shared-authority.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-36.md [source-string-reference]`
- `scripts/combat/rolls/attacks.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/combat/rolls/enhanced-rolls.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/combat/utils/combat-utils.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/engine/combat/CombatEngine.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/domain/droids/droid-size-rules.js [import:static]`
- `scripts/engine/combat/weapon-control-effects.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs -> templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs [source-string-reference]`
- `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs -> templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs [template-reference]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> scripts/engine/combat/combat-stat-rules.js [import:dynamic]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> scripts/engine/combat/combat-stat-rules.js [test-import]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> scripts/items/weapon-runtime/index.js [import:dynamic]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> scripts/items/weapon-runtime/index.js [test-import]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [import:dynamic]`
- `tests/droid-size-amend-d-light-weapon-wielder.test.mjs -> tests/helpers/weapon-runtime-fixture.mjs [test-import]`

