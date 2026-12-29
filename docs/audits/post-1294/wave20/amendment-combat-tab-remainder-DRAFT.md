# DRAFT protected-contract amendment: Combat tab / Token HUD / vehicle controls remainder (FC-005, FC-033, FC-030) and the D9 ship-targeting workflow

Wave 20 round 2, agent b02. Base: main `bef3f2872` (includes PR 1326 `bb0dca8a3` and PR 1328 `5d8321895`). **DRAFT. Not approved. No protected file was changed.** Amendment ids are not assigned here (`P5C-RATCHET-AMEND-26` is already provisionally claimed by the FC-001 draft and the WP-23 draft; this one needs its own id from Doc).

Evidence labels: source inspection of main, and executed offline tests (production code under the Foundry shim; section 9). No FOUNDRY_TESTED claim. Rulebook: `/mnt/project-files/Core Rulebook_djvu.txt` (OCR, no printed page numbers; cited by section heading only; several words in the Coup de Grace passage are lost to OCR, flagged in section 7).

Owner decisions honored (2026-12-29): **D9** (ship fire at a declared target, no map or token, GM-adjudicated), **D10** (manual only where a GM must genuinely adjudicate; Coup de Grace is not manual-only; attack, damage, healing, Reload and Second Wind are implemented).

---

## 0. Summary

| Finding | What PR 1326 / 1328 fixed (unprotected, on main) | What still fails on main | Protected? |
|---|---|---|---|
| FC-033 | The runner routes by declared identity; undeclared actions are refused before economy is spent; no more Acrobatics/Endurance/Stealth/unarmed-attack substitution | 27 of the 49 shipped combat-action records are refused with "no automated handler"; the refusal still comes back to callers as a **success envelope**; Coup de Grace, Second Wind and Aid Another (all with published, determinable or declared mechanics) are among the refused | Mostly: Coup de Grace attack path, registry result contract, CombatEngine legacy twin. Second Wind via the FC-085 amendment. The declared-identity data and sheet handlers are unprotected |
| FC-005 | HUD click no longer calls the undefined `SWSECombat.runCombatAction`; it uses the sheet's gated runner | The HUD is the only screen that lists the 30 ship actions, and clicking one does **nothing and says nothing** (key not found in the character catalog). All 30 ship records are `executable:false` with no resolver | Ship action resolvers and the registry/normalizer contract are protected; HUD wiring and pack data are not |
| FC-030 | A switched-off house rule now explains itself; the open tab survives a redraw | With the rule ON, the authorities still answer "nothing happened" with a bare `null`/`false` and no message (repair of an undamaged or destroyed subsystem; advancing a finished turn) | Yes: `scripts/engine/combat/starship/*` return contract |
| D9 | nothing | A ship attack with no tokens is refused at the firing-arc gate and again at the range gate; no declared-target path exists | Yes: `attacks.js` gate sequence, `vehicle-attack-range.js`; the arc preflight module is unprotected |

---

## 1. Verified current state on main

### 1.1 FC-033: routing outcome of all 49 catalog records (executed survey, real sheet runner, real registry, real eligibility gate)

Source: `packs/combat-actions.db` normalized by `CombatActionsMapper._normalizeAction`. Result categories: routed (16), refused by an eligibility gate that works as designed (6), refused with "no automated handler" (27).

- **Routed and working (16):** Attack (single), Area Attack, Autofire, Charge, Disarm (all declared `attack`), Full attack, Grapple / Grab, Grapple Check, Escape Grapple, Release Grapple, Feint, Tumble, First Aid / Revivify / Treat Injury, Reload, Fight defensively, Aim.
- **Eligibility-gated, correct (6):** Burst Fire (needs the feat), Pin / Trip / Throw / Crush (need their feats), Feign Haywire (droid rule). Not defects.
- **Refused, no declared handler (27):** Second Wind, Aid another, Coup de Grace, Run, Fall prone, Stand up from prone, Drop an item, Switch Weapon Mode, Manipulate an item, Draw or Holster Weapon, Activate an item, Recover, Ready an action, Disengage / Withdraw, Move your speed / Move action, Brace Autofire-Only Weapon, Snipe, Maiming Foes, Draw concealed item, Escape bonds / Escape net, Use Computer, Use the Force, Perception / Notice, Create a Diversion to Hide, Anticipate Enemy Strategy, Treat Poison, Ready or Recovery actions for vehicles.

Two refusals are worse than "not yet implemented", because they sit on records that already **declare** a handler:

- `Second Wind` declares `resolutionMode: secondWind` and `Aid another` declares `aidAnother`. The sheet handler table (`character-like-sheet.js:6546,6548`) maps both to `routeLegacy`, which re-enters `_runCanonicalCombatAction`, which has no branch for either; `classifyCombatActionDispatch` returns `unsupported`. Before PR 1326 the same two fell through to `CombatEngine.executeAction` and logged "No item action handler" / did nothing. They have never worked from the Combat tab.
- The refused action comes back as success. `CombatWorkflowRegistry.execute` wraps any handler return, including `null` (refusal, user cancel, nothing done), in `CombatWorkflowResult.ok(payload)`, and the sheet returns `result?.payload ?? result`, i.e. a truthy `{success:true, payload:null}` envelope. Verified: `Run`, `Fall prone`, `Drop an item` all return `success:true` while spending nothing and doing nothing. This conflicts with D10 ("never report an unperformed effect as succeeded") for any caller that reads the result (hotbar, Token HUD, future macros).

