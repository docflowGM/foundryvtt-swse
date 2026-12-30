# Architecture changes since the previous published snapshot

Previous source tree `83428ce46e019f69…` → `7c81b51d94a06145…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 25 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 30 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `scripts/utils/damage-refusal.js`
- `tests/refused-damage-messages.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/gm.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/apps/damage-app.js`
- `scripts/combat/damage-system.js`
- `scripts/combat/rolls/damage.js`
- `scripts/engine/combat/damage-timing-rider-adapter.js`
- `scripts/engine/feats/grapple-feat-actions.js`
- `scripts/engine/poison/poison-engine.js`
- `scripts/engine/talent/sith-talent-actions.js`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js`
- `scripts/engine/vehicles/vehicle-mine-service.js`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js`
- `scripts/sheets/v2/vehicle-sheet/vehicle-weapon-ops.js`

## Dependency edges added

- `scripts/apps/damage-app.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/damage-system.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/combat/rolls/damage.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/combat/damage-timing-rider-adapter.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/feats/grapple-feat-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/poison/poison-engine.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/talent/sith-talent-actions.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-ion-bomb-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/engine/vehicles/vehicle-mine-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `scripts/holonet/subsystems/gm-combat-recovery-service.js -> scripts/utils/damage-refusal.js [import:static]`
- `tests/refused-damage-messages.test.mjs -> scripts/apps/damage-app.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/apps/damage-app.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/damage-system.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/damage-system.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/rolls/damage.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/combat/rolls/damage.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-engine.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-engine.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-timing-rider-adapter.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/combat/damage-timing-rider-adapter.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/poison/poison-engine.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/engine/poison/poison-engine.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/holonet/subsystems/gm-combat-recovery-service.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/holonet/subsystems/gm-combat-recovery-service.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> scripts/utils/damage-refusal.js [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> scripts/utils/damage-refusal.js [test-import]`
- `tests/refused-damage-messages.test.mjs -> tests/helpers/foundry-shim/preload.mjs [import:dynamic]`
- `tests/refused-damage-messages.test.mjs -> tests/helpers/foundry-shim/preload.mjs [test-import]`

