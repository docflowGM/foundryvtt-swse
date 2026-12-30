# DRAFT protected-contract amendment P5C-RATCHET-AMEND-34: FC-030, structured results for the starship authorities

Wave 20 round 3. Base: main `d644fac87`. **DRAFT. Not approved. No protected file was changed.** Source: the FC-030 section (7) of `/mnt/project-files/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md`, narrowed by the binding rulings below. Evidence labels: source inspection and executed offline tests. No FOUNDRY_TESTED claim.

## 1. Binding rulings

1. State-changing vehicle methods return a structured result with success or failure and a stable reason.
2. Every truthiness-based caller is migrated in the same change.
3. Never create a successful card for an undamaged subsystem, a subsystem that needs a drydock, an already completed turn, a disabled rule or an unavailable shield operation.
4. Do not add invented Mechanics DCs, action costs or repair expenses.
5. For the house-rule Pilot, Commander, Engineer and Shield operations, enforce a cost only after the published or explicitly approved house-rule cost is established.
6. Give an exact file inventory.

CLAUDE.md applies: Claude is an implementer, not an adjudicator. Costs and DCs are a rules question (section 8).

## 2. Verified state on main

Executed: `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs`, 29 checks, 3 PASS, 26 FAIL. The earlier PR 1328 made a switched-off rule explain itself in the sheet binder (`bindVehicleRuleControls`). With the rule on, the authorities still answer with bare values:

| Method (file) | Refusal today | Defect shown by the test |
|---|---|---|
| `SubsystemEngine.repairSubsystem` | `null` for a normal subsystem, `null` for a destroyed one; **no `enabled` gate of its own** (a damaged subsystem is repaired with the rule off) | R1, R2, R3 |
| `VehicleTurnController.advancePhase` | past the last phase calls `endTurn`, rewrites `system.turnState`, returns `null`, posts nothing; every press repeats the write | R4 |
| `VehicleTurnController.startTurn` / `advancePhase` with the rule off | `undefined` / `null` | R5 |
| `EnhancedShields.redistribute`, `focusShields`, `equalizeShields` | with `shields.max` 0 they write zeros and post a "Shields Redistributed" success card (returns `true`); invalid zone and over-capacity return bare `false` | R6 |
| `EnhancedPilot.setManeuver`, `EnhancedCommander.issueOrder`, `EnhancedEngineer.allocatePower`, `reroutePower` | bare `false` for rule off, unknown key, over budget | R7 |
| Callers that ignore the result | `EnhancedEngineer.attemptRepair` posts "Repair Successful!" and returns `success:true` even when `repairSubsystem` refused; `EnhancedPilot.attemptTrickManeuver` posts "Trick Maneuver - Success!" when `setManeuver` refused; `EnhancedCommander.battleAnalysis` reveals target data when `issueOrder` refused | R8 |
| The sheet binder | ignores authority return values, so it cannot say why nothing happened | R9 |

Controls that pass on main and must stay: a real repair posts its card (C0a), a real repair writes only the subsystem tier with no credits, hull, action or expense write even with `enableSubsystemRepairCost` on (C0b), and a successful repair adds no notification beyond the authority card (R9d).

## 3. Proposed contract

Every state-changing method returns:

```
{ ok: true,  status: 'resolved', ...payload }
{ ok: false, status: 'refused', reason: 'STABLE_CODE', message: 'human text', ...detail }
```

`status` uses the AMEND-29 vocabulary (`resolved` or `refused`), so a result maps one to one onto `CombatWorkflowResult` if a workflow ever routes these. The reason codes below are the draft's proposal (illustrative; they must stay stable strings once chosen).

| Method | Failure codes |
|---|---|
| `repairSubsystem` | `RULE_OFF` (the authority gets its own `enabled` check), `NOTHING_TO_REPAIR`, `DESTROYED_NEEDS_DRYDOCK`, `UNKNOWN_SUBSYSTEM`, `NOT_A_VEHICLE` |
| `advancePhase`, `startTurn`, `skipPhase` | `RULE_OFF`, `TURN_COMPLETE` (no `turnState` rewrite, no card), `NOT_A_VEHICLE` |
| `setManeuver` | `RULE_OFF`, `UNKNOWN_MANEUVER`, `NOT_A_VEHICLE` |
| `issueOrder` | `RULE_OFF`, `UNKNOWN_ORDER`, `NOT_A_VEHICLE` |
| `allocatePower`, `reroutePower` | `RULE_OFF`, `OVER_BUDGET`, `INVALID_POWER_LEVEL`, `AT_MINIMUM`, `AT_MAXIMUM`, `SAME_SYSTEM` |
| `redistribute`, `focusShields`, `equalizeShields` | `RULE_OFF`, `NO_SHIELDS` (max 0), `INVALID_ZONE`, `OVER_CAPACITY`, `NEGATIVE_VALUE` |

