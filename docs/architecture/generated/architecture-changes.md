# Architecture changes since the previous published snapshot

Previous source tree `d4984061ac765595…` → `acc8d302b3a95296…`

| Change | Count |
|---|---:|
| Files added | 1 |
| Files removed | 0 |
| Files modified | 24 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 3 / 0 |
| Doctor findings new / resolved | 4 / 0 |

## Files added

- `docs/audits/proposed-p5c-ratchet-amendment-28.md`

## Files modified

- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/engine/combat/damage-component-mitigation.js`
- `scripts/engine/combat/damage-mitigation-manager.js`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js`
- `scripts/engine/effects/armor-usage-resolver.js`
- `scripts/engine/inventory/InventoryEngine.js`
- `scripts/engine/talent/armor-talent-actions.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`
- `scripts/infrastructure/hooks/combat-hooks.js`
- `scripts/items/armor-data-resolver.js`
- `tests/energy-shield-defense-and-activation-authority.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/proposed-p5c-ratchet-amendment-28.md [source-string-reference]`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js -> scripts/engine/combat/damage-type-rules.js [import:static]`
- `scripts/infrastructure/hooks/combat-hooks.js -> scripts/engine/inventory/InventoryEngine.js [import:dynamic]`

## New Doctor findings

- `IMPORT_OUTSIDE_GRAPH scripts/actors/derived/derived-calculator.js /systems/foundryvtt-swse/scripts/items/personal-shield-projection.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/inventory/InventoryEngine.js /systems/foundryvtt-swse/scripts/items/personal-shield-projection.js`
- `IMPORT_OUTSIDE_GRAPH scripts/engine/talent/armor-talent-actions.js /systems/foundryvtt-swse/scripts/items/personal-shield-projection.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/combat/resolvers/shield-mitigation-resolver.js`