Dead and misleading legacy path: `CombatEngine.executeAction` still routes `combat:N` keys (index 9 = Coup de Grace) to `CombatEngine.executeCoupDeGrace`. No catalog record or sheet row produces a `combat:` key (the catalog keys are slugs such as `coup-de-grace`), so the path is unreachable, yet it exists as a second, non-canonical Coup de Grace implementation (section 4.2).

### 1.2 FC-005

- `scripts/apps/combat-action-browser.js` `_executeAction` resolves the clicked key with `CombatActionsMapper.getAllCombatActions()`, which holds only character combat actions. The Vehicle tab is filled from `getActionsForCrewPosition()` (the 30 `packs/ship-combat-actions.db` records). A ship key is never found, and the handler returns without a message. Executed: a vehicle actor clicking "Fire Weapon" produces no notification and no run.
- All 30 ship records carry `executable:false` and no `resolutionMode`; `CombatActionsMapper._normalizeShipAction` does not forward either field. No ship-action resolver exists; the vehicle sheet defines no `_runCanonicalCombatAction`.
- Provenance caution (needs a register entry, section 7): the ship records have `sourcebook:null`, `page:null`, and some text contradicts the canonical vehicle attack formula (Fire Weapon: "use ship's attack bonus or your own Pilot skill" versus `vehicle-attack-math.js`: gunner BAB + vehicle INT + range + misc). They must not be wired to automation as written.
- `aid-another-action-adapter.js` `registerAidAnotherActionAdapter` has no caller and must stay unregistered (section 4.3).

### 1.3 FC-030

`bindVehicleRuleControls` (PR 1328) handles "rule off". With the rule **on**, executed against the real authorities wired as `vehicle-actor-sheet.js` wires them:

- `SubsystemEngine.repairSubsystem` returns `null` for an already-normal subsystem and for a destroyed one, no message; also **has no `enabled` gate itself** (the sheet gate in PR 1328 is the only one) and no Mechanics check, action or cost, although `VehicleRules.subsystemRepairCostEnabled()` exists and has no caller. See register proposal R-7.
- `VehicleTurnController.advancePhase` past the last phase calls `endTurn`, rewrites `turnState`, returns `null`, posts nothing; pressing it again repeats the write.
- The binder ignores authority return values, so it cannot say why nothing happened. A generic "had no effect" from the binder would be unreliable, because the reason is known only to the authority. This is why the remainder is protected-side.
- Not re-traced: whether non-GM owners can run these controls, and whether Pilot/Engineer/Shield actions should consume action economy. The authorities' doc comments say "Swift Action"/"Standard Action" but spend nothing. These house rules have no verified printed source in this review; not claimed as defects (R-7).

### 1.4 D9 (ship fire without token)

`rollAttack` (`attacks.js` ~930-985): (1) `authorizeVehicleAttackBeforeCosts` (`scripts/domain/vehicles/vehicle-attack-preflight.js`, unprotected) needs a target with an id and `isTargetWithinVehicleArc` needs both tokens; (2) `resolveVehicleAttackRange` (`vehicle-attack-range.js`, hashed) needs both tokens, a grid and a scale; (3) `getTargetActorFromOptions`. Executed: with a token-less target the first refusal is `TARGET_OUTSIDE_CERTIFIED_MOUNT_ARC`; with no target actor it is `TARGET_UNRESOLVED`. Refusing instead of defaulting to point blank is correct for the **automatic** path and must be preserved.

---

## 2. Protected files and authorities per remainder

All below are hashed in `data/audits/phase-5c-ratchet/protected-combat-contracts.json` unless marked open.

