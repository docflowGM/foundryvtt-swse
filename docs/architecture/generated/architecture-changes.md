# Architecture changes since the previous published snapshot

Previous source tree `d88a8faaa24a374a…` → `cf42b7db4cb431f4…`

| Change | Count |
|---|---:|
| Files added | 5 |
| Files removed | 0 |
| Files modified | 21 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 39 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/engine/vehicles/vehicle-gm-adjudication.js`
- `tests/aid-another-attack-declared-input.test.mjs`
- `tests/vehicle-gm-adjudicated-fire.test.mjs`
- `tests/wp23-job-payout-chain.test.mjs`
- `tests/wp23-party-fund-port.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/combat/rolls/attacks.js`
- `scripts/core/settings.js`
- `scripts/domain/vehicles/vehicle-attack-preflight.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/talent-granted-abilities.json [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `scripts/combat/rolls/attacks.js -> scripts/engine/vehicles/vehicle-gm-adjudication.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/skills/skill-feat-resolver.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/domain/vehicles/vehicle-encounter-scale.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/domain/vehicles/vehicle-weapon-damage.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/domain/vehicles/vehicle-weapon-range.js [import:static]`
- `scripts/engine/vehicles/vehicle-gm-adjudication.js -> scripts/engine/combat/range-engine.js [import:static]`
- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/chat/swse-chat.js [import:dynamic]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/chat/swse-chat.js [test-import]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/engine/vehicles/vehicle-gm-adjudication.js [import:dynamic]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> scripts/engine/vehicles/vehicle-gm-adjudication.js [test-import]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [import:static]`
- `tests/vehicle-gm-adjudicated-fire.test.mjs -> tests/helpers/vehicle-weapon-world.mjs [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [import:dynamic]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/foundry-adapters.js [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/slot-chain.js [import:dynamic]`
- `tests/wp23-party-fund-port.test.mjs -> scripts/engine/store/settlement/slot-chain.js [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/wp23-sim-world.mjs [import:static]`
- `tests/wp23-party-fund-port.test.mjs -> tests/helpers/wp23-sim-world.mjs [test-import]`

## Dependency edges removed

- `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/vehicles/vehicle-gm-adjudication.js`

