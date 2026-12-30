# P5C-RATCHET-AMEND-42 (DRAFT, not approved, not implemented): condition-track house-rule readers

Status: DRAFT for owner review. No protected file is changed by this document. No label applied, no approval claimed. Ids 38-41 belong to other work.
Source analysis: Wave 20 R5 condition/death/recovery house-rule restore (`houserule-restore-condition-death.md`, local).

## Slice A. Delete the dead `conditionTrackEnabled` branch (recommended)
Problem: `conditionTrackEnabled` is registered as a boolean (default false). Two protected readers read it as `houseRules.conditionTrackEnabled?.enabled ?? true` from `HouseRuleService.getAll()` (raw values), so the property is always undefined and the result is always `true`:
- `scripts/engine/combat/ConditionEngine.js:58` (live; calculateConditionStep)
- `scripts/engine/combat/CombatMechanicsEngine.js:135` (unreachable module per the liveness audit)
Just fixing the read would turn the standard condition track OFF for every default world. Proposed change: delete the `conditionEnabled` variable and its early-return "disabled" branch in both files (behavior is unchanged: the track is always on). The setting then has no meaning and stays hidden (manifest `unwired`); retiring its registration needs separate owner approval.
Tests: ConditionEngine returns the enabled result when the setting is false, true, or unregistered; no `conditionTrackEnabled` read remains in protected files.
Protected files touched: ConditionEngine.js, CombatMechanicsEngine.js (both under `scripts/engine/combat/**`). Manifest exceptions with sha256/previousSha256/approvalRef required.

## Slice B. `conditionTrackCap` per-hit cap (optional, text fully defines it)
Text: "Maximum condition track steps that can be moved by a single hit. Set to 0 for unlimited (RAW)." Default 0 = no change. Reader today: `ConditionTrackRules.conditionTrackCapValue` (protected, no caller). Consumer would be the single damage-to-condition-step application in `scripts/governance/actor-engine/damage-condition-orchestration.js` (protected) clamping the steps from one damage event; it must not affect `getConditionStepCap` (the track length, a different concept) or non-damage CT moves (Second Wind, Treat Injury).
Tests: cap 0 unchanged; cap 1 clamps a 2-step threshold hit to 1; Coup de Grace / death path not clamped.
Open point for the owner: does the cap apply to persistent steps and to Double Threshold -2? (Not stated in the text.)

## Slice C. `enableGlancingHit` wiring (optional, owner confirmation needed)
Text: "When an attack hits by margin <= 1, damage is halved. CT penalty only applies if halved damage still >= DT." `ThresholdEngine.isGlancingHit` encodes "total >= defense and <= defense + 1" and has no external caller. Consumer would be the attack outcome / damage resolution path (`scripts/engine/combat/**`, `scripts/combat/**`). Ask: confirm that "hits by margin <= 1" means a total equal to or one above the defense, and that the halving happens after shields (as `applyGlancingReduction` documents).

## Not in this amendment
Death system (HR-DEATH-001), condition track variants/start damage/progression (HR-CT-001), auto-apply (HR-CT-002): rules decisions, see the register. No death hook is added (AMEND-32 / CDG-RD-009 stay the single death authority).