| Remainder | Protected files | Open (unprotected) files |
|---|---|---|
| Result contract (FC-033 false success) | `engine/combat/workflow/combat-workflow-registry.js`, `combat-workflow-result.js` | `sheets/v2/character-like-sheet.js` (handlers, callers), `apps/combat-action-browser.js` |
| Declared identity of records | `combat/utils/combat-actions-mapper.js` (forwarding of `resolutionMode`/`executable` for ship records; CORE_MANUAL list), `engine/combat/workflow/combat-action-normalizer.js` (only if a new mode needs inference) | `packs/combat-actions.db`, `packs/ship-combat-actions.db`, `data/*.json`, `scripts/build/populate-combat-actions.py`, `sheets/v2/character-sheet/combat-action-dispatch.js` |
| Coup de Grace | `combat/rolls/attacks.js`, `engine/combat/attack-outcome-resolver.js`, `combat/rolls/damage.js`, `engine/combat/CombatEngine.js` (retire legacy twin), damage resolution under `engine/combat/damage-*` and `governance/actor-engine/**` (consumed, not changed) | sheet handler, catalog declaration |
| Second Wind | the FC-085 amendment set (`SecondWindRules.js`, `damage-condition-orchestration.js`) | sheet handler for mode `secondWind` |
| Aid Another | `engine/combat/aid-another-action-adapter.js` (retire or relocate), `engine/combat/combat-roll-math.js` (attack-side declared aid input; skill side already exists) | sheet handler `aidAnother`, `engine/skills/skill-feat-resolver.js` (open, already consumes `aidedByAlly`), card builder |
| Ship actions (FC-005) | new resolver entries under `engine/combat/starship/*` and `vehicle-attack-math.js` consumers; mapper forwarding | HUD browser, vehicle sheet runner, pack data |
| Vehicle feedback (FC-030) | `engine/combat/starship/{subsystem-engine,vehicle-turn-controller,enhanced-pilot,enhanced-commander,enhanced-engineer,enhanced-shields}.js` | `sheets/v2/vehicle-sheet/vehicle-rule-controls.js`, `vehicle-actor-sheet.js` |
| D9 | `combat/rolls/attacks.js` (gate sequence), `engine/combat/vehicle-attack-range.js` | `domain/vehicles/vehicle-attack-preflight.js`, `domain/vehicles/vehicle-weapon-range.js`, sheet/UI |

Governance reminder: no change here bypasses WP-23 / WP-41; damage and HP writes must stay behind ActorEngine / `DamageResolutionEngine`; credits untouched.

---

## 3. One coherent change (not per-action patches)

### 3.1 Principle

Every combat-action record must resolve to exactly one of four declared outcomes, and every caller must be able to tell them apart:

| Outcome | Meaning | Who may use it |
|---|---|---|
| `resolved` | The engine performed the mechanic through a canonical authority and says what changed | AUTO |
| `adjudicated` | The engine performed the deterministic part (cost, rolls, calculation) from declared context and posted what the GM decides; nothing the GM must decide is reported as applied | DECLARED_CONTEXT / GM-adjudicated |
| `manual` | The engine spent the action cost (if the record says so) and posted the published text with an explicit "GM decides" list; it claims no effect | MANUAL_RESOLUTION, only for D10-allowed cases |
| `refused` / `cancelled` | Nothing happened, no cost spent, reason given | any |

This is the existing three-category hybrid policy plus the missing honest negative. It reuses the current workflow registry; it adds no engine.

### 3.2 Protected change A: registry result contract (`combat-workflow-registry.js`, `combat-workflow-result.js`)

- Handlers return an outcome object `{ status, reason?, gmDecides?, payload? }`. `CombatWorkflowResult` gains `refused(reason)` and `adjudicated(payload, gmDecides)`; `ok` is reserved for `resolved`.
- `execute()` maps a `null`/`undefined` handler return to `refused('no-effect')`, never `ok(null)`. User cancellation stays `cancelled`. During migration, a handler that returns a non-null legacy payload is `resolved` (no behavior change for the 16 working actions).
- `execute()` keeps the `executable === false` short-circuit but returns `refused('not-executable')` (it already returns `cancelled('combat-action-not-executable')`; the sheet then discards it silently, so the user sees nothing; the caller must surface the reason).
- Callers (unprotected, same PR as the sheet change): `_runCanonicalCombatAction` returns the status object; the HUD and hotbar notify on `refused`; chat cards for `adjudicated` / `manual` show the GM decision list and are visually distinct from `resolved` cards.

### 3.3 Protected change B: declared identity data and mapper forwarding

- Declare `resolutionMode` (and, for state-changing actions, `executable:true`) on the catalog records that have a defined mechanic (section 5). Pack data and the JSON fallback are unprotected; `populate-combat-actions.py` regenerates the pack.
- `CombatActionsMapper._normalizeShipAction` forwards `resolutionMode`, `executable`, `ruleData`, `manualResolution` (hashed file; one-line additions).
- The sheet handler table (open) gains handlers for the new modes; each handler calls an existing authority. The dispatcher (`combat-action-dispatch.js`, open) still routes only by declared identity; it gains `route: 'workflow'` for any record whose declared mode has a registered handler, so new modes need no further dispatcher edits.

### 3.4 Retire the competing implementations (only after parity, with Doc's approval)

- `CombatEngine.executeCoupDeGrace`, the `combat:N` branch of `CombatEngine.executeAction`, and the `isCoupDeGrace` block in `CombatEngine.resolveAttack` (a second attack pipeline that rolls damage once while announcing `doubledDamage:true`; section 4.2). The canonical attack pipeline is `attacks.js`.
- `aid-another-action-adapter.js`: stays unregistered; replaced by the declared-context handler (section 4.3), then removed or reduced to the rider collector. Registering it as written would (a) monkey-patch `SWSECombat.runCombatAction`, (b) inject three Aid Another records beside the existing pack record `Aid another`, (c) post raw `JSON.stringify(ruleData)` into chat. Do not register it.

### 3.5 Order of work

