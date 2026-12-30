# Architecture changes since the previous published snapshot

Previous source tree `02e6f8706d95ae0d…` → `a91bf530087247af…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 8 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 7 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `tests/aid-another-attack-declared-input.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/engine/combat/combat-roll-math.js`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/talent-granted-abilities.json [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/skills/skill-feat-resolver.js [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`

## Dependency edges removed

- `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`

