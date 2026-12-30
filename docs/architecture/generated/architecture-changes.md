# Architecture changes since the previous published snapshot

Previous source tree `39846647a59e631e…` → `ed58703a684f0f31…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 16 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 1 / 0 |
| Dependency edges added / removed | 37 / 1 |
| Doctor findings new / resolved | 0 / 0 |

## Files added

- `docs/audits/fc024-npc-weapon-readiness/README.md`
- `docs/audits/fc024-npc-weapon-readiness/link-manifest.json`
- `docs/audits/fc024-npc-weapon-readiness/readiness-census.json`
- `tests/fc024-published-npc-weapon-readiness.test.mjs`
- `tests/helpers/npc-weapon-readiness-census.mjs`
- `tools/npc-rebuild/link-npc-weapon-sources.mjs`

## Files modified

- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/chargen.md`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/droids.md`
- `docs/audits/functional-coverage/lifecycle-traces/equipment.md`
- `docs/audits/functional-coverage/lifecycle-traces/progression.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `packs/heroic.db`
- `packs/nonheroic.db`
- `packs/npc.db`

## Directories added

- `docs/audits/fc024-npc-weapon-readiness/`

## Dependency edges added

- `docs/audits/fc024-npc-weapon-readiness/README.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `docs/audits/swse-rules-decisions-pending.md -> docs/audits/fc024-npc-weapon-readiness/README.md [source-string-reference]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> docs/audits/fc024-npc-weapon-readiness/link-manifest.json [source-string-reference]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> docs/audits/fc024-npc-weapon-readiness/readiness-census.json [source-string-reference]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> docs/audits/species-less-actor-repair/eq1-species-repair-manifest.json [source-string-reference]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/combat/rolls/attack-readiness-gate.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/combat/rolls/attack-readiness-gate.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/domain/droids/droid-rules-profile.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/domain/droids/droid-rules-profile.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/combat/action/action-economy-consumption.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/equipment/equipment-state-coordinator.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/equipment/equipment-state-coordinator.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/equipment/equipment-state-reader.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/equipment/equipment-state-reader.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/equipment/species-evidence-adapter.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/engine/equipment/species-evidence-adapter.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/governance/actor-engine/actor-engine.js [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> scripts/governance/actor-engine/actor-engine.js [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/equipment-coordinator-harness.mjs [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/equipment-coordinator-harness.mjs [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/npc-weapon-readiness-census.mjs [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tests/helpers/npc-weapon-readiness-census.mjs [test-import]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tools/npc-rebuild/link-npc-weapon-sources.mjs [import:dynamic]`
- `tests/fc024-published-npc-weapon-readiness.test.mjs -> tools/npc-rebuild/link-npc-weapon-sources.mjs [test-import]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> scripts/domain/droids/droid-rules-profile.js [import:dynamic]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> scripts/domain/droids/droid-rules-profile.js [test-import]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> scripts/engine/equipment/equipment-state-reader.js [import:dynamic]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> scripts/engine/equipment/equipment-state-reader.js [test-import]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> scripts/engine/equipment/species-evidence-adapter.js [import:dynamic]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> scripts/engine/equipment/species-evidence-adapter.js [test-import]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> tests/helpers/ready-weapon-fixture.mjs [import:dynamic]`
- `tests/helpers/npc-weapon-readiness-census.mjs -> tests/helpers/ready-weapon-fixture.mjs [test-import]`

## Dependency edges removed

- `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`

