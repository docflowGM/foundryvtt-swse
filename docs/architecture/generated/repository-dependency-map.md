# SWSE Repository Dependency Map

Source tree digest: `44880eef085fd3e7…`. Static census evidence over tracked files; counts are static import edges between runtime modules (tests and tools excluded). This is a navigation aid, not runtime proof and not a substitute for the V2 contracts or the source.

Full detail: `repository-dependency-graph.json`; diagram: `repository-dependency-map.mmd`; contracts: `docs/architecture/v2-contracts/`.

## Actor core and derived-stat authorities

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| actor-core | 230 | infrastructure (40), combat (25), ui-shell (25), governance (17) | `scripts/governance/actor-engine/actor-engine.js` (509)<br>`scripts/actors/derived/derived-calculator.js` (47)<br>`scripts/actors/derived/level-split.js` (36) | `docs/architecture/v2-contracts/B-ACT-actor-core.md` |
| abilities-effects | 131 | infrastructure (29), actor-core (11), combat (7), equipment (7) | `scripts/engine/abilities/AbilityEngine.js` (47)<br>`scripts/engine/effects/modifiers/ModifierEngine.js` (41)<br>`scripts/engine/effects/modifiers/ModifierTypes.js` (24) | `docs/architecture/v2-contracts/B-ABL-abilities-effects.md` |
| classes | 132 | infrastructure (2), force (1), houserules (1), progression (1) | `scripts/data/classes-db.js` (29)<br>`scripts/engine/registries/classes-registry.js` (25)<br>`scripts/data/class-normalizer.js` (14) | `docs/architecture/v2-contracts/B-CLS-classes.md` |
| species | 270 | infrastructure (8), actor-core (3), combat (3), skills (3) | `scripts/engine/registries/species-registry.js` (39)<br>`scripts/species/species-variant-profile.js` (23)<br>`scripts/engine/species/rage-engine.js` (12) | `docs/architecture/v2-contracts/B-SPC-species.md` |
| rolls | 50 | combat (18), infrastructure (15), chat (11), equipment (9) | `scripts/engine/roll-engine.js` (81)<br>`scripts/rolls/roll-config.js` (31)<br>`scripts/rolls/skills.js` (30) | `docs/architecture/v2-contracts/B-ROL-rolls.md` |
| houserules | 51 | infrastructure (24), combat (10), ui-shell (7), actor-core (5) | `scripts/engine/system/HouseRuleService.js` (92)<br>`scripts/houserules/house-rule-grant-table.js` (8)<br>`scripts/houserules/houserules-manifest.js` (7) | `docs/architecture/v2-contracts/B-HRL-houserules.md` |

## Progression and character creation

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| progression | 617 | infrastructure (214), mentor-suggestion (67), actor-core (57), force (33) | `scripts/engine/progression/utils/snapshot-manager.js` (47)<br>`scripts/apps/progression-framework/shell/progression-finalizer.js` (34)<br>`scripts/apps/progression-framework/shell/progression-reconciler.js` (31) | `docs/architecture/v2-contracts/B-PRG-progression.md` |
| mentor-suggestion | 561 | infrastructure (117), progression (31), actor-core (14), force (8) | `scripts/engine/suggestion/SuggestionService.js` (26)<br>`scripts/engine/mentor/mentor-dialogues.js` (18)<br>`scripts/mentor/mentor-survey-v2/contract.js` (17) | `docs/architecture/v2-contracts/B-MEN-mentor-suggestion.md` |

