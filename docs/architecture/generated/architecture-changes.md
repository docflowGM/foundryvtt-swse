# Architecture changes since the previous published snapshot

Previous source tree `8c42f1b9e4d57dea…` → `1447b9109127d5c9…`

| Change | Count |
|---|---:|
| Files added | 0 |
| Files removed | 1 |
| Files modified | 13 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 5 / 6 |
| Doctor findings new / resolved | 1 / 3 |

## Files removed

- `scripts/items/personal-shield-projection.js`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/proposed-p5c-ratchet-amendment-28.md`
- `docs/audits/skill-check-caller-census.md`
- `scripts/actors/derived/derived-calculator.js`
- `scripts/engine/combat/damage-component-mitigation.js`
- `scripts/engine/combat/damage-mitigation-manager.js`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js`
- `scripts/engine/effects/armor-usage-resolver.js`
- `scripts/engine/inventory/InventoryEngine.js`
- `scripts/engine/talent/armor-talent-actions.js`
- `scripts/items/personal-shield-reconciliation.js`

## Dependency edges added

- `scripts/actors/derived/derived-calculator.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/items/personal-shield-reconciliation.js [import:static]`
- `scripts/engine/talent/armor-talent-actions.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/engine/effects/armor-usage-resolver.js [import:static]`

## Dependency edges removed

- `scripts/actors/derived/derived-calculator.js -> scripts/items/personal-shield-projection.js [import:static]`
- `scripts/engine/combat/resolvers/shield-mitigation-resolver.js -> scripts/engine/combat/damage-type-rules.js [import:static]`
- `scripts/engine/inventory/InventoryEngine.js -> scripts/items/personal-shield-projection.js [import:static]`
- `scripts/engine/talent/armor-talent-actions.js -> scripts/items/personal-shield-projection.js [import:static]`
- `scripts/items/personal-shield-projection.js -> scripts/items/armor-data-resolver.js [import:static]`
- `scripts/items/personal-shield-reconciliation.js -> scripts/items/personal-shield-projection.js [import:static]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/engine/effects/armor-usage-resolver.js`

## Resolved Doctor findings

- `ORPHAN_CANDIDATE scripts/items/personal-shield-reconciliation.js`
- `UNUSED_EXPORT_CANDIDATE scripts/engine/combat/resolvers/shield-mitigation-resolver.js`
- `UNUSED_EXPORT_CANDIDATE scripts/items/personal-shield-projection.js`