1. Change A (registry contract) + sheet/HUD/hotbar callers. Highest value, no rules content, fixes the false-success defect for all 27 refused records at once.
2. FC-085 (Second Wind) amendment, then the `secondWind` sheet handler (`ActorEngine.applySecondWind`). Not before: the guard refuses every in-combat use today.
3. Declared-identity data for the unambiguous state/economy actions (5.1) with sheet handlers.
4. Aid Another declared-context handler (4.3); attack-side declared-aid input in `combat-roll-math.js` (only protected piece).
5. Coup de Grace through `attacks.js` + `attack-outcome-resolver.js` (4.2), then retire the legacy twin.
6. Ship-action resolvers (6), each after its register entry is cleared.
7. FC-030 return contract (7.3) and the D9 workflow (8).

Re-hash list when approved: the protected files actually edited, in the amendment's manifest exception entries (candidates: `combat-workflow-registry.js`, `combat-workflow-result.js`, `combat-actions-mapper.js`, `attacks.js`, `attack-outcome-resolver.js`, `combat-roll-math.js`, `CombatEngine.js`, `aid-another-action-adapter.js`, `vehicle-attack-range.js`, and the six `starship/*` files).

---

## 4. Specific mechanics

### 4.1 Rules evidence used (paraphrased; Core Rulebook)

- **Full-Round Actions, "Coup de Grace":** as a full-round action you can use a melee weapon on a helpless creature or droid; a ranged weapon works only if you are adjacent. You automatically score a critical hit, with double damage. A defender reduced to 0 hit points dies instantly (a droid is destroyed). A defender that is unconscious or [disabled; word partly lost to OCR] and is hit by a coup de grace also dies or is destroyed instantly. A coup de grace cannot be delivered against a vehicle or an object.
- **Special Combat Rules, "Helpless Opponents":** a helpless opponent is one who is bound, sleeping, unconscious, or otherwise at the attacker's mercy. A melee attack against a helpless defender gets +5 on the attack roll; a ranged attack gets no special bonus; the defender's Dexterity counts as 0 for Reflex Defense (-5 modifier). A target that is in a tense situation with awareness, or that can use its Dexterity bonus, cannot be treated as unaware and helpless.
- **Standard Actions, "Aid Another":** as a standard action you can aid an ally's next skill check, ability check or attack roll, or interfere with an enemy. Skill or ability check: make the same kind of check; on 10 or higher the ally gains +2; you cannot take 10. Attack roll: make an attack against a Reflex Defense of 10; on success a single ally gains +2 on its attack roll against that opponent. Interfering: attack against Reflex Defense 10; on success the opponent takes -2 on its next attack roll. **Vehicle Combat, Aid Another (crew):** only the copilot may assist a Pilot check, only the commander a Computer check; any crew member may aid other skill checks; a gunner aids an attack roll with an attack against Reflex Defense 10, a sensor operator with a DC 10 Use Computer check, a commander with a DC 10 Knowledge (tactics) check.
- **Swift Actions:** Catch a Second Wind (heroic only, once per day, swift); Recover (three swift actions in one round or consecutive rounds, +1 step on the condition track, not while a persistent condition applies); Drop an Item (swift); Fall Prone (swift; free with a DC 15 Acrobatics check if trained); Switch Weapon Mode (swift); Activate an Item (swift). **Move Actions:** Draw a weapon (move; Quick Draw makes it swift); Manipulate an Item (move); Stand Up (move; swift with DC 15 Acrobatics if trained); Withdraw (move, first square must leave the threatened area). **Full-Round:** Run (up to 4x speed in a straight line; 3x in heavy armor or heavy load).

### 4.2 Coup de Grace (D10: automate through canonical authorities)

State of the art on main: not reachable from the Combat tab (refused), and the legacy twin is wrong in four ways (executed evidence: `coup-de-grace-legacy-twin-evidence.mjs`, section 9):

1. treats condition-track step 5 as "helpless" (Core defines helpless by circumstance, not by track step; an unconscious character is one example, and a bound or sleeping target at track step 0 is helpless too);
2. requires an active combat, a canvas token and a user target (hybrid policy: none of these may be mandatory);
3. announces `doubledDamage:true` to `swse.coupDeGrace` (and the chat card says "dies") while applying the damage it rolled once; the 0 HP death is not applied by the twin at all;
4. spends no action; does not check weapon eligibility (ranged needs adjacency), vehicle/object exclusion, or the +5 melee bonus on a helpless target.

Proposed canonical implementation (declared context, then engine):

- Catalog record `Coup de Grace` declares `resolutionMode: coupDeGrace`, `executable:true`, cost full-round (data, open).
- Sheet handler (open): (a) require a target that is a creature or droid (vehicle/object refused with the printed reason; a target the table names but that has no actor is allowed, helplessness then comes only from declaration); (b) **helpless confirmation**: the handler reads the verified signals it can (unconscious / bound / paralysed style conditions on the actor, if present) and offers them as suggestions; when helplessness is not established automatically it asks the GM to confirm (GM-confirmed vs verified recorded as the source, per the hybrid policy); (c) weapon selection: melee, or ranged with a declared "adjacent" confirmation; (d) spend the full-round action through `ActionEconomyConsumption` with rollback handle; (e) call the canonical attack pipeline with a declared coup-de-grace context.
- Protected pieces (amendment): `attack-outcome-resolver.js` accepts a declared `forcedCritical` input (a coup de grace attack is a critical hit; the resolver stays pure); `attacks.js` passes it, applies the helpless +5 on melee only (declared, not inferred), and does not skip ammunition/readiness costs; the damage path applies the critical multiplier once through the existing `critMultiplier` ledger (no second doubling); a defender reduced to 0 HP, or unconscious/disabled and hit, is passed to the **existing** death/destruction path (`ActorEngine` / `DamageResolutionEngine`), never a bespoke kill write.
- `swse.coupDeGrace` is emitted from the canonical path after the damage lands, with `killed` reflecting the real result (Sadistic Strike and the CT-shift riders consume it; the feat work is paused, the emission contract is preserved).
- Then retire the legacy twin (3.4).

