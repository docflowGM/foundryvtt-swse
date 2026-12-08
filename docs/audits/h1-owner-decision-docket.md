# H1 owner decision docket

Status: **decision request.** Nothing here is approved. Each entry resolves a whole family of H1 rows (see `h1-implementation-queue.md`), not individual modules. Answering an entry is the only thing that authorizes the work listed under "Approval authorizes".

How to read the recommendations. CLAUDE.md reserves rules content to the project owner and says a recommended ruling is given only when requested. You asked for a recommended default for each decision, so:

- **Product / architecture decisions** carry a real recommendation.
- **Rules decisions** (marked `RULES`) carry a *process default*, normally "keep deferred and automate nothing". That is not a ruling on how the rule works. Rule text is never inferred; where a ruling needs a page reference, the original evidence is in `swse-rules-decisions-pending.md` and the module rows named below.

Answer format: reply with the decision id and `approve default`, `approve alternative <n>`, or your own ruling. Unanswered entries stay deferred and block only their own package.

## 1. Priority order

| Rank | Decision | Why now | Unblocks |
| --- | --- | --- | --- |
| 1 | D-24 HP-only registrar after evidence | Highest-impact open correctness issue (max HP does not follow CON, `hp.bonus`, Toughness or class-item changes) | HP recompute implementation |
| 2 | D-13 Retire/replace approval by family | Removes 49 dead modules with named live replacements; no gameplay change | Smaller surface for every later package |
| 3 | D-07 House-rule family | 28 manifest keys claim `wired` and are untrue | P03 (11 modules) |
| 4 | D-21 Species drop | A species dropped on a live sheet only renames; the legacy handler applied the canonical species | Species overhaul consumer |
| 5 | D-04 / D-05 / D-06 Combat rules | Turn economy, use limits, automations | P02 |
| 6 | D-01 / D-02 / D-03 Force and Destiny | Force use pipeline | P01 |
| 7 | D-09 / D-10 Chargen and progression rules | Starting wealth/equipment, multiclass, followers | P04 |
| 8 | D-11 Tested-but-unwired features | 31 modules with tests but no runtime wiring | P11 |
| 9 | D-14 Governance enforcement | Whether level-up may be blocked by missing prerequisites | P07 governance rows |
| 10 | D-12 Modifier stacking and talent effects | Double-counting risk; overlaps Phase 5C | P05 |
| 11 | D-15..D-20 GM tools, mentor, product surfaces, macros, vehicles, generators | Product placement | P07..P12 |
| 12 | D-22 / D-23 S-1 files and Spent/Discarded checkbox | Housekeeping and a small defect | S-1 hook warning, one UI fix |

## 2. Decisions

Each entry: family and size · the question · recommended default · alternatives · gameplay implications · architectural implications · approval authorizes.

### D-24 HP-only registrar (after the Foundry evidence)
- **Question:** After the acceptance package §2 shows the expected results, may the HP-only registrar be implemented?
- **Recommended default:** approve, conditional on HP-2..HP-6 matching the inference and HP-10 passing. Implement `HPRecomputeHooks.initializeHpOnly()` (or move the trigger set into its own module), keep `featureRuleNormalizationPatch` unregistered, add a deferred retry only if HP-9 confirms the in-flight skip.
- **Alternatives:** (1) leave max HP manual (sheet input plus explicit `recomputeHP` callers only); (2) a full `GovernanceIntegration` activation (not recommended: also registers world settings, per-actor governance init, enforcement log passes and feat normalization).
- **Gameplay:** max HP follows CON/Toughness/class changes automatically instead of only at finalizers and reset.
- **Architecture:** one writer (`ActorEngine.recomputeHP`), one ledger, one registration point (`runtime-bugfix-hotfixes-init.js`); no new mutation path.
- **Approval authorizes:** the registrar change in `hp-recompute-hooks.js` and its registration, with a regression test; nothing in feat files.

