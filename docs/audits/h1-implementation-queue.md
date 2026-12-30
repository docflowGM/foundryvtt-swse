# H1 implementation queue — functional packages

Status: **planning artifact; nothing here is authorized.** H1 classification is complete (475/475, checkpoint `6146b7e05`). H1 integration and retirement are **not yet authorized**; every row in the ledger stays a proposal (`executionAuthorized: false`, D-2). This document groups the ledger into functional packages so that 125 INTEGRATE and 225 HOLD rows resolve as a few dozen decisions, not hundreds of projects. Owner decisions are consolidated in `h1-owner-decision-docket.md`; live-Foundry procedures are in `foundry-acceptance-package.md`.

Nothing was reclassified. Ownership boundaries: Phase 5C owns feat mechanics, feat generators and feat normalization hooks; the Unified Dialogue workstream owns the shared dialogue contract; S-1 files are owner-gated.

## 1. Package map (machine-checked)

The map below is parsed by `tests/h1-implementation-queue-complete.test.mjs`: every ledger `dispositionRule` appears in exactly one package and the package sizes sum to the ledger size.

```json
{
  "P01-force-destiny-rules": ["R-HOLD-DESTINY-EFFECTS", "R-HOLD-LEGACY-FORCE-SUITE", "R-HOLD-FORCE-POINT-UTIL", "R-HOLD-FORCE-IMMUTABILITY-HOOK"],
  "P02-combat-rules-automation": ["R-HOLD-COMBAT-AUTOMATION-HOOKS", "R-HOLD-COMBAT-VARIANT-SELECTOR", "R-HOLD-ACTIVE-ABILITY-LIMIT-ROUTER", "R-INTEGRATE-AID-ANOTHER-ADAPTER", "R-REPLACED-BY-COMBAT-ACTIONS-PANEL", "R-REPLACED-BY-CONDITION-ENGINE-UI"],
  "P03-house-rule-family": ["R-HOLD-HOUSERULE-MECHANICS-HUB", "R-INTEGRATE-HOUSERULE-CONFIG-UI"],
  "P04-chargen-progression-rules": ["R-HOLD-CHARGEN-RULES-ENGINE", "R-INTEGRATE-STARTING-EQUIPMENT-GRANTS", "R-HOLD-MULTICLASS-POLICY", "R-HOLD-FOLLOWER-RULES-STEPS", "R-HOLD-PROGRESSION-COMPILER-CHAIN", "R-HOLD-ARMOR-FLAG-MIGRATION"],
  "P05-modifier-talent-effects": ["R-HOLD-TALENT-EFFECTS-TABLE", "R-HOLD-MODIFIER-STACKING-EXTENSIONS"],
  "P06-phase5c-feat-boundary": ["R-FEAT-UNREGISTERED", "R-HOLD-PHASE5C-FEAT-DIALOGS", "R-HOLD-FEAT-STUB-PACK"],
  "P07-gm-tools": ["R-INTEGRATE-GM-WORKSPACE", "R-INTEGRATE-MANUAL-DAMAGE-APP", "R-INTEGRATE-MODIFIER-INSPECTOR", "R-INTEGRATE-ACTOR-REPAIR-ENGINE", "R-INTEGRATE-GOVERNANCE-HUB", "R-INTEGRATE-GM-SUGGESTION", "R-INTEGRATE-GM-SUGGESTION-PRODUCER", "R-INTEGRATE-STOCK-DROID-COMPARISON"],
  "P08-mentor": ["R-INTEGRATE-MENTOR-REFLECTION", "R-INTEGRATE-MENTOR-OVERRIDE-UI"],
  "P09-progression-product-surfaces": ["R-INTEGRATE-PROGRESSION-CONTENT", "R-INTEGRATE-PROGRESSION-FORECAST", "R-INTEGRATE-BUILD-ANALYSIS-DISPLAY", "R-INTEGRATE-DATA-REGISTRIES", "R-INTEGRATE-TALENT-TREE-IDENTITY"],
  "P10-platform-macro-infra": ["R-INTEGRATE-CHAT-COMMANDS", "R-INTEGRATE-MACRO-ROLLS-GLOBAL", "R-INTEGRATE-PHASE5-EXTENSION-HOOKS", "R-INTEGRATE-FOUNDRY-COMPAT-GUARDS", "R-INTEGRATE-CORE-HARDENING-SUITE", "R-INTEGRATE-COSMETIC-SERVICES", "R-INTEGRATE-CHARACTER-EXPORT-MODEL", "R-INTEGRATE-ACTION-AUTHORITY-GROUNDWORK-UTIL", "R-INTEGRATE-VEHICLE-IMPORT-WIZARD"],
  "P11-tested-but-unwired": ["R-TESTED-UNWIRED-FEATURE"],
  "P12-galactic-profile-generators": ["R-F4-GENERATION-HOLD"],
  "P13-retire-replace-candidates": ["R-RETIRED-EXECUTED", "R-COMPAT-WRAPPER", "R-DEPRECATED-SUPERSEDED", "R-UNIMPORTED-BARREL", "R-DUPLICATE-OF-LIVE", "R-DATA-MIRRORED-IN-JSON", "R-REPLACED-BY-MENTOR-RAIL", "R-REPLACED-BY-PROGRESSION-ENTRY", "R-REPLACED-BY-SUMMARY-STEP-NAMING", "R-REPLACED-BY-DROP-RESOLUTION-ENGINE", "R-REPLACED-BY-CUSTOMIZATION-WORKFLOW", "R-REPLACED-BY-CANONICAL-VEHICLE-IMPORT", "R-REPLACED-BY-CLASS-STEP-AVAILABILITY", "R-REPLACED-BY-CANONICAL-TALENT-REGISTRY", "R-REPLACED-BY-TREE-AUTHORITY", "R-REPLACED-BY-BUILD-INTENT-AFFINITY", "R-REPLACED-BY-IN-CLASS-SHEET-LISTENERS", "R-REPLACED-BY-CONTEXT-PANEL-REGISTRY", "R-REPLACED-BY-MUTATE-AND-REPAINT"],
  "P14-retain-and-active": ["R-ACTIVE-AUTHORITY", "R-DEV-TOOLING-HEADER", "R-DEV-DIAGNOSTIC", "R-RETAIN-PHASE5-DIAGNOSTICS", "R-RETAIN-ONE-SHOT-DATA-MIGRATIONS", "R-RETAIN-UI-HELPER-UTILS", "R-RETAIN-TEMPLATE-ID-MIGRATION-UTILS", "R-RETAIN-CLASS-ARCHETYPE-GUARD"]
}
```