DEFERRED_RULES_REVIEW pieces are limited to the ambiguities in section 7 (R-1 to R-3 (text now supports "disabled": Core Rulebook, Coup de Grace, reads "An unconscious or disab[led] defender hit by a coup de grace also dies or is destroyed instantly" and the Droids paragraph says a disabled droid is "the equivalent of being unconscious"; the printed word is still OCR-truncated, so keep verification pending)); the rest is explicit in the printed text.

### 4.3 Aid Another (D10: the published example of GM adjudication)

What can be automated (determinable): the aid roll itself, the action cost, and the +2 as a typed, once-applied numeric input on the ally's next roll; what the GM decides: whether assistance is possible at all, which ally and which check or opponent, whether the aid roll is eligible (same kind of check; crew-station restrictions), and timing of "next".

- Record `Aid another` (already `resolutionMode: aidAnother`, `executable:true`, `gmManaged:true`) gets a sheet handler `aidAnother` (open), replacing the `routeLegacy` mapping.
- The handler asks the player to choose the variant (skill/ability check, attack, interfere) and the ally/opponent as **declared context**, spends the standard action (with rollback), and: skill variant: rolls the same check through the Skill Engine with take-10 disabled (the existing `aidAnother:true` option in `rolls/skills.js` already carries the training exception); attack and interfere variants: rolls an attack against the fixed Reflex Defense 10 (printed; no target actor needed).
- The posted card is `adjudicated`: it states the result of the aid roll (on 10 or higher / vs Reflex 10), lists "GM decides: whether this ally can be aided with this check; which roll receives the +2; whether the opponent is affected", and tells the recipient to declare it on the next roll. It **never** states that the bonus was applied.
- Recipient side: skill rolls already accept the declared `aidedByAlly` input (`SkillFeatResolver.buildAidAnotherBonuses`, covered by `tests/skill-team-aid-another.test.mjs`; team feats upgrade +2 to +4 there). The attack-side equivalent has **no consumer** (`aidedByAlly` is not read by `combat-roll-math.js` / `resolveAttackBonus`): the one protected piece is a declared, typed, once-applied +2 input in `combat-roll-math.js`, plus the -2 for the interfere variant on the opponent's next attack. No cross-actor aid lifecycle (owner's ECG-011 narrowing): the table declares it on the roll.
- Vehicle crews: the same handler with the station restrictions presented as GM-confirmed facts (copilot/Pilot, commander/Computer), not as engine verification.
- Honest manual remains for: whether multiple aiders stack (printed rules silent; existing register id AUD-RQ-SKL-004).

### 4.4 Second Wind and Reload

- Reload: already routed and working (`_executeReloadCombatWorkflow`); keep as the control.
- Second Wind: catalog mode `secondWind` -> sheet handler -> `ActorEngine.applySecondWind` (the existing authority used by the sheet button). Blocked until the FC-085 amendment lands (check currently reads `combatant.resources.swift`, which nothing populates, and the swift action is never spent). Draft: `agent15-fc085-second-wind.md`.

---

## 5. Automatable versus honestly manual (all 27 refused records)

### 5.1 Automate (published, determinable outcome; implement, do not mark manual)

| Record | Mechanic (Core) | Authority / note |
|---|---|---|
| Coup de Grace | 4.2 | attack pipeline (protected amendment) |
| Second Wind | swift, heal per Second Wind rules | `ActorEngine.applySecondWind`; FC-085 first |
| Recover | 3 swift, +1 CT step, not while persistent | `ActorEngine` condition shift; action economy tracker |
| Fall prone / Stand up from prone | swift / move (Acrobatics DC 15 variants) | prone status through the status authority; Acrobatics via Skill Engine |
| Drop an item | swift | equipment-state authority (consumer; overlaps Group B FC-002, do not fix in two places) |
| Draw or Holster Weapon / Manipulate an item / Switch Weapon Mode / Activate an item | move / move / swift / swift | equipment readiness and weapon-mode authorities (`weapon-runtime`, consumers only); overlap FC-002 |
| Run | full-round, 4x/3x speed straight; Endurance for extended running | action cost + chat; movement itself is table/token |
| Disengage / Withdraw, Move your speed | move; first square leaves threat | action cost only; threatened squares are GM/table (hybrid policy) |

Each of these spends its printed action cost through the action economy authority, applies only the deterministic effect, and for the positional part (movement, threatened squares) posts an `adjudicated` card naming what the table confirms. Prone, equipment and weapon mode are state changes that already have authorities; no new engine.