### D-13 Retire/replace by family (49 modules, package P13)
- **Question:** Approve retirement/replacement of the families whose preconditions are machine-verified (not live, no live non-comment references, replacement live)?
- **Recommended default:** approve the families in this order, each as one commit with whole-surface removal and four-for-four CI: (a) compatibility wrappers, no-op stub, unimported barrels, data mirrors, duplicates of live modules (RETIRE, 15); (b) mentor-rail replacements, sidebar launchers, summary-step naming, mutate-and-repaint, context-panel registry, in-class sheet listeners; (c) canonical-talent-registry, tree-authority, build-intent-affinity, class-step availability, customization workflow, vehicle import normalizers; (d) the drop-handler trio **only after D-21**.
- **Alternatives:** approve all at once; approve only (a); approve none and keep as development evidence.
- **Gameplay:** none (each has a live equivalent); the species-drop trio is the only family with a behavior difference, hence D-21.
- **Architecture:** removes duplicate authorities. The macro-global check (acceptance package MG-4) must be answered first for any module exposed on a global.
- **Approval authorizes:** deletion of the named families, JS plus templates, styles, settings, hooks, globals, preloads and manifest references, never on static reachability alone (D-2).

### D-07 House-rule family (11 modules; 28 untrue `wired` keys) — `RULES`
- **Question:** For each house-rule key, is it integrated (a live effect) or retired? Is a grouped GM configuration form (`HouserulesConfig`, menus, presets) wanted beyond raw world settings?
- **Recommended default (process):** correct the manifest first so `wired` equals runtime truth (offline-testable, no behavior change), keep the hub inert, and rule on each rule family (flanking, healing, skill training) separately. For the GM form: **do not integrate** until the Unified Dialogue contract exists (inventory row 9).
- **Alternatives:** integrate all (activates `HouseruleMechanics.initialize()`, which changes combat/skill behavior for any world with those settings on); retire all hub modules and the keys.
- **Gameplay:** integrating changes rolls in worlds that already have the settings enabled; retiring removes settings that currently do nothing.
- **Architecture:** `HouseRuleService` stays the single reader.
- **Approval authorizes:** manifest correction now; per-family wiring or retirement only after the per-rule ruling.

### D-21 Species drop (3 modules, P13/P04 boundary) — `RULES` adjacent, species workstream
- **Question:** Should dropping a species onto a live sheet apply the canonical species (publication selection, ability choice, plan transaction with rollback, as the legacy handler did), or stay rename-only (`system.race`/`species` and species flags)?
- **Recommended default (architecture):** route the drop into the species application pipeline the species overhaul is building, so one path owns species application; do not revive the legacy handler.
- **Alternatives:** keep rename-only and treat applying a species as a progression step only; keep both with an explicit confirmation dialog.
- **Gameplay:** determines whether dropping a species grants traits automatically.
- **Architecture:** `DropResolutionEngine.handleSpecies` + `ActorEngine.apply` is the seam; unblocks retirement of `drop-handler`, `drop-service`, `drop-ui`.
- **Approval authorizes:** the chosen routing in the species workstream; then D-13(d).

### D-04 / D-05 / D-06 Combat rules and automation (P02) — `RULES`
- **D-04 use limits:** which authority owns per-round/per-encounter active-ability limits (`AbilityExecutionRouter`/`ActivationLimitEngine`, ForceExecutor/ForcePowerMaintenance, or per-item resource fields)? Default (process): keep deferred; no limit logic is added. Alternatives: adopt the router as the single gate; per-item resource fields only.
- **D-05 combat automations:** which start/turn/end-of-combat automations (`combat-automation.js`) are wanted, if any? Default (process): none until each is specified. Needs a combat Foundry test.
- **D-06 variant selector:** is a house-rule variant layer (`CombatMechanicsEngine`) wanted? Default (process): decide together with D-07; do not wire alone.
- **Gameplay:** combat turn economy and conditions; runtime-risk area.
- **Architecture:** combat feature handlers and `ConditionEngine` stay authoritative; Aid Another registration belongs to Phase 5C.
- **Approval authorizes:** per answer, a characterization test then the change; nothing without it.