| Package | Modules | Gameplay weight | Rules decision? | Live Foundry? | Owner of the work |
| --- | ---: | --- | --- | --- | --- |
| P01 Force and Destiny rules | 8 | high (Force use, Force Points, Destiny) | **yes** | yes (Force use) | this workstream, after ruling |
| P02 Combat rules and automation | 6 | high (turn economy, Aid Another, skill uses) | **yes** | **yes** | this workstream; Aid Another wiring is Phase 5C |
| P03 House-rule family | 11 | high (28 manifest keys claim `wired`) | **yes** | yes | this workstream, after ruling |
| P04 Chargen and progression rules | 12 | high (starting wealth/equipment, multiclass, followers) | **yes** | yes | this workstream, after ruling |
| P05 Modifier and talent effects | 6 | high (stacking, 188-talent table) | **yes** | yes | joint with Phase 5C (overlaps feat convergence) |
| P06 Phase 5C feat boundary | 35 | high | yes (AUD-RQ-FEA-003) | yes | **Phase 5C only** |
| P07 GM tools | 26 | medium (GM workflow) | partly (governance enforcement, suggestion content) | partly | this workstream; placement via Unified Dialogue |
| P08 Mentor | 15 | medium | no | no | this workstream; placement via Unified Dialogue |
| P09 Progression product surfaces | 24 | medium | partly (registries are data content) | partly | this workstream (ProgressionShell) |
| P10 Platform, macro and infra | 23 | low-medium | policy only | partly | this workstream |
| P11 Tested-but-unwired features | 30 | per feature | per feature | per feature | this workstream |
| P12 Galactic profile generators | 150 | low (content library, one consumer decision) | content review | no | this workstream |
| P13 Retire/replace candidates | 53 | none (no new function) | no (macro check only) | partly | this workstream, after owner approval |
| P14 Retain / active | 76 | none | no | no | no action |
| **Total** | **475** | | | | |

