# Architecture changes since the previous published snapshot

Previous source tree `da0fb4d1fa2810a9…` → `bdd4a05684a4a4da…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 1 |
| Doctor findings new / resolved | 1 / 0 |

## Files modified

- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `packs/beasts.db`
- `packs/droids.db`
- `scripts/engine/abilities/ability-execution-coordinator.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/rolls/roll-config.js`
- `tests/equipment-weight-convergence.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/beasts.db [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/droids.db [source-string-reference]`

## Dependency edges removed

- `tools/generate-stock-droid-certification.mjs -> packs/droids.db [source-string-reference]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/engine/abilities/ability-execution-coordinator.js ./passive/published-rule-passive-adapter.js`

