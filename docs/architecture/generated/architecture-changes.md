# Architecture changes since the previous published snapshot

Previous source tree `489f541a0ba3b678…` → `ac0bf7c8efc7abc0…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 1 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files modified

- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `scripts/domain/droids/droid-size-rules.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/rolls/roll-config.js`

## Dependency edges added

- `scripts/engine/combat/combat-stat-rules.js -> scripts/domain/droids/droid-size-rules.js [import:static]`

## Dependency edges removed

- `scripts/rolls/roll-config.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`

