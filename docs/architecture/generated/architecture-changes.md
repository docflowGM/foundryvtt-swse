# Architecture changes since the previous published snapshot

Previous source tree `4b9ecf158519eae9…` → `f1625777f02795a5…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 6 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 3 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/proposed-p5c-ratchet-amendment-27.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/engine/combat/SecondWindRules.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`

## Dependency edges added

- `scripts/engine/combat/SecondWindRules.js -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `scripts/engine/combat/SecondWindRules.js -> scripts/engine/combat/action/action-economy-persistence.js [import:dynamic]`
- `scripts/engine/combat/SecondWindRules.js -> scripts/engine/combat/action/action-engine-v2.js [import:dynamic]`

## Dependency edges removed

- `scripts/governance/actor-engine/damage-condition-orchestration.js -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `scripts/governance/actor-engine/damage-condition-orchestration.js -> scripts/engine/combat/action/action-economy-persistence.js [import:dynamic]`
- `scripts/governance/actor-engine/damage-condition-orchestration.js -> scripts/engine/combat/action/action-engine-v2.js [import:dynamic]`

