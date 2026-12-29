# Architecture changes since the previous published snapshot

Previous source tree `9c0b0af5f3286105…` → `92c2d8ad13958341…`

| Change | Count |
|---|---:|
| Files added | 2 |
| Files removed | 0 |
| Files modified | 17 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 22 / 0 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-31.md`
- `tests/droid-size-amend-c-size-readers.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/combat/utils/combat-utils.js`
- `scripts/engine/combat/combat-stat-rules.js`
- `scripts/engine/combat/dual-wield-combat-shape-resolver.js`
- `scripts/engine/combat/grapple-legality-engine.js`
- `scripts/engine/combat/threshold-engine.js`
- `scripts/engine/combat/unarmed-attack-helper.js`
- `scripts/houserules/houserule-flanking.js`
- `scripts/items/weapon-branch-resolver.js`
- `tests/helpers/feat-v2-probes.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-31.md [source-string-reference]`
- `scripts/engine/combat/threshold-engine.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/houserules/houserule-flanking.js -> scripts/domain/droids/droid-size-presentation.js [import:static]`
- `scripts/houserules/houserule-flanking.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/combat/utils/combat-utils.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/combat/utils/combat-utils.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/domain/droids/droid-size-presentation.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/domain/droids/droid-size-presentation.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/combat-stat-rules.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/combat-stat-rules.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/grapple-legality-engine.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/grapple-legality-engine.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/threshold-engine.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/threshold-engine.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/unarmed-attack-helper.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/engine/combat/unarmed-attack-helper.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/houserules/houserule-flanking.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/houserules/houserule-flanking.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/items/weapon-branch-resolver.js [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> scripts/items/weapon-branch-resolver.js [test-import]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> tests/helpers/foundry-shim/preload.mjs [import:dynamic]`
- `tests/droid-size-amend-c-size-readers.test.mjs -> tests/helpers/foundry-shim/preload.mjs [test-import]`

