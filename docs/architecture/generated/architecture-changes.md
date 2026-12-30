# Architecture changes since the previous published snapshot

Previous source tree `92ee83193bce6c7c…` → `614b8c4737ba235b…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 14 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 6 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/vehicles.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/vehicles/vehicle-installation-service.js`
- `scripts/engine/vehicles/vehicle-logistics-service.js`
- `tests/helpers/vehicle-weapon-world.mjs`
- `tests/vehicle-postcondition.test.mjs`
- `tests/vehicle-universal-phase4e-p31-aftermarket-energy-weapons.test.mjs`
- `tests/vehicle-universal-phase4e-p33-aftermarket-launchers.test.mjs`
- `tests/vehicle-universal-phase4e-p34-point-defense.test.mjs`
- `tests/vehicle-universal-phase4e-p35-vehicle-range.test.mjs`
- `tests/vehicle-universal-phase4e-p9-installation-jobs.test.mjs`

## Dependency edges added

- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/domain/vehicles/vehicle-installation-ledger.js [import:dynamic]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/domain/vehicles/vehicle-installation-ledger.js [test-import]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/engine/vehicles/vehicle-logistics-service.js [import:dynamic]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> scripts/engine/vehicles/vehicle-logistics-service.js [test-import]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/wp23-unblocked-ship-purchase-plan-key.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`