### D-01 / D-02 / D-03 Force use, Destiny, Force Sensitivity lock (P01, 8 modules) — `RULES`
- **D-01:** how do Force Techniques and Force Secrets attach to a power at use time (the live pipeline covers specific enhancement contracts only)? Is the legacy selection prompt superseded? Default (process): keep legacy suite unrevived and un-retired until answered.
- **D-02:** Destiny Point spending: rules review pending (the effects handler contains an unresolved Auto Crit question). Default: keep deferred.
- **D-03:** may Force Sensitivity-granted powers be removed while the feat exists (an `isLocked` flag is written but nothing enforces it)? Default: keep unenforced; no GM-edit restriction added.
- **Gameplay:** how Force powers are used and what Force-using characters can edit.
- **Architecture:** `ForceExecutor`/`ForcePowerMaintenance` remain the authority; Force Point spending for `utils/force-points.js` follows the same ruling.
- **Approval authorizes:** a rule-by-rule implementation with a regression test.

### D-09 / D-10 Chargen and progression rules (P04, 12 modules) — `RULES`
- **D-09:** are ability-score methods, starting wealth and droid construction gates and class/background starting equipment to be implemented, and from which source? Default (process): keep as is (live starting credits come from `ProgressionContentAuthority`); no starting-equipment grant is invented. Any integration must go through the finalizer plan, never `equipment-engine`'s direct credit writers.
- **D-10:** does multiclass have a RAW/ENHANCED mode, and do followers get the legacy feat/human-bonus steps? Default: no ENHANCED mode and no extra follower steps until ruled.
- **D-08 (architecture):** compiler/generator path. **Recommended:** retire the second compiler chain after the owner confirms no consumer, so `progression-finalizer` stays the single commit path. Alternative: keep as development evidence.
- **Gameplay:** what characters start with and how followers are built.
- **Approval authorizes:** per answer, a finalizer-plan change plus test, or the retirement of the compiler chain.

### D-11 Tested-but-unwired features (31 modules)
- **Question:** for each domain, ship (wire through the named authority) or superseded (move to retire/replace)?
- **Domains:** combat 7, progression 4, vehicles 4, equipment 3, droids 2, rolls 2, houserules 2, species 2, and one each in customization, force, actor-core, abilities and mentor-suggestion.
- **Recommended default:** answer per domain, not per module. Suggested order: equipment and droids/vehicles reconcilers first (they protect data integrity), combat last.
- **Alternatives:** retain all as development evidence.
- **Approval authorizes:** wiring through the existing authority with a runtime-reachability test, or moving the domain to P13.

### D-14 Governance enforcement (9 modules) — `RULES` adjacent
- **Question:** should level-up be blocked when an actor has unresolved missing prerequisites in the normal enforcement mode, with override/freebuild modes allowed?
- **Recommended default:** do not enable blocking. Offer the integrity banner/dashboard as read-only GM information through a Unified Dialogue surface later; keep the deletion actions routed through `ActorEngine`.
- **Alternatives:** enable the level-up preflight gate in normal mode; enable export marking only.
- **Gameplay:** blocking level-up is a table-facing restriction.
- **Architecture:** never activate `GovernanceIntegration.initialize()` wholesale.
- **Approval authorizes:** if enabled, only the specific gate, registered at one point, with a test.

### D-15 GM suggestion and insight monitors (12 modules)
- **Question:** ship the GM tactical suggestion producer and insight monitors, or retire them together?
- **Recommended default:** retire together after owner approval, unless a GM surface is planned in the Holopad GM workspace. Tactical evaluation content is unreviewed, so no suggestion text is shipped without review.
- **Alternatives:** ship behind one GM surface controller.
- **Approval authorizes:** retirement (D-13 style), or a controller registration with the monitors and producer together.

### D-16 Mentor (15 modules)
- **Question:** add a "Change mentor" control and wire the reflection chain?
- **Recommended default:** add the control (backend `setMentorOverride` is complete) in the ProgressionShell mentor rail or profile once the Unified Dialogue contract exists; keep the reflection chain as retained evidence until the rail needs it.
- **Gameplay:** player-facing mentor choice.
- **Approval authorizes:** the control calling the existing setter.

