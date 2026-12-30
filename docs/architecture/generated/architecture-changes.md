# Architecture changes since the previous published snapshot

Previous source tree `fafc00f01e13b162…` → `2010587f98a02d84…`

| Change | Count |
|---|---:|
| Files added | 7 |
| Files removed | 0 |
| Files modified | 30 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 62 / 0 |
| Doctor findings new / resolved | 3 / 5 |

## Files added

- `scripts/utils/reflex-defense-incomplete.js`
- `tests/amend-28-39-shield-integration.test.mjs`
- `tests/amend-39-guided-projectile-null-hit.test.mjs`
- `tests/amend-39-hit-consumers-null.test.mjs`
- `tests/amend-39-ion-bomb-null-hit.test.mjs`
- `tests/amend-39-shield-class-attack-stop.test.mjs`
- `tests/amend-39-vehicle-weapon-extras-null-hit.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/actors/derived/defense-calculator.js`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/combat/rolls/attacks.js`
- `scripts/combat/rolls/enhanced-rolls.js`
- `scripts/combat/utils/combat-utils.js`
- `scripts/domain/droids/droid-size-presentation.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/weapon-control-effects.js`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js`
- `scripts/rolls/roll-config.js`
- `scripts/sheets/v2/context/PanelContextBuilder.js`
- `templates/actors/character/v2-concept/partials/panels/defense-breakdown-tooltip.hbs`
- `tests/droid-size-amend-d-incomplete-not-authoritative.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `scripts/engine/combat/combat-stat-rules.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/combat/combat-stat-rules.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/rolls/roll-config.js -> scripts/utils/reflex-defense-incomplete.js [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/real-force-point-engine.mjs [import:static]`
- `tests/amend-28-39-shield-integration.test.mjs -> tests/helpers/real-force-point-engine.mjs [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/combat/rolls/attacks.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ammunition-ledger.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-guided-projectile.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-source-digest.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-source-digest.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-groups.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-groups.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-items.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-stock-weapon-items.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-roll-math.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-roll-math.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-stat-rules.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/combat/combat-stat-rules.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ammunition-service.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ammunition-service.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-projectile-service.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-projectile-service.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> tests/helpers/foundry-stubs.mjs [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> tests/helpers/foundry-stubs.mjs [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> tests/helpers/systems-resolver.mjs [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> tests/helpers/systems-resolver.mjs [test-import]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> tools/build-universal-vehicle-pack-sources.mjs [import:static]`
- `tests/amend-39-guided-projectile-null-hit.test.mjs -> tools/build-universal-vehicle-pack-sources.mjs [test-import]`
- `tests/amend-39-hit-consumers-null.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-39-hit-consumers-null.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ion-bomb.js [import:dynamic]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-ion-bomb.js [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-launcher-capacity.js [import:dynamic]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-launcher-capacity.js [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [import:dynamic]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/domain/vehicles/vehicle-weapon-damage.js [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/engine/roll-engine.js [import:dynamic]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/engine/roll-engine.js [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ion-bomb-service.js [import:dynamic]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> scripts/engine/vehicles/vehicle-ion-bomb-service.js [test-import]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/amend-39-ion-bomb-null-hit.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`
- `tests/amend-39-shield-class-attack-stop.test.mjs -> tests/helpers/fc083-shield-harness.mjs [import:static]`
- `tests/amend-39-shield-class-attack-stop.test.mjs -> tests/helpers/fc083-shield-harness.mjs [test-import]`
- … 2 more

## New Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-28-39-shield-integration.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-hit-consumers-null.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/amend-39-shield-class-attack-stop.test.mjs`

## Resolved Doctor findings

- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige-q2.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-prestige.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-evidence-identity.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-q6-method-inference.test.mjs`
- `DYNAMIC_IMPORT_UNRESOLVED tests/mentor-survey-reflection.test.mjs`