## 2. Recommended order

Order is by gameplay correctness first, then player-facing functionality, then GM tooling, then cosmetics and platform surfaces. Steps marked ⛔ cannot start without the named input.

0. **HP recomputation (not an H1 row, highest priority)** — ⛔ live Foundry (acceptance package §2). Then the HP-only registrar from `hp-recompute-registration-matrix.md` §7.
1. **P13 retire/replace** — ⛔ owner approval (one blanket approval per rule family, docket D-13); then run the macro-global check and delete per family with the usual whole-surface removal. Reduces risk and noise for everything below, changes no gameplay.
2. **P02 / P01 / P04 / P03 rules families** — ⛔ owner rulings (docket D-01..D-05). These are the families where a wrong implementation changes printed rules, so nothing is built until each is ruled.
3. **P11 tested-but-unwired** — ⛔ owner ship/supersede answer per domain (docket D-11), then wire the ones marked ship through their existing authority.
4. **P09 progression product surfaces and P08 mentor** — ⛔ owner product answer; both land in ProgressionShell rails.
5. **P07 GM tools** — ⛔ Unified Dialogue contract for placement (the domain operations are already callable).
6. **P10 platform** — ⛔ macro-global policy and live Foundry guard checks; smallest value.
7. **P12 generators** — ⛔ owner-chosen consumer (F4).
8. **P05 / P06** — Phase 5C-owned; this workstream supplies evidence only.

## 3. Package detail

Each package lists: missing or broken functionality; existing V2 authority; what is retained or safely discarded; the rule decision involved; live-Foundry need; and the smallest testable completion criterion. "Discard" always means "proposed, owner-approved, with the whole surface removed", never a unilateral deletion.

### P01 — Force and Destiny rules (8)
- **Missing:** Force Technique/Secret selection at power-use time; Destiny Point spending (no emitter exists); Force Sensitivity-granted power lock (isLocked is written but nothing enforces it); Force Point roll/Dark Side handling in `utils/force-points.js`.
- **V2 authority:** `ForceExecutor.activateForce` / `recoverForcePowers` (proof-gated), `ForcePowerMaintenance` enhancement contracts, live sheet force-suite bindings; Dark Side Score writes through ActorEngine (F-FRC-004 in the acceptance register).
- **Retain / discard:** retain all eight untouched; discard nothing until ruled. Legacy force-suite UI is a retirement candidate only after Technique/Secret selection is ruled.
- **Rules decision:** yes (D-01 Force use, D-02 Destiny, D-03 Force Sensitivity lock). No recommendation on rules content.
- **Live Foundry:** yes (Force use, Dark Side Score).
- **Completion criterion:** per approved ruling, one regression test through `ForceExecutor`/ActorEngine and one acceptance row in the register.

### P02 — Combat rules and automation (7)
- **Missing:** Aid Another action adapter (unregistered); use-limit gate (`AbilityExecutionRouter`/`ActivationLimitEngine`); combat start/turn/end automations; house-rule variant selector. (Legacy `skill-uses.js` retired in Skill Engine cutover stage 6; its applications are accounted for in `docs/audits/skill-engine-skill-data-ledger.md`.)
- **V2 authority:** combat actions panel and `swse-v2-use-action`, combat feature handlers, `ConditionEngine`, `CombatRules`.
- **Retain / discard:** retain; the condition-track component and `combat-action-bar` are REPLACE candidates (low confidence; compare action by action first).
- **Rules decision:** yes (D-04 action economy/use limits, D-05 which combat automations, D-06 variant selector). Aid Another registration is Phase 5C-owned.
- **Live Foundry:** yes (combat turn economy is runtime-risk).
- **Completion criterion:** per ruling, characterization test of the existing turn behavior first, then the change; Foundry combat smoke test.

