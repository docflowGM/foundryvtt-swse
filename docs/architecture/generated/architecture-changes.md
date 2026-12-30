# Architecture changes since the previous published snapshot

Previous source tree `6275dbcf682ee592…` → `2f86cae29a1e75df…`

| Change | Count |
|---|---:|
| Files added | 3 |
| Files removed | 0 |
| Files modified | 4 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 2 / 0 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `docs/audits/l1-strict-mode-investigation.md`
- `docs/audits/proposed-amendment-wp03-fc001-damage-receipt.md`
- `docs/audits/proposed-amendment-wp23-transaction-integrity.md`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `docs/audits/h1-module-disposition-review.md`
- `scripts/core/settings.js`
- `scripts/engine/store/transaction-engine.js`

## Dependency edges added

- `docs/audits/post-1294/wave20/agent20-transaction-dependency-map.md -> docs/audits/proposed-amendment-wp23-transaction-integrity.md [source-string-reference]`
- `docs/audits/proposed-amendment-wp03-fc001-damage-receipt.md -> data/audits/phase-5c-ratchet/protected-combat-contracts.json [source-string-reference]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/engine/store/transaction-engine.js /systems/foundryvtt-swse/scripts/engine/store/settlement/settlement-service.js`

