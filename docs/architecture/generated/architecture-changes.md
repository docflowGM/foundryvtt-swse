# Architecture changes since the previous published snapshot

Previous source tree `d88a8faaa24a374a…` → `0d4bfc68f7bd9b7f…`

| Change | Count |
|---|---:|
| Files added | 6 |
| Files removed | 0 |
| Files modified | 32 |
| Possible moves (identical content) | 0 |
| Directories added / removed | 0 / 0 |
| Dependency edges added / removed | 70 / 2 |
| Doctor findings new / resolved | 1 / 0 |

## Files added

- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js`
- `tests/aid-another-attack-declared-input.test.mjs`
- `tests/coup-de-grace-amend-32-engine.test.mjs`
- `tests/coup-de-grace-amend-32-workflow.test.mjs`
- `tests/wp23-job-payout-chain.test.mjs`
- `tests/wp23-party-fund-port.test.mjs`

## Files modified

- `data/audits/architecture-census/implementation/feat-mechanical-matrix.json`
- `data/audits/architecture-census/implementation/module-disposition-evidence.json`
- `data/audits/architecture-census/implementation/skill-check-caller-census.json`
- `data/audits/phase-5c-ratchet/protected-combat-contracts.json`
- `data/combat-actions.json`
- `docs/audits/functional-coverage/functional-matrix.md`
- `docs/audits/functional-coverage/functional-registry.json`
- `docs/audits/functional-coverage/lifecycle-traces/combat.md`
- `docs/audits/functional-coverage/lifecycle-traces/commerce.md`
- `docs/audits/functional-coverage/lifecycle-traces/sheet.md`
- `docs/audits/functional-coverage/lifecycle-traces/skills.md`
- `docs/audits/functional-coverage/lifecycle-traces/social.md`
- `docs/audits/functional-coverage/lifecycle-traces/world.md`
- `docs/audits/h1-module-disposition-review.md`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md`
- `docs/audits/skill-check-caller-census.md`
- `docs/audits/swse-rules-decisions-pending.md`
- `packs/combat-actions.db`
- `scripts/actors/v2/character-actor.js`
- `scripts/core/settings.js`
- `scripts/engine/combat/CombatEngine.js`
- `scripts/engine/combat/attack-outcome-resolver.js`
- `scripts/engine/combat/combat-roll-math.js`
- `scripts/engine/combat/damage-resolution-engine.js`
- `scripts/engine/store/settlement/foundry-adapters.js`
- `scripts/engine/store/settlement/settlement-service.js`
- `scripts/governance/actor-engine/damage-condition-orchestration.js`
- `scripts/holonet/subsystems/holonet-messenger-service.js`
- `scripts/sheets/v2/character-like-sheet.js`
- `scripts/ui/combat/combat-outcome-presenter.js`
- `tests/combat-action-explicit-dispatch.test.mjs`
- `tests/phase-5c-ratchet-protected-contracts.test.mjs`

## Dependency edges added

- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/combat-actions.json [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> data/talent-granted-abilities.json [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `docs/audits/phase-5c-immutable-combat-contract-ratchet.md -> packs/combat-actions.db [source-string-reference]`
- `scripts/engine/combat/combat-roll-math.js -> scripts/engine/skills/skill-feat-resolver.js [import:static]`
- `scripts/holonet/subsystems/holonet-messenger-service.js -> scripts/engine/store/settlement/foundry-adapters.js [import:static]`
- `scripts/sheets/v2/character-like-sheet.js -> scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/apps/dialogs/swse-dialog-v2.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/chat/swse-chat.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/combat/damage-system.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/combat/rolls/attack-readiness-gate.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/combat/rolls/damage.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/ConditionTrackRules.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/attack-outcome-resolver.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/combat-stat-rules.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/damage-packet-builder.js [import:dynamic]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/combat/workflow/combat-workflow-result.js [import:static]`
- `scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js -> scripts/engine/inventory/ammo-system.js [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [import:dynamic]`
- `tests/aid-another-attack-declared-input.test.mjs -> scripts/engine/skills/skill-feat-resolver.js [test-import]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:static]`
- `tests/aid-another-attack-declared-input.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> scripts/engine/combat/attack-outcome-resolver.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> scripts/engine/combat/attack-outcome-resolver.js [test-import]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> scripts/engine/combat/damage-resolution-engine.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> scripts/engine/combat/damage-resolution-engine.js [test-import]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> scripts/governance/actor-engine/damage-condition-orchestration.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> scripts/governance/actor-engine/damage-condition-orchestration.js [test-import]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> tests/helpers/feat-v2-probes.mjs [import:dynamic]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> tests/helpers/feat-v2-probes.mjs [test-import]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/coup-de-grace-amend-32-engine.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> data/combat-actions.json [source-string-reference]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> packs/combat-actions.db [source-string-reference]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/combat/utils/combat-actions-mapper.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/combat/utils/combat-actions-mapper.js [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/engine/combat/CombatEngine.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/engine/combat/CombatEngine.js [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/engine/combat/workflow/combat-workflow-registry.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/engine/combat/workflow/combat-workflow-registry.js [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/sheets/v2/character-like-sheet.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/sheets/v2/character-like-sheet.js [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js [import:dynamic]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/coup-de-grace-amend-32-workflow.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/engine/store/transaction-engine.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/engine/store/transaction-engine.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-messenger-service.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [import:dynamic]`
- `tests/wp23-job-payout-chain.test.mjs -> scripts/holonet/subsystems/holonet-storage.js [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/globals.mjs [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/globals.mjs [test-import]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/register.mjs [import:static]`
- `tests/wp23-job-payout-chain.test.mjs -> tests/helpers/foundry-shim/register.mjs [test-import]`
- … 10 more

## Dependency edges removed

- `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md -> docs/audits/swse-rules-decisions-pending.md [source-string-reference]`
- `scripts/engine/combat/CombatEngine.js -> scripts/chat/swse-chat.js [import:dynamic]`

## New Doctor findings

- `UNUSED_EXPORT_CANDIDATE scripts/sheets/v2/character-sheet/coup-de-grace-workflow.js`