### P03 — House-rule family (11)
- **Missing:** the mechanics hub (`HouseruleMechanics.initialize()` never runs), the GM configuration chain (`HouserulesConfig`, menus, presets); 28 manifest keys marked `wired` are untrue.
- **V2 authority:** `HouseRuleService` (live reader), settings registered through `houserule-settings.js` and `settings/house-rules.js`.
- **Retain / discard:** settings registration and `HouseRuleService` are live and stay. Hub and config chain: integrate or retire as one family.
- **Rules decision:** yes (D-07, one family-level policy).
- **Live Foundry:** yes (hub check in the acceptance package §3).
- **Completion criterion:** manifest `wired` flags equal runtime truth (testable offline), plus the acceptance rows.

### P04 — Chargen and progression rules (12)
- **Missing:** chargen ability-score methods and starting wealth (`CharacterGenerationEngine`), starting-equipment grants, multiclass RAW/ENHANCED policy, follower detail/feat/human-bonus steps, the second progression compiler chain, armor-flag back-fill migration.
- **V2 authority:** ChargenShell/ProgressionShell, `ProgressionContentAuthority.getStartingCredits`, `evaluateClassEligibility`, `progression-finalizer` (single commit path), `FollowerShell` step list, ModifierEngine armor flags.
- **Retain / discard:** the compiler chain is a parallel authority, so its fate is decided with D-08; never revive beside the finalizer. `equipment-engine` credit writers bypass TransactionEngine and must not be reused.
- **Rules decision:** yes (D-08..D-10).
- **Live Foundry:** yes (finalization is runtime-risk).
- **Completion criterion:** per ruling, a finalizer-plan test (no direct actor writes) and a chargen/level-up Foundry run.

### P05 — Modifier and talent effects (6)
- **Missing:** the 188-talent `TALENT_EFFECTS` table (never applied) and the extension stacking/cap layer.
- **V2 authority:** live `ModifierEngine` with its ordered source registry and feat-modifier contributors; talent normalization is Phase 5C-adjacent.
- **Retain / discard:** retain; activating either risks double counting.
- **Rules decision:** yes (D-12 stacking and bonus-type behavior; reserved to the owner by CLAUDE.md).
- **Live Foundry:** yes.
- **Completion criterion:** owner ruling plus a ModifierEngine breakdown test per effect family.

### P06 — Phase 5C feat boundary (39)
- 35 unregistered feat runtime modules, 3 feat dialogs/schema modules, and the feat stub pack. **Phase 5C only**; this workstream does not touch them. Supply: `feat-hook-registration-evidence.md` and the H1 rows as input.

### P07 — GM tools (26)
- **Missing:** encounter XP calculator, manual damage/heal dialog, modifier inspector, repair proposals UI, governance integrity UI and enforcement gates, GM tactical suggestion/insight monitors (ship or retire as one pair, 12 modules), stock droid comparison.
- **V2 authority:** GM workspace (`GMWorkspaceSurfaceController`), `xp-engine.applyXP`, `DamageEngine`, `ModifierEngine` breakdown, `MissingPrereqsTracker`, `GMApprovalOperationsService`, `ActorEngine`.
- **Retain / discard:** keep the calculation/validation modules callable; do not revive the modal classes (inventory rows 1, 8, 11).
- **Rules decision:** governance enforcement only (blocking level-up on missing prerequisites is rules-bearing; D-14). Suggestion content is unreviewed (D-15).
- **Live Foundry:** only for placement checks.
- **Completion criterion:** each tool reachable from one GM surface calling the existing operation; no new executor.

### P08 — Mentor (15)
- **Missing:** a "Change mentor" control (backend `setMentorOverride` is complete), mentor reflection chain (orchestrator, address engine/policy/profiles, evidence cards, help strings).
- **V2 authority:** ProgressionShell MentorRail, mentor resolver, `ActorEngine.updateActorFlags`.
- **Rules decision:** none. **Live Foundry:** no.
- **Completion criterion:** one control calling `setMentorOverride`; reflection chain either wired to the rail or left retained (D-16).

### P09 — Progression product surfaces (24)
- **Missing:** packaged builds/faction kits/explainability (17), what-if forecast (3), L1 build-analysis display (1), data registries and tree identity table (3).
- **V2 authority:** ProgressionShell + `PrerequisiteChecker` (forecast already delegates to it), `tree-authority.js`, `TalentTreeDB`, `suggestion-context-builder`.
- **Rules decision:** registry contents are data content to confirm (D-17).
- **Live Foundry:** shell checks for any surface that ships.
- **Completion criterion:** per surface that ships, one rail/step integration test; no second prerequisite engine.