## Skills, feats, talents and Force

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| skills | 144 | infrastructure (10), progression (5), abilities-effects (4), houserules (4) | `scripts/utils/skill-normalization.js` (28)<br>`scripts/engine/skills/skill-feat-resolver.js` (27)<br>`scripts/engine/skills/skill-enforcement-engine.js` (13) | `docs/architecture/v2-contracts/B-SKL-skills.md` |
| feats | 789 | infrastructure (73), actor-core (56), combat (45), abilities-effects (8) | `scripts/engine/feats/meta-resource-feat-resolver.js` (37)<br>`scripts/registries/feat-registry.js` (33)<br>`scripts/engine/feats/encounter-use-tracker.js` (9) | `docs/architecture/v2-contracts/B-FEA-feats.md` |
| talents | 468 | infrastructure (33), force (18), actor-core (17), rolls (16) | `scripts/data/talent-tree-db.js` (32)<br>`scripts/registries/talent-registry.js` (23)<br>`scripts/data/talent-source-identity.js` (18) | `docs/architecture/v2-contracts/B-TAL-talents.md` |
| force | 358 | infrastructure (38), actor-core (28), combat (12), ui-shell (9) | `scripts/engine/darkside/dsp-engine.js` (35)<br>`scripts/engine/force/force-points-service.js` (20)<br>`scripts/engine/registries/force-registry.js` (17) | `docs/architecture/v2-contracts/B-FRC-force.md` |

## Combat and equipment

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| combat | 497 | equipment (106), actor-core (63), infrastructure (50), vehicles (36) | `scripts/combat/rolls/attacks.js` (71)<br>`scripts/engine/combat/action/action-economy-consumption.js` (67)<br>`scripts/engine/combat/combat-option-resolver.js` (57) | `docs/architecture/v2-contracts/B-CMB-combat.md` |
| equipment | 403 | combat (11), droids (9), infrastructure (9), ui-shell (9) | `scripts/items/weapon-runtime/index.js` (92)<br>`scripts/engine/equipment/combat-readiness.js` (39)<br>`scripts/items/weapon-branch-resolver.js` (36) | `docs/architecture/v2-contracts/B-EQP-equipment.md` |
| customization | 182 | actor-core (17), infrastructure (14), store-economy (14), droids (13) | `scripts/engine/customization/droid-customization-engine.js` (13)<br>`scripts/engine/upgrades/UpgradeService.js` (11)<br>`scripts/apps/customization/item-customization-router.js` (10) | `docs/architecture/v2-contracts/B-CUS-customization.md` |

## Droids, NPCs and vehicles

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| droids | 481 | actor-core (16), infrastructure (12), progression (8), ui-shell (3) | `scripts/data/droid-part-schema.js` (36)<br>`scripts/data/droid-systems.js` (21)<br>`scripts/domain/droids/droid-installed-component-resolver.js` (21) | `docs/architecture/v2-contracts/B-DRD-droids.md` |
| npc-followers | 356 | actor-core (22), infrastructure (16), ui-shell (8), progression (7) | `scripts/allies/faction-registry-service.js` (26)<br>`scripts/apps/follower-creator.js` (17)<br>`scripts/domain/followers/follower-slot-occupancy.js` (17) | `docs/architecture/v2-contracts/B-NPC-npc-followers.md` |
| vehicles | 792 | actor-core (39), combat (39), infrastructure (19), store-economy (10) | `scripts/domain/vehicles/vehicle-installation-ledger.js` (42)<br>`scripts/domain/vehicles/vehicle-weapon-damage.js` (42)<br>`scripts/domain/vehicles/vehicle-modification-effects.js` (28) | `docs/architecture/v2-contracts/B-VEH-vehicles.md` |
| galactic-profiles | 212 | infrastructure (4), npc-followers (3), holonet (2), actor-core (1) | `scripts/generation/lib/weighted-random.js` (56)<br>`scripts/locations/location-registry-service.js` (27)<br>`scripts/generation/npc-concept.js` (13) | `docs/architecture/v2-contracts/B-GAL-galactic-profiles.md` |

## Economy and transactions

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| store-economy | 207 | infrastructure (32), actor-core (14), vehicles (14), equipment (8) | `scripts/engine/store/transaction-engine.js` (60)<br>`scripts/engine/store/ledger-service.js` (26)<br>`scripts/utils/credit-normalization.js` (18) | `docs/architecture/v2-contracts/B-STO-store-economy.md` |

