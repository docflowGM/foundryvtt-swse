# Architecture changes since the previous published snapshot

Previous source tree `c9ef1cc6807b32c5…` → `4e5bb374fb1b7f99…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 10 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 11 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/engine/vehicles/vehicle-gm-adjudication.js`
- `tests/vehicle-gm-adjudicated-fire.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/combat/rolls/attacks.js`
- `scripts/domain/vehicles/vehicle-attack-preflight.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `scripts/combat/rolls/attacks.js -> scripts/engine/vehicles/vehicle-gm-adjudication.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/domain/vehicles/vehicle-encounter-scale.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/domain/vehicles/vehicle-weapon-damage.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/domain/vehicles/vehicle-weapon-range.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/engine/combat/range-engine.js [import:static]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/engine/vehicles/vehicle-gm-adjudication.js [import:dynamic]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/engine/vehicles/vehicle-gm-adjudication.js [test-import]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/vehicles/vehicle-gm-adjudication.js`