### P10 — Platform, macro and infra (23)
- Chat slash commands (direct writes), `game.swse.rolls` macro namespace, third-party extension hooks, Foundry compat guards, core hardening suite (8), cosmetic services, character export model, action-authority groundwork helper, vehicle import wizard.
- **V2 authority:** ActorEngine/TransactionEngine, live roll engine, GM workspace controls, canonical vehicle import.
- **Rules decision:** policy only (D-18 macro globals/slash commands; F-VEH-001 is D-19).
- **Live Foundry:** guards, hardening, cosmetics need console evidence before any registration.
- **Completion criterion:** per approved item, a registration test at the single registration point plus the acceptance row; guards stay unregistered without evidence.

### P11 — Tested-but-unwired features (31)
- Imported only by tests. Domains: combat 7, progression 4, vehicles 4, equipment 3, droids 2, rolls 2, houserules 2, species 2, customization, force, actor-core, abilities, mentor-suggestion (1 each).
- **Retain / discard:** retain until the owner answers ship vs superseded per domain (D-11). The list in the ledger names the V2 equivalent to compare in each case.
- **Completion criterion:** for a "ship" answer, wire through the named authority and add one runtime-reachability test; for "superseded", move to P13.

### P12 — Galactic profile generators (150)
- Content library with no consumer. One decision (D-20): which surface consumes the generators, and whether the pool content needs rules review before it ships. Until answered, nothing is done and no content is edited.

### P13 — Retire/replace candidates (49)
- 15 RETIRE and 34 REPLACE (the other two REPLACE rows, combat-actions panel and condition-track component, sit in P02 because they wait on the combat comparison). All have a named live replacement and machine-verified preconditions (not live, no live non-comment references, replacement live, data mirror and action parity where relevant).
- **Rules decision:** none. **Live Foundry:** only the macro-global check (D-18) and the species-drop question for the three drop-handler modules (D-21).
- **Completion criterion per family:** whole-surface removal (JS, templates, styles, settings, hooks, globals, preloads, manifest), grep for deleted names, `validate-partials`, `validate-data`, CI four-for-four. Never on static reachability alone.

### P14 — Retain and active (74)
- No action. 73 retained as development evidence; `progression-rail-resizer.js` is `ACTIVE_CURRENT_AUTHORITY` (live through an inline template import).

## 4. What would make a package ready to start

A package moves from "queued" to "ready" when its owner decision (docket) is answered and, where marked, its Foundry acceptance rows have recorded results. Until then the only authorized work is evidence, tests and documentation.

## 5. Owner rulings applied (2026-12-05)

All 24 decisions are POLICY SETTLED (see `h1-owner-decision-register.md`, which tracks implemented/tested/certified status separately). Corrections to this queue: P07 GM suggestion/insight rows are **retained dormant for Holopad** (D-15), not retired; P10 gains an approved `game.swse.rolls` facade and slash commands behind a contract (D-18); the vehicle import wizard is TODO only (D-19). Execution is phased: Phase 1 low-risk (D-23, D-07, D-22(B)/(C)), Phase 2 D-13(A) retirements, Phase 3 contracts (D-18, D-16 handoff, D-17), Phase 4 conditional (D-24, D-08).


**2026-12-28 correction (PR #1316, FC-050):** `scripts/infrastructure/hooks/directory-hooks.js` moved from P13 (rule `R-REPLACED-BY-ACTOR-SIDEBAR-LAUNCHERS`, proposed REPLACE) to P14: it is now called from `registerUIHooks` because it also draws the GM NPC creation buttons the sidebar launchers do not provide. The original proposal is preserved on the ledger row as `priorProposal`. P13 is now 54 and P14 one higher.

**2026-12-29 correction (PR #1328, FC-127):** `scripts/utils/movement-normalizer.js` moved from P13 (rule `R-REPLACED-BY-CANONICAL-VEHICLE-IMPORT`, proposed REPLACE) to P14: `custom-vehicle-construction.js` now calls its `parseVehicleSpeedText` to give designed starships their printed speed. The original proposal is preserved on the ledger row as `priorProposal`. P13 is now 53 and P14 75.