## Holopad, Holonet, chat and GM applications

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| ui-shell | 456 | holonet (89), infrastructure (82), combat (54), equipment (43) | `scripts/apps/dialogs/swse-dialog-v2.js` (61)<br>`scripts/apps/base/base-swse-appv2.js` (26)<br>`scripts/ui/shell/request-shell-render.js` (23) | `docs/architecture/v2-contracts/B-UIS-ui-shell.md` |
| holonet | 98 | games (7), store-economy (5), ui-shell (5), actor-core (4) | `scripts/holonet/contracts/enums.js` (52)<br>`scripts/holonet/subsystems/holonet-storage.js` (38)<br>`scripts/holonet/contracts/holonet-audience.js` (28) | `docs/architecture/v2-contracts/B-HOL-holonet.md` |
| chat | 23 | combat (2), infrastructure (2), rolls (2), holonet (1) | `scripts/chat/swse-chat.js` (162)<br>`scripts/chat/dc-label.js` (4)<br>`scripts/chat/action-chat-engine.js` (2) | `docs/architecture/v2-contracts/B-CHT-chat.md` |
| games | 186 | holonet (8), store-economy (4), progression (1) | `scripts/games/game-session-store.js` (39)<br>`scripts/games/game-notification-service.js` (27)<br>`scripts/games/games/pazaak/pazaak-deck.js` (16) | `docs/architecture/v2-contracts/B-GAM-games.md` |

## Game data, compendiums and registries

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| data-registries | 75 | progression (13), infrastructure (11), talents (4), classes (2) | `scripts/data/prerequisite-checker.js` (23)<br>`scripts/commands/command-registry.js` (11)<br>`scripts/registries/language-registry.js` (8) | `docs/architecture/v2-contracts/B-DAT-data-registries.md` |
| compendium-packs | 77 | — | — | — |
| assets | 110 | — | — | — |
| localization | 25 | — | — | — |

## Governance, permissions, settings and mutation boundaries

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| governance | 93 | infrastructure (30), actor-core (7), abilities-effects (4), houserules (2) | `scripts/governance/sentinel/sentinel-core.js` (29)<br>`scripts/governance/integrity/missing-prereqs-tracker.js` (11)<br>`scripts/governance/governance-system.js` (9) | `docs/architecture/v2-contracts/B-GOV-governance.md` |
| infrastructure | 120 | ui-shell (24), actor-core (16), talents (16), combat (15) | `scripts/utils/logger.js` (625)<br>`scripts/utils/schema-adapters.js` (91)<br>`scripts/core/logger.js` (36) | `docs/architecture/v2-contracts/B-INF-infrastructure.md` |
| settings-config | 12 | houserules (1) | `scripts/settings/custom-content-approval.js` (5)<br>`scripts/constants/capability-slugs.js` (4)<br>`scripts/settings/epic-override.js` (3) | `docs/architecture/v2-contracts/B-SET-settings-config.md` |
| compat-patches | 16 | combat (12), npc-followers (7), actor-core (6), infrastructure (6) | `scripts/patches/attack-dialog-combat-corrections-hotfix.js` (3)<br>`scripts/patches/combat-ui-behavior-hotfix.js` (2)<br>`scripts/patches/follower-orphan-transfer-hotfix.js` (2) | `docs/architecture/v2-contracts/B-PAT-compat-patches.md` |
| migration | 32 | infrastructure (7), actor-core (4), houserules (2), progression (2) | `scripts/migration/dark-side-points-migration.js` (3) | `docs/architecture/v2-contracts/B-MIG-migration.md` |

## Tests, tooling and documentation

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| testing | 80 | — | — | — |
| dev-tooling | 323 | infrastructure (7), droids (3), actor-core (2), progression (2) | `scripts/debug/item-editor-trace.js` (5)<br>`scripts/debug/contract-warning-helper.js` (2)<br>`scripts/tools/force-suggestion-utils.js` (2) | — |
| documentation | 202 | progression (4), classes (2), testing (2) | — | — |
| repo-config | 19 | — | — | — |

## Other / unmapped domains

| Domain | Tracked files | Top outbound domains (static import edges) | Most imported modules | V2 contract |
|---|---:|---|---|---|
| not-in-census | 231 | — | — | — |

## Files outside the census

231 tracked files carry no census domain (non-source assets and generated data). They are in the skeleton but have no domain label.