Rules for every method: a failure writes nothing, spends nothing and posts no success card. The existing `ui.notifications.warn` calls stay (they are the current human text); the same text becomes `message`. A success keeps its current card and payload (for example `{ oldTier, newTier }`) and adds `ok:true`.

The callers that today ignore or truthiness-test the result are migrated in the same change (section 5): `attemptRepair`, `attemptTrickManeuver`, `battleAnalysis` check `.ok` and stop on a refusal; the sheet binder reads the result and notifies `message` on `ok:false` and nothing extra on `ok:true`.

### 3.1 Not changed (binding ruling 4 and 5)

No action cost, Mechanics DC, repair expense or enforcement is added or removed. The DCs already in `attemptRepair` (15, 20) and `battleAnalysis` (15), the "Swift/Standard Action" comments and the uncalled `subsystemRepairCostEnabled()` are left exactly as they are. Cost enforcement waits for the published or explicitly approved cost to be recorded in `FC030-HOUSERULE-COSTS` (register, section 8).

## 4. Exact file inventory

### 4.1 Protected files (6; hashes from `data/audits/phase-5c-ratchet/protected-combat-contracts.json` on main)

| File | sha256 | Change |
|---|---|---|
| `scripts/engine/combat/starship/subsystem-engine.js` | `e65fedbebb85465173e2eaf348ebe482ac510e4710b5ebe8564053935f7e97bc` | `repairSubsystem` structured result and own `enabled` gate |
| `scripts/engine/combat/starship/vehicle-turn-controller.js` | `59b7b8c2aa7cd9488bed9f48ebd736b0c52b65a14f78fb64773501aa622f3e56` | `startTurn`, `advancePhase`, `skipPhase`; no rewrite when complete |
| `scripts/engine/combat/starship/enhanced-pilot.js` | `49fbf0e0eb54c896658bd511055549fc1dd2f5ac1fddad546c7096279e7bd708` | `setManeuver`; `attemptTrickManeuver` honors a refusal |
| `scripts/engine/combat/starship/enhanced-commander.js` | `a3cf57a9f1acdfa9eb104e1e7c6fed3d36f0e83330574ab8d88903c4294ffd97` | `issueOrder`; `battleAnalysis` honors a refusal |
| `scripts/engine/combat/starship/enhanced-engineer.js` | `a2b4561ee361fce7d7d91c398ccba4bd9e317d4744a62db4eb9706298783af18` | `allocatePower`, `reroutePower`; `attemptRepair` honors a `repairSubsystem` refusal |
| `scripts/engine/combat/starship/enhanced-shields.js` | `21b42c167708fe821559de8152e3c32baa61226bb45d4f33dc8a20cfb99080aa` | `redistribute`, `focusShields`, `equalizeShields`, `NO_SHIELDS` |

`scripts/engine/combat/CombatEngine.js` (protected) is **not** edited: `startVehicleTurn` and `advanceVehiclePhase` are one-line pass-throughs that already return whatever the authority returns, and nothing in `scripts/` calls them (R5d proves the structured result passes through). `SubsystemEngine.escalate`, `getAggregatePenalties`, `EnhancedShields.applyDamageToZone` (called by `CombatEngine` and `vehicle-collisions.js`) keep their present contracts: they are engine-internal, not user-facing refusals, and `tests/vehicle-optional-rules-isolation.test.mjs` pins `applyDamageToZone`'s pass-through shape.

### 4.2 Unprotected files, same PR

| File | Change |
|---|---|
| `scripts/sheets/v2/vehicle-sheet/vehicle-rule-controls.js` | Read the result of `deps.run[action]`; on `ok:false` notify `message` (localize key optional); keep the existing rule-off notice |
| `scripts/sheets/v2/vehicle-actor-sheet.js` (run table, lines 564-578) | The `el.dataset?.x && Authority.method(...)` entries return a non-object when the dataset is missing and `power-adjust` returns `undefined`; return a structured `MISSING_TARGET` refusal instead so the binder never receives a bare falsy value |
| `tests/vehicle-optional-rules-isolation.test.mjs` | Lines 23-28 assert bare `false` / `null` with the rules off; migrate to `{ ok:false, reason:'RULE_OFF' }` (the `applyDamageToZone` line 22 stays) |
| `tests/vehicle-rule-controls-fc030.test.mjs` | Extend the binder test: a refusal result notifies `message`, a success result adds nothing |
| `lang/en.json` | Only if the binder localizes reason text (optional) |
| Pending contract | Promote `tests/pending-defects/wave20/fc030-vehicle-authority-feedback/` to `tests/*.test.mjs` |

