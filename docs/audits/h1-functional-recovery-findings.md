# H1 functional-recovery findings (static evidence; no Foundry runtime)

Read-only investigation following the H1 third pass. Nothing here changes code. "Live" means reachable from `index.js` per the H1 reachability walk; every claim below that depends on runtime behaviour names the Foundry check that would confirm it.

## 0. CI record correction
The Rolling system validation run for `71d6cb541` was **cancelled** (superseded by the push of `39346b4ca`), not passed. The three other suites on `71d6cb541` passed; its local mirror was `fail=0`. Full four-suite status is claimed only for `39346b4ca` once its Rolling run completes.

## 1. Force-power editor: "Spent" and "Discarded" checkboxes — **UX defect (duplicate control), not modified**
- `templates/dialogs/entity/parts/body-force-power.hbs` renders two checkboxes with the identical `name="system.discarded"`; "Spent" is bound to `entityDialog.forcePower.spent`, "Discarded" to `.discarded`.
- `force-power-data-resolver.js` defines `spent: system.discarded === true` and `discarded: system.discarded === true` with a comment that `discarded` is the suite-state authority and the dialog's "Spent" toggle reads and writes it. `force-executor.js` reads/writes only `system.discarded`. There is no `system.spent` field anywhere in `scripts/`.
- So the duplication is **intentional aliasing of one field, but the markup is functionally wrong**: both boxes always show the same state, and since two inputs share a name, clearing only one still submits the other as checked, so the user must clear both to un-discard a power.
- Smallest safe correction (not applied; awaiting your go-ahead since it changes the S-1 editor beyond the approved provenance fields): delete the second checkbox and label the remaining one "Spent / Discarded". Regression: assert exactly one `name="system.discarded"` in the template.

## 2. House-rule mechanics hub is never initialised — **significant functional gap, OWNER_DECISION_REQUIRED**
- `scripts/houserules/houserule-mechanics.js` exports `HouseruleMechanics.initialize()`, which registers: critical-hit variant, condition-track cap, diagonal movement, death system, feint skill, space-combat initiative, `HouseRuleFeatGrants`, and the Grapple, Recovery, ConditionTrack, Flanking, SkillTraining, StatusEffects, Healing, HealingSkillIntegration, ActorSheetEnhancements and BlockMechanical mechanics.
- **No live caller exists**: `grep HouseruleMechanics` finds only the module itself; `index.js`, `init-hooks.js` and the hotfix init never import it. Its only other textual reference is a comment in the unreachable `generation/party-capability.js`.
- The settings are registered and listed in `houserules-manifest.js` and the GM Houserules surface, and the manifest marks them `status: 'wired'`. A static pass over the 154 manifest keys finds:
  - 112 `wired` keys with a live reader outside the settings/UI/houserules folders;
  - **24 `wired` keys read only by unreachable houserule modules or the HealingRules adapter** (`talentEveryLevel`, `retrainingEnabled`, `initiativeRolePriority`, `recoveryEnabled`, `recoveryHPType`, `customRecoveryHP`, `recoveryVitality`, `recoveryRequiresFullRest`, `healingSkillEnabled`, `firstAid*`, `longTermCare*`, `performSurgery*`, `surgeryFailureDamage`, `revivifyEnabled`, `criticalCare*`);
  - 4 `wired` keys with no reader found (`allowAbilityReroll`, `allowDroidDestiny`, `republicCloneAbilityAllocation`, `weaponsOperatorsRollInit`).
- Overlap with live V2 behaviour exists and must be compared per rule before anything is wired: flanking has live readers in `CombatRules`/`CombatEngine`/`enhanced-combat-system`; the GM combat-recovery service (`holonet/subsystems/gm-combat-recovery-service.js`, live, uses `HealingRules`) already offers GM-adjudicated revivify and long-term care via its own flags. Wiring the old hub wholesale would create a second execution authority.
- Recommendation (no rules ruling made): (a) owner decides per mechanic family INTEGRATE vs RETIRE; (b) independent of that, the manifest `status` for the 28 keys above is untrue as written and should be corrected to `unwired`/`partial` once the Foundry check below confirms it (a rules-neutral truthfulness fix, held because the GM surface displays the status and the claim needs runtime confirmation).
- **Foundry acceptance procedure**: with the system loaded, run `CONFIG.SWSE?.diagonalMovement` (expected `undefined` if the hub never ran) and toggle `healingSkillEnabled`, then use Treat Injury on a damaged actor; no HP recovery or chat card from `HealingMechanics` should appear. If either differs, the hub is initialised dynamically and this finding is void.

## 3. `game.swse.rolls` — **the global is not currently created**
- Only `core/rolls-init.js` assigns `game.swse.rolls`, and `initializeRolls()` has no live caller (`grep initializeRolls` finds no other reference; no code, template or test reads `game.swse.rolls`).
- Therefore no world macro can rely on it today, and retiring `rolls-init.js` plus `rolls/{defenses,dice,saves,force-powers}.js` would not change runtime behaviour. `rolls/defenses.js` is additionally marked DEPRECATED in its header; `calculateDefense`/`calculateDamageThreshold` are re-implemented in live `math-utils`/`threshold-engine`.
- Held UNREVIEWED rather than RETIRE because the public API name needs your approval (a macro-compat decision), not because of any runtime dependency. **Foundry check**: console `game.swse.rolls` should be `undefined`.

## 4. XP calculator — minimal implementation specification (not implemented)
- Authority: `engine/progression/xp-engine.js` (`calculateEncounterXP`, `applyXP`, `isXPEnabled`, live) and `engine/shared/xp-system.js` (thresholds, `getXPFromCL` — the live copy the RETIRE candidate `xp-constants.js` duplicates).
- Host surface: `GMWorkspaceSurfaceController` (live) already has per-actor XP grant buttons (`data-workspace-xp-grant`) and a party XP form/presets (`data-party-xp-form`, `data-party-xp-preset`) routed through `applyXP`. There is no CL-based calculator: `calculateEncounterXP` has no UI caller.
- Smallest design: a collapsible "Encounter XP" block in the GM workspace party-XP panel — inputs: list of enemy CLs, party size (default = party actors), average level (default = mean heroic level), GM multiplier; output: per-character XP from `calculateEncounterXP` (read-only), and one button feeding that amount to the existing party-XP handler. No new app, no new XP math, no actor writes except through the existing `applyXP` path. The old `SWSEXPCalculator` app and `xp-calculator.hbs` are then retired whole.
- Rules note: the "level ≤ avgLvl − 5 → XP/10" reduction lives in the live `calculateEncounterXP`; it is existing behaviour and is not changed.
- Prerequisite: product/ownership approval of the placement; tests would be a view-model test over `calculateEncounterXP` inputs plus a template-contains-control test.

## 5. Still UNREVIEWED and what is now known
- Governance UI (`integrity-banner`, `integrity-dashboard`, `rebuild-orchestrator`, `slot-resolution-flow`) and mentor/suggestion engines: unchanged; tracing their consumers is the next batch.