### 5.2 Declared context then calculate

Aid another (4.3). Feint / Tumble / First Aid are already routed. Ready an action (prepare): the engine can record the declared trigger and cost; the response is the player's.

### 5.3 Honestly manual (D10-allowed: GM genuinely adjudicates or tactical info is absent)

Every card states what the GM decides and claims no effect:

- Ready an action (prepare): which trigger counts when it fires.
- Perception / Notice targets, Create a Diversion to Hide, Anticipate Enemy Strategy, Snipe, Draw concealed item, Escape bonds / Escape net, Use the Force (generic example row), Use Computer / Access information: opposed or situational checks whose success consequences the GM sets; the check itself can go through the Skill Engine where a skill is declared (open handler), never the consequence.
- Treat Poison: the check may be rolled; the effect on a poison needs the poison authority (`PoisonEngine`) and a declared poison; until declared, manual with the stated decision.
- Ready or Recovery actions for vehicles: vehicle recovery; the record text ("Retemplates/apps/store SR") is garbled and unsourced; hold (R-6).

### 5.4 Blocked, not a rules guess

- **Maiming Foes**: no matching passage in the Core text read; source unverified. Leave refused (explicit message) and register (R-5). Brace Autofire-Only Weapon: declared `combatState` but the workflow has no brace branch; the mechanic is a prerequisite of the Autofire -2/-5 rule; verify the printed text before wiring (R-5).

---

## 6. FC-005 remainder: ship actions through the HUD

1. **HUD wiring (open, no amendment):** `_executeAction` resolves the key against the character catalog first, then `CombatActionsMapper.getActionsForCrewPosition` for vehicle actors; unresolved keys notify instead of returning silently; a vehicle actor whose sheet has no runner gets the explicit message PR 1326 already uses for characters.
2. **Vehicle sheet runner (open):** the vehicle sheet gains a thin `_runCanonicalCombatAction` that gates (crew station) and dispatches through the same registry. Crew-station eligibility must come from the existing crew authority (`vehicle-crew-actor-authority.js`, `crew-skill-router.js`), never from the pack record.
3. **Resolvers, one family at a time, each reusing an existing authority (protected files only where listed):**
   - Fire Weapon, Fire Linked Weapons, Autofire (Starship), Aim (Starship), Concentrate Fire, Coordinate Attack, Attack Run: the vehicle attack pipeline (`attacks.js` + `vehicle-attack-math.js`); with D9 for token-less play. The pack text "or your own Pilot skill" must **not** be used; the canonical formula is the vehicle one.
   - Recharge Shields (two records): already data-reconciled (`tests/ship-combat-action-recharge-shields-data-authority.test.mjs`): +5 SR per use via `ActorEngine.rechargeShields`; routed to the existing skill-use authority.
   - Evasive Action, Perform Stunt, Flying Ace Maneuver, Starship Dodge, Ram, Pilot the Ship, Take the Helm; Divert Power, Regulate Power Systems, Redirect Shields, Raise/Lower Shields, Boost Shields; Inspire Crew, Grant Tactical Advantage, Order Crew; Emergency Repairs, Repair Damage, Jury-Rig; Sensor Lock, Jam Sensors, Co-Pilot Assist: **not wired in this amendment**. The house-rule authorities (`EnhancedPilot` maneuvers `evasive/attackRun/allOut/trick`, `EnhancedCommander` orders, `EnhancedEngineer`, `EnhancedShields`) use different action sets than the published records, and several record effects (hull-point restoration, DC values, +2 lock) have no printed source in the records. Mapping them is a rules decision (R-6). Until cleared, the HUD lists them as `manual` with the record's own text and "GM decides" lines (D10), spending the printed action cost only, and the 30 `executable:false` flags stay.
4. Co-Pilot Assist maps to Aid Another with the crew restrictions (4.3).

---

## 7. FC-030 remainder: authority return contract

Protected change C (six `starship/*` files): each state-changing method returns a structured result `{ ok, reason, ... }` (`reason` a stable code plus human text), never a bare `null`/`false`:

- `SubsystemEngine.repairSubsystem`: `NOTHING_TO_REPAIR`, `DESTROYED_NEEDS_DRYDOCK`, `RULE_OFF`; gains its own `enabled` check so it does not rely on the sheet.
- `VehicleTurnController.advancePhase` / `startTurn`: `TURN_COMPLETE` (and do not rewrite `turnState` when already complete), `RULE_OFF`.
- `EnhancedPilot.setManeuver`, `EnhancedCommander.issueOrder`, `EnhancedEngineer.allocatePower`, `EnhancedShields.redistribute/focusShields/equalizeShields`: existing warnings kept; add `RULE_OFF` and `NO_SHIELDS` (max 0 currently "redistributes" zeros and posts a success card).
- `bindVehicleRuleControls` (open) reads the result and notifies `reason` on `ok:false`; the binder's existing rule-off path stays. Behavior with `ok:true` is unchanged (cards still posted by the authority).
- Compatibility during migration: the structured result is an object (always truthy), so every caller that tests truthiness must be migrated in the same change to read `.ok`; the amendment lists them (`CombatEngine.startVehicleTurn/advanceVehiclePhase`, `vehicle-actor-sheet.js`, the Enhanced* helpers).
- Out of scope, recorded: action-economy consumption for Pilot/Commander/Engineer/Shield actions (comments say Swift/Standard; nothing is spent) and permission for non-GM owners. Both need an owner decision on whether these house rules should enforce cost (R-7).