Verified no change needed: the six `templates/actors/vehicle/v2/partials/*.hbs` (they carry only `data-action` attributes), `vehicle-rules-adapter.js` (reads state only), `GMHouseRulesSurfaceService.js`, `houserules-*.js`, `VehicleRules.js`, `StarshipManeuversEngine.js` (a different engine), `tests/phase5-subtype-context-integrity.test.mjs` (names `SubsystemEngine` only as a forbidden import).

Truthiness callers found (complete list, by grep of `scripts/`, `tests/`, `templates/`): the binder and run table above, `attemptRepair`, `attemptTrickManeuver`, `battleAnalysis` (inside the protected files), and the isolation test's bare-value asserts. `VehicleTurnController.startTurn` calls `resetManeuver`, `resetOrder`, `recharge` internally; those are not user refusals and are unchanged.

## 5. Ship action records without a recorded source (related rule, not edited here)

The 30 records of `packs/ship-combat-actions.db` carry `sourcebook:null` and `page:null`. The Pilot, Commander, Engineer and Shield operations above are house rules with no recorded source. Binding policy for any ship action whose source is not recorded: a **GM-manual card labelled "GM adjudication / source unverified"**, **no automatic cost spend, no claimed mechanic**. The card uses the AMEND-29 `manual` status (`effectApplied: false`). This applies to the HUD ship-action wiring (FC-005), which is a separate amendment and must not wire these records to automation. AMEND-34 changes none of those records.

## 6. Dependencies and ordering

- **AMEND-29**: AMEND-34 aligns its `status` vocabulary with it. No file overlap (`workflow/` versus `starship/`), so it can merge either side of AMEND-29. The FC-005 manual-card rule above does depend on AMEND-29.
- **AMEND-27, AMEND-28**: no file overlap. Manifest `exceptions` and the generated snapshot can conflict textually; re-hash at merge time.
- **AMEND-30 and AMEND-31** (droid combat size readers): no file overlap with `starship/*`.
- **AMEND-33** (D9): independent files; the vehicle attack path does not call these authorities except through existing penalty readers (`getAggregatePenalties`, unchanged).

## 7. Tests (failing first)

`tests/pending-defects/wave20/fc030-vehicle-authority-feedback/fc030-vehicle-authority-feedback.mjs`. Exit 1 on main (3 PASS, 26 FAIL). Failure reasons are the defects in section 2: bare `null` / `false` / `true`, a success card and write for an unavailable operation, a rule-off repair that succeeds, and callers that ignore a refusal. The reason codes are pinned as the draft's proposal and may be renamed with the amendment.

## 8. Rules register

`FC030-HOUSERULE-COSTS` appended to `docs/audits/swse-rules-decisions-pending.md` (`DEFERRED_RULES_REVIEW`, no recommended ruling): action cost, repair expense and the Mechanics and tactics DCs of the optional starship authorities. No cost is enforced until it is answered.

## 9. Questions only the owner can answer

1. Approve the six-file protected scope and the structured-result shape (`ok`, `status`, `reason`, `message`).
2. `FC030-HOUSERULE-COSTS`: which action each house-rule operation costs (if any is enforced), which Mechanics check and expense govern `repairSubsystem`, and whether the existing DC 15 / DC 20 / DC 15 numbers are approved house rules.
3. Should non-GM owners be able to run these controls (permission was not re-traced and is not changed here)?


## Owner decisions of 2026-12-30 (appended; earlier text preserved)

This draft now builds on the merged PR 1341 outcome statuses (`resolved`, `adjudicated`, `manual`, `refused`, `cancelled`; `scripts/engine/combat/workflow/combat-workflow-result.js`). Amendment ids: 32 to 35 as named here; 36 droid size and 37/38 flanking are taken; 39 is the shield attack stop (docs PR 1354); WP-23 uses 40 and up. Register entries: `docs/audits/swse-rules-decisions-pending.md`, section "OWNER RULINGS OF 2026-12-30".

- Decision: FC-030 vehicle feedback returns structured success/failure responses without unverified house-rule costs, skill checks or repair expenses (FC030-HOUSERULE-COSTS stays deferred).
- Decision: every caller of a changed return value must be updated in the same change; the file inventory above must be rechecked for callers.
- Outcome statuses: successes map to `resolved`, refusals to `refused`, and the structured shape should reuse the PR 1341 result helper rather than add a parallel contract.