### D-17 Progression product surfaces (24 modules)
- **Question:** are packaged builds, faction kits, explainability/recovery UX, what-if forecast, L1 build analysis and the data registries intended to ship?
- **Recommended default:** ship the forecast (it delegates to `PrerequisiteChecker`, no second rules engine) only if a rail slot is wanted; defer the rest. Registry data content (talent-tree identities, vehicle categories) needs owner confirmation first.
- **Approval authorizes:** per surface, a ProgressionShell integration test.

### D-18 Macro globals, slash commands, platform surfaces (P10)
- **Question:** is `game.swse.rolls` a supported macro surface? Are chat slash commands (`/damage /heal /sethp /temphp /force /xp /levelup /condition /recalc /rollswse /rest /stamina`) wanted, and GM-only? Should cosmetic services, Foundry compat guards, the hardening suite, the third-party extension hooks and the character export model ship?
- **Recommended default:** no new global; keep macros pointed at documented engines. Do not register slash commands (they use direct writes). Register compat guards and cosmetic services only if Foundry evidence (acceptance package HF-7/HF-8) shows a need. Offer the extension hooks only after a finalizer-commit trigger is agreed.
- **Alternatives:** expose a narrowed `game.swse.rolls` routed through the live roll engine/ForceExecutor; implement slash commands as thin GM-gated callers of existing operations.
- **Approval authorizes:** per item, registration at the single registration point with a test.

### D-19 F-VEH-001 vehicle import wizard
- **Question:** wire `VehicleImportWizard` or retire it in favor of the canonical import chain?
- **Recommended default:** retire the legacy normalizers (D-13(c)) and wire the wizard only if a GM vehicle-import surface is wanted; the nine tests that still pin the normalizers move to the canonical chain first.
- **Approval authorizes:** wiring or retirement.

### D-20 Galactic profile generators (150 modules)
- **Question:** which surface consumes the generator content, and does the pool content need rules review before it ships?
- **Recommended default:** no consumer yet; leave untouched. One consumer decision covers all 150 modules.
- **Approval authorizes:** choosing a consumer, then a content review before any shipping.

### D-12 Modifier stacking and talent effects (6 modules, joint with Phase 5C) — `RULES`
- **Question:** is the extension layer (stacking rules, bonus caps, unified target namespace) or the 188-talent effect-key table wanted?
- **Recommended default (process):** neither; both risk double counting with the live `ModifierEngine`. Stacking and bonus-type behavior is reserved to you by CLAUDE.md.
- **Approval authorizes:** a specific stacking ruling with a ModifierEngine breakdown test.

### D-22 S-1 owner-gated files
- **Question:** approve or reject the 11 staged files in the primary checkout (retirement of `custom-item-dialog`, customization workbench apps and index, `custom-item-dialog.css`; three Holonet emitter changes; two tests), plus the untracked realignment audit docs and tools?
- **Recommended default:** decide per group, not per file: (a) customization app retirements after the Upgrade Workshop check (acceptance package UW-1..UW-3); (b) emitter changes with their test; (c) commit or discard the realignment docs/tools.
- **Approval authorizes:** committing the approved groups from a worktree with their own CI check. Until then nothing in the primary checkout is touched, and the Stop-hook warning is expected.

### D-23 Spent/Discarded duplicate checkbox
- **Question:** remove the duplicate Force power "Spent"/"Discarded" control (both write one field, `system.discarded`)?
- **Recommended default:** approve removal of one control.
- **Gameplay:** a visible duplicate checkbox disappears; stored data unchanged.
- **Approval authorizes:** a template fix plus test in `body-force-power.hbs`.

## 3. Cross-workstream requests (not owner decisions)

- **Phase 5C:** register or retire the 35 unregistered feat runtime modules, feat dialogs and the stub pack; wire the Aid Another adapter beside the droid adapter in `register-feat-runtime.js`; feat wrapper folds.
- **Unified Dialogue:** place the 12 inventory rows against the real contract once it exists (`unified-dialogue-integration-inventory.md`).
- **Cleanup needing delete permission:** the stray remote branch `work`.