---

## 8. D9: ship fire at a declared target with no map or token (separate design)

### 8.1 Behavior

An explicit **GM-adjudicated attack** mode of the existing vehicle attack, never a silent fallback of the automatic path.

Entry: the gunner's weapon button / Fire Weapon action opens the normal preroll dialog. When the automatic gates cannot resolve (no tokens, no target actor, unmeasurable distance), the dialog offers "GM adjudicated attack" instead of failing. Only the GM can submit it (a player's request posts a request to the GM; no local decision).

The GM supplies, and each field is recorded with its source (`gm-declared`):

| Field | Required | Notes |
|---|---|---|
| Target label | yes | free text, or an actor if one exists |
| Range band | **yes** (point blank / short / medium / long; or "beyond long range" which refuses) | the band names the Core Table 10-2 band; the engine applies the canonical penalty 0 / -2 / -5 / -10 through `getRangePenalty`, never a typed number |
| Target Reflex Defense | **yes**, unless the GM resolves hit/miss at the table | used for the canonical hit comparison; if omitted the roll is recorded and no hit/miss is claimed |
| Cover | no; if unstated treated as **unknown, not "none"**: the card says cover was not considered | when given, via the existing cover bonus input |
| Line of sight / firing arc | yes (confirmation) | replaces `isTargetWithinVehicleArc`; an unconfirmed arc/LOS refuses; never defaults to "in arc" |
| Scale | derived from the encounter if known; else GM selects (starship / character) | only needed for the range table row |

Unknown never defaults favorably: missing range band, missing arc/LOS confirmation, missing scale where the table needs it, or an unidentified weapon row => refusal before any cost, with the reason (same fail-closed rule as today).

