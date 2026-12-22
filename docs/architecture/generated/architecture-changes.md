# Architecture changes since the previous published snapshot

Previous source tree `1035930747e4342c…` → `16f1e0702debbc61…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 9 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-mechanical-amendment-speed-penalties.md`

## Files modified

- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/proposed-p5c-ratchet-amendment-23.md`
- `docs/audits/shakedown-backlog-2026-12-22.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/engine/abilities/passive/derived-override-engine.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`
- `tests/unified-misc-column.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-mechanical-amendment-speed-penalties.md [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-23.md [source-string-reference]`
- `docs/audits/proposed-p5c-ratchet-amendment-23.md -> docs/audits/phase-5c-immutable-combat-contract-ratchet.md [source-string-reference]`
- `docs/audits/shakedown-backlog-2026-12-22.md -> docs/audits/proposed-mechanical-amendment-speed-penalties.md [source-string-reference]`
- `docs/audits/swse-rules-decisions-pending.md -> docs/audits/proposed-mechanical-amendment-speed-penalties.md [source-string-reference]`
- `tests/unified-misc-column.test.mjs -> scripts/engine/abilities/passive/derived-override-engine.js [import:dynamic]`
- `tests/unified-misc-column.test.mjs -> scripts/engine/abilities/passive/derived-override-engine.js [test-import]`

