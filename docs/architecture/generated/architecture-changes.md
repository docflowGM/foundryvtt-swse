# Architecture changes since the previous published snapshot

Previous source tree `91c28abdbd60653b…` → `2f84b8b0d8ea28e9…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 1 |
| Files modified | 7 |
| Possible moves (identical content) | 1 |
| Directories added / removed | 1 / 1 |
| Dependency edges added / removed | 7 / 7 |
| Doctor findings new / resolved | 1 / 1 |

## Files added

- `scripts/engine/actions/aid-another/aid-another-binding.js`

## Files removed

- `scripts/engine/aid-another/aid-another-binding.js`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/combat/rolls/attacks.js`
- `scripts/engine/combat/combat-roll-math.js`
- `tests/amend-44-aid-another-binding.test.mjs`

## Possible moves (candidates, not proof of intent)

- `scripts/engine/aid-another/aid-another-records.js` → `scripts/engine/actions/aid-another/aid-another-records.js` (identical content id)

## Directories added

- `scripts/engine/actions/aid-another/`

## Directories removed

- `scripts/engine/aid-another/`

## Dependency edges added

- `scripts/combat/rolls/attacks.js -> scripts/engine/actions/aid-another/aid-another-binding.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/engine/actions/aid-another/aid-another-records.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `scripts/engine/actions/aid-another/aid-another-binding.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/actions/aid-another/aid-another-records.js [import:static]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/actions/aid-another/aid-another-binding.js [import:dynamic]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/actions/aid-another/aid-another-binding.js [test-import]`

## Dependency edges removed

- `scripts/combat/rolls/attacks.js -> scripts/engine/aid-another/aid-another-binding.js [import:static]`
- `scripts/engine/aid-another/aid-another-binding.js -> scripts/engine/aid-another/aid-another-records.js [import:static]`
- `scripts/engine/aid-another/aid-another-binding.js -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `scripts/engine/aid-another/aid-another-binding.js -> scripts/governance/actor-engine/actor-engine.js [import:static]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/aid-another/aid-another-records.js [import:static]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/aid-another/aid-another-binding.js [import:dynamic]`
- `tests/amend-44-aid-another-binding.test.mjs -> scripts/engine/aid-another/aid-another-binding.js [test-import]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/actions/aid-another/aid-another-binding.js`

## Resolved Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/aid-another/aid-another-binding.js`