Calculation: the **canonical** vehicle attack (`resolveVehicleAttackBonus` / abstract-crew variant: 1d20 + gunner BAB + vehicle INT + the declared band's range modifier + the usual miscellaneous modifiers, subsystem and Enhanced Pilot/Engineer penalties through their existing readers), action economy through the same consumption as an automated attack, ammunition and weapon readiness through the existing preflight, crew-station evidence through the existing crew authority. Nothing in the formula is duplicated.

Outcome handling:

- Target is an authoritative actor (the GM picked one): hit/miss against its real Reflex unless the GM declared a different defense (then the declared one, recorded); damage through the existing damage pipeline, shields and threshold as for an automated attack; HP mutation exactly as automated.
- No authoritative target actor: the attack roll, the declared facts and the hit/miss against the declared Reflex (if any) are **recorded** in a chat card flagged adjudicated; **no HP or shield of any actor is mutated**; the card may show the rolled damage as information only, with "GM applies the damage".
- Everything else (cover, concealment, special rules) listed under "GM decides" on the card.

### 8.2 UI distinction

- The roll dialog shows a banner "GM adjudicated: the table supplied range, defense, cover and line of sight" and lists each declared fact with its source.
- The chat card carries a persistent badge (`GM-ADJUDICATED`, plus a flag `swse.adjudicated: true` and the declared facts) versus the automated card (verified distances); the hotbar/log filters can key on the flag.
- A target with an actor but measured tokens stays fully automated and unbadged.

### 8.3 Protected / open split

- `attacks.js` (hashed): the vehicle gate sequence accepts an `adjudication` block from a **GM-verified** caller (`game.user.isGM` checked inside `attacks.js`; no caller flag trusted, matching the file's existing "caller flags are never trusted" stance), substitutes the declared band for `resolveVehicleAttackRange`, the declared confirmation for the arc test, and skips damage application when there is no target actor.
- `vehicle-attack-range.js` (hashed): add a pure `resolveDeclaredRange({ slug, scale, declaredBand })` returning the same shape as `resolveVehicleRange` (so the penalty and ledger entry are identical), refusing "beyond long".
- `vehicle-attack-preflight.js` and `vehicle-weapon-range.js` (open): arc/LOS declared input; table lookup helpers.
- Sheet / dialog / chat card: open.

### 8.4 Acceptance

Executed contract `d9-ship-fire-declared-target.mjs` (section 9); the option name `gmAdjudication` in that file is illustrative. Required invariants: exactly one range ledger entry equal to the canonical band penalty; non-GM declaration ignored; no declaration or incomplete declaration refused with no cost; no actor mutated without an authoritative target; automated attacks unchanged.

---

## 9. Failing-first tests (not in the rolling suite; `tests/pending-defects/wave20/combat-tab/`)

Run from the repository root. All exit 1 on main today. Executed offline, production code, shim harness (`_sheet-harness.mjs` is shared).

| File | On main | What it proves |
|---|---|---|
| `fc033-combat-tab-remainder.mjs` | 11 FAIL / 1 PASS | C1 refused actions (Run, Fall prone, Drop an item) return a success envelope; C2 Coup de Grace reaches no combat authority and spends no full-round action; C3 Aid another is refused, spends no action and posts no GM-decision card; C4 Second Wind reaches no `applySecondWind`; C5 control (Reload) PASS |
| `coup-de-grace-legacy-twin-evidence.mjs` | 2 FAIL | the legacy twin applies damage once (7 of a rolled 7) while announcing `doubledDamage:true` |
| `fc005-hud-ship-actions.mjs` | 2 FAIL / 1 PASS | a ship action click is silent; a ship action does not reach a sheet runner by key |
| `fc030-vehicle-authority-feedback.mjs` | 3 FAIL / 1 PASS | repair of an undamaged / destroyed subsystem and advancing a finished turn say nothing with the rule on; control (a real repair) PASS |
| `d9-ship-fire-declared-target.mjs` | 4 FAIL / 4 PASS | declared-band attack is refused at the arc gate; G0/G3/G4 refusals pass today and must stay |

Test quality notes: C2/C3/C4 are deliberately observable-only (cost spent, resolver reached, card text), so they hold for any correct implementation; they do not pin API names. `d9` pins one illustrative option name and says so. When the amendment is approved, promote each file to `tests/*.test.mjs` form with the fixed expectations.

---

## 10. Proposed `swse-rules-decisions-pending.md` entries (not added to the register; for Doc / the integrator)

**R-1 Coup de Grace: does an "automatic critical hit" skip the attack roll?** Source: Core Rulebook, Full-Round Actions, Coup de Grace. Established: full-round action, helpless creature or droid, "automatically score a critical hit", double damage, 0 HP dies/destroyed, no vehicles or objects. Unresolved: whether an attack roll is still made (a natural 1 or a modifier-based miss) or the hit is automatic; and the helpless-target +5 melee bonus then matters only if a roll is made. Options (source-supported): (a) no roll, automatic hit and critical; (b) roll as normal, then the critical is automatic on a hit. Recommended ruling: none. Impact: block the Coup de Grace attack step; the action cost, eligibility and death/destruction consequences can proceed.

**R-2 Coup de Grace: the critical multiplier.** The text says "double damage". Unresolved: whether feats or talents that change a critical multiplier (the `MODIFY_CRITICAL_MULTIPLIER` rule class read by `resolveCriticalMultiplier`) apply to a coup de grace. Options: fixed x2; the actor's resolved multiplier. Recommended ruling: none.

**R-3 Coup de Grace: "unconscious or disabled" defender.** The OCR of the passage is partly lost ("disak..."); verify the exact word and the condition it names (condition-track "disabled"? a droid state?) against the print before implementing the "dies instantly" branch for that case. Source evidence only; no interpretation proposed.

**R-4 Aid Another: stacking and lifecycle** is already tracked as AUD-RQ-SKL-004 and ECG-011 (declared input only). Re-cite; no new entry unless Doc wants the attack-side input to follow the same narrowing (assumed yes).

**R-5 Catalog records without a located Core source: Maiming Foes, Brace Autofire-Only Weapon.** No passage found in the Core text read (the "Brace" action is referenced by the autofire rule; its text was not located in this review). Do not automate until the source and page are recorded.

**R-6 Ship action catalog provenance (30 records in `packs/ship-combat-actions.db`).** Records carry no sourcebook or page. Concrete conflicts and unsourced effects: Fire Weapon ("ship's attack bonus or your own Pilot skill" versus the canonical vehicle attack formula); Emergency Repairs (DC 25 Mechanics, restores 1d4 hull points, once per system per encounter); Sensor Lock (DC = 10 + target's Stealth, +2 to attacks); the house-rule maneuver and order sets differ from the published action names. Question: which records are published mechanics (with source and page), which are house rules, and which are retired. Blocks automating any of them beyond the printed-cost manual card.

**R-7 Starship house-rule authorities: costs and repair.** `SubsystemEngine.repairSubsystem` restores one tier with no check, no action, no cost (the `enableSubsystemRepairCost` house rule has no caller); the Pilot/Commander/Engineer/Shield authorities describe swift/standard actions but spend none. Question for the owner: should the house-rule authorities enforce action economy and repair cost, and which published repair rule governs. No interpretation proposed.

---

## 11. Approval asks

1. Approve the outcome-status contract for the registry (3.2) as the single shared change, ahead of any per-action work.
2. Approve declared-identity data edits (pack and JSON; `populate-combat-actions.py`) for the section 5.1 records, and the sheet handler table changes (open files, normal PR).
3. Approve Coup de Grace through `attacks.js` / `attack-outcome-resolver.js` after R-1 to R-3 are answered or explicitly deferred (cost, eligibility, death consequences ship first).
4. Approve the ship-action treatment in section 6 (HUD fix and manual cards now; no resolver without R-6).
5. Approve the starship authority return contract (section 7).
6. Approve the D9 design (section 8), including that only the GM can submit an adjudicated attack.
7. Assign amendment ids; none are reserved by this draft.
