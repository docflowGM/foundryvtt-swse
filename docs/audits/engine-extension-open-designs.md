# Engine Contract Extension: open designs EXT-1 to EXT-5 (carried from PR #1202; docs only)

- **Status:** DESIGNS FOR OWNER REVIEW, carried forward verbatim from the audit and plan documents of PR #1202 (superseded; see `engine-contract-extension-disposition.md`). No engine, pack, manifest or governance file is changed by this document. Offline only; nothing here is FOUNDRY_TESTED.
- **What is NOT carried because it landed or is superseded:** EXT-6 (nested prerequisites, #1203 and #1206), EXT-7 (#1208), EXT-8 (#1210, #1214, #1215), EXT-9 (#1207, #1212), the Starship Tactics and Make a Break for It source corrections (`26ba201c0`, TCA-04). EXT-10 is in `ext-10-persistent-conditions-design.md`.
- **Staleness warning:** the sections below were written against `main` at d2c0d63f (2026-12-11). Before any implementation, each file path, line reference, count and "to verify" note must be re-checked against current `main`; for example `scripts/engine/skills/rules/training-rule.js` (`isConsideredTrained`) now exists and the owner's F05 rulings (F05-RQ-004) bind EXT-1's scope.
- **Owner direction already given (from the plans document header, 2026-12-11):** EXT-1 design approved, implementation pending contract review; EXT-2 Option A approved in principle; EXT-4 Option 0 approved in principle; EXT-3 and EXT-5 deferred (EXT-3 needs AUD-RQ-EEW-005, EXT-5 needs the printed Core p.241 paragraph, AUD-RQ-EEW-006).
- **Companion:** `engine-extension-rules-review-packet.md` (rules questions, feat-pack defect inventory) and the register entries `AUD-RQ-EEW-001..006` appended to `swse-rules-decisions-pending.md`.

---

## Part 1. Per-gap audit (EXT-1 to EXT-5), from the original proposal sections 2.1 to 2.5

### 2.1 EXT-1 Skill Training reader (check-scoped "considered trained")

1. **Identities.** The ledger gap as reported concerns the **Skill Training** feat (`a9f6de36f24ef202`, Saga Edition Core Rulebook p.88), whose grant is
   written to `actor._unlockGrants.skills.training` by `UnlockAdapter.handleSkillTraining` and read by nothing. That carrier is **redundant**: progression
   already commits the chosen skill (`system.skills.<key>.trained = true`, `progression-finalizer.js`, skill-training slot in `skills-step.js`), and
   `DerivedCalculator` and the Skill Engine read that flag. For a Skill Training feat acquired through progression the printed effect is delivered.
   The real unmet need is **training that exists only for one check or one use**:
   - Feats: Informer (`f313d17068d1cdea`, FUCG p.33; "considered trained in Gather Information for the purpose of using this feat"), Cut the Red Tape
     (`2bb34366776f0371`, Galaxy of Intrigue p.27; considered trained in Gather Information for that check).
   - Talents (13 identities, candidates): Insight of the Force (CWCG p.41), Just a Droid (Scavenger's Guide p.28), Force Pilot and Force Perception
     (Core p.101), Deception Awareness (KotOR CG p.61), White Current Adept (JATM p.77), Spynet Agent (FUCG p.50), Blend In (FUCG p.28 and Galaxy of
     Intrigue p.20, two identities), Hot Wire (Starships p.16), Computer Language (FUCG p.47), Right Gear for the Job (Rebellion CG p.43; grants an ally
     trained-only application use), Watchful Step (Galaxy at War p.20; unconditional "considered trained in Initiative").
   - Already served by name inside the protected `DerivedCalculator`: Force Intuition, Force Persuasion, Force Treatment (two identities), Force Deception.
     They grant whole-skill trained status; whether that matches each talent's printed scope ("for purposes of using this talent") is **not** re-judged here.
   - Separate: Engineer (talent, Starships p.16; "You are trained in the Mechanics skill", `skillTrainingRules` unread) and Logic Upgrade: Skill Swap
     (ECG-034; a different, already-registered gap).
2. **Effects:** 15 scoped-training effects (2 feats, 13 talents) plus Engineer's permanent grant. **Important:** most of these identities also carry a
   second clause, "reroll your Use the Force/Perception/... check instead", which has no reader either (the swarm's `REROLL_SUBSTITUTION` dependency,
   asserted in its F05 evidence: `abilityMeta.skillSubstitutions` and `rerolls` have no reader). Closing the training piece alone does not complete them.
3. **Rules:** the printed "considered trained" sentences above. Scope wording varies ("for the purpose of using this talent", "for this check",
   unconditional); no ambiguity found, but each identity needs its own scope declared, not a shared default.
4. **Authority:** Skill Engine V2 (`trainingRule`, `isConsideredTrained` in `scripts/engine/skills/rules/training-rule.js`; `SkillFeatResolver`
   `skillUseSubstitutions` and `skillRerolls`). Training is read from the derived skill row only, by design (SE-R3).
5. **Why not expressible:** `isConsideredTrained(actor, skillKey)` takes no check or use context, so it cannot say "trained for this use only".
   `resolveSkillUseSubstitution` returns the substituted skill but no training attribute. `skillRerolls` can require training (`requiresTrained`) but cannot grant it.
6. **Existing capability:** `skillUseSubstitutions` already models "use X instead of Y" for a declared skill use and is read in
   `skill-use-filter.js`. The Skill Engine's declared-context machinery (`requiresContextFlags`, provenance `player-declared` or `gm-confirmed`) exists.
7. **Smallest extension (Skill Engine only):** let a `skillUseSubstitutions` rule carry `consideredTrained: true` (scope = the use it substitutes), have
   `resolveSkillUseSubstitution` return it, and have `trainingRule` accept a per-check `context.consideredTrainedSkills`. No change to DerivedCalculator, to
   `skill.trained` or to progression. Retire the unread `_unlockGrants.skills.training` carrier in a later cleanup (owner decision: delete, or keep as a
   non-authoritative mirror; it can never be a second authority).
8. **Protected:** `scripts/engine/skills/**` is outside `protectedGlobs`. Governed by the Skill Engine single-authority contract (B-SKL); the amendment
   procedure in that contract was not reviewed in this pass and should be checked. DerivedCalculator is protected and is **not** touched; retiring its
   name-keyed Force-talent branches in favor of the new carrier would be a separate protected amendment.
9. **Tests:** trained-only use (e.g. a trained-only Gather Information application) passes via Informer substitution and fails without it; training does not
   leak to a different use of the same skill; untrained check on the same skill stays untrained (penalty and trained-only rules unchanged); two sources do not
   double-count; disabled feat grants nothing; Droid untrained-skill list unchanged; Take 10/20 interaction.
10. **Interactions:** none with #1199/#1200. #1201's F05 evidence tests pin today's no-reader state and will need flipping when this lands.

### 2.2 EXT-2 Pilot-sourced vehicle defense carrier

1. **Identities:** A Few Maneuvers (feat `b3dfdfd783cf16be`, Threats of the Galaxy p.64), Outrun (Scum and Villainy p.25), Juke (Core p.207), Master
   Defender (Galaxy of Intrigue p.24). Related but not defense: Vehicular Evasion (area-attack damage, Core talent), Vehicular Combat (reaction; already
   evidenced as unread by #1201 F03).
2. **Effects:** 4 numeric dodge effects (A Few Maneuvers +2 while piloting a Colossal-or-smaller vehicle; Outrun +2 on the all-out movement action; Juke
   fight-defensively dodge raised to +5 even after attacking; Master Defender +5/+10 for a -2/-5 attack penalty on pilot and gunners). A Few Maneuvers' second
   clause (a missile or torpedo that misses by 5 or more harmlessly self-destructs) is an attack-result effect, not a defense effect, and is out of this gap.
3. **Rules:** printed text above is explicit about value, type (dodge) and recipient (the vehicle). Master Defender's "you and your gunners take a penalty"
   is a declared circumstance under the hybrid policy. No ambiguity found.
4. **Authority:** vehicle derived values are built in `scripts/actors/v2/vehicle-derived-builder.js` (`buildVehicleDerived`), which reads the printed record via
   `getEffectiveVehicleDerived` or raw `system.reflexDefense`. The pilot is resolved by `assignedPilotEntry` / `decidePilotRoller`
   (`vehicle-operating-context.js`). The timed-defense pipeline from #1200 (`timed-defense-bonuses.js` through ActorEngine and EffectIntent) works on the
   actor that holds the feat.
5. **Why not expressible:** `buildVehicleDerived` does not call ModifierEngine or read any effect or typed defense contribution (verified by grep: no
   `ModifierEngine`/`EffectIntent`/`conditionalDefenseBonuses` in the vehicle builder or domain files), so no bonus, from any source, can reach a vehicle's
   Reflex Defense today. Separately, the feat lives on the pilot actor while the defense is the vehicle's: there is no cross-actor carrier.
   `computeVehicleReflexDefense` (protected `vehicle-calculations.js`) has no caller; it is a dead helper and should not be revived.
6. **Existing capability:** the pilot lookup and the timed lifecycle both exist. Typed stacking (`dodge: 'stack'`) exists. What is missing is a vehicle-side reader.
7. **Smallest extension (design choice for the owner):**
   - **Option A, derive-time read (recommended engineering path):** `buildVehicleDerived` asks one new read-only function for the assigned pilot's active,
     vehicle-scoped defense contributions (declared on the pilot's feat with an explicit `appliesTo: 'pilotedVehicle'`), runs them through the existing
     typed stacking, and adds them to the vehicle's displayed Reflex. All writes stay on the pilot actor (timed lifecycle from #1200), so no cross-actor
     mutation and no ownership-permission problem. Cost: recalculation must follow pilot changes (invalidation key: vehicle `crewPositions.pilot` plus the pilot
     actor's effect/item revision).
   - **Option B, mirrored effect on the vehicle:** write a lifecycle-stamped effect onto the vehicle with the pilot as source. Needs cross-actor writes by a
     player who may not own the vehicle, and expiry keyed to the pilot's turn rather than the vehicle's.
   Both require the vehicle builder to apply typed defense modifiers at all; that shared piece is the real extension.
8. **Protected:** `vehicle-derived-builder.js` and the domain vehicle files are not in the protected set. `vehicle-calculations.js` and
   `vehicle-turn-controller.js` are protected and are not touched. No ratchet amendment expected; confirm with the protected-contract check.
9. **Tests:** vehicle with no pilot gets nothing; pilot assigned gets +2; pilot swapped or unassigned removes it; Colossal-or-smaller size gate; dodge stacks
   with a second dodge source and not with itself (no double count when the pilot is also the displayed actor); published statblock values are unchanged for
   vehicles without such a pilot; timed expiry at the pilot's turn start; GM-confirmed provenance recorded.
10. **Interactions:** builds on #1200 (merged): reuses its lifecycle, `isGM` authority rule and context-source vocabulary. Master Defender's penalty side is a
    declared attack-roll penalty on pilot and gunners and must use the same declaration path, not a second one.

### 2.3 EXT-3 Pre-0-HP reaction interception

1. **Identity:** Never Surrender (feat `8a86aa95c54f6dad`, Galaxy at War p.24). Adjacent, **not** this gap: Resist Enervation (CWCG p.56) and Dark Preservation
   (Legacy Era CG p.55) intercept a condition-track movement, not an HP outcome; they share the seam family and are tracked in the handoff (K.2).
2. **Effects:** 3-4: the interception (an HP result of 1 instead of 0), the Endurance check as a reaction, the DC, and the first-time-in-an-encounter limit.
3. **Rules:** printed text: "The first time you would be reduced to 0 Hit Points in an encounter, you can make an Endurance check as a Reaction, with a DC
   equal to the number of points of damage being dealt to you. If your check succeeds, you are instead reduced to 1 Hit Point." Open questions are in the
   rules packet (AUD-RQ-EEW-005): the DC basis, and whether a declined or failed attempt uses up "the first time".
4. **Authority:** `DamageResolutionEngine.resolveDamage` computes `hpAfter`, threshold and condition results (pure); `ActorEngine` damage orchestration
   (`damage-condition-orchestration.js`) then runs `_maybeResolveForcePointRescue` and writes HP and condition track. Reactions live in `ReactionEngine`
   and `reaction-registry.js`.
5. **Why not expressible:** reaction triggers are `ON_ATTACK_DECLARED`, `ON_ATTACK_MISSED`, `ON_REACTION_SUCCESS` and `ON_DAMAGE_TAKEN`. The last one is
   post-damage ("once per round after an opponent successfully damages you"). There is no window between "the resolution says HP reaches 0" and "the
   write", in which a reaction can replace the outcome. The shipped record has only `actionRules: [{type: 'ENDURANCE_CHECK_AVOID_ZERO_HP'}]`, which no reader consumes.
6. **Existing capability, and the precedent:** the Force Point rescue (`maybeResolveForcePointRescue` with a receipt, settle-on-write-failure and a
   once-per-resolution flag) already sits exactly at this seam and handles a "would die" outcome with a player confirmation and a settled spend. The same
   shape (eligibility from the resolution, a confirmation, a receipt, settle on write) is the model. `EncounterUseTracker` already provides the
   once-per-encounter ledger (`canUse` / `markUsed` / `checkAndMarkUsed`).
7. **Smallest extension:** one generic, declared, pre-persist interception step beside the Force Point rescue: when `resolution.hpAfter <= 0 && hpBefore > 0`,
   offer eligible declared interceptions; an accepted one returns a replacement HP outcome (here 1) and the orchestration **recomputes** the dependent
   fields (unconscious/dead/destroyed, condition steps) instead of letting the original 0-HP values stand. The recomputation rule is the part that needs the
   owner (see AUD-RQ-EEW-005 item c: whether the threshold consequence of the original hit still applies). Skill check through the Skill Engine, reaction cost
   through ActionEconomyConsumption, once-per-encounter through EncounterUseTracker. No per-feat code in the engines.
8. **Protected:** yes. `scripts/governance/actor-engine/damage-condition-orchestration.js` (glob `scripts/governance/actor-engine/**`) and
   `damage-resolution-engine.js` (glob `scripts/engine/combat/**`). Needs a Phase 5C amendment (next unused `P5C-RATCHET-AMEND-` number; -04 is held by #1199),
   a manifest exception per changed file with exact sha256, and the governance label applied only by the owner.
9. **Tests (failure-first):** HP 10, 12 damage, success leaves 1 HP; failure leaves normal 0-HP outcome; second occurrence in the same encounter not offered;
   damage that does not reach 0 never prompts; temp HP/SR/DR absorb first (DC basis per ruling); droid/vehicle `disabled`/`destroyed` paths; no double
   interception with Force Point rescue (ordering); write-failure settle; Layer C goldens unchanged; no chat prompt without a combat (hybrid policy).
10. **Interactions:** #1199 modifies `encounter-use-tracker.js` (+3 lines) and `damage.js`; coordinate before reusing the tracker. No overlap with the
    orchestration file. #1201 holds a `poison-engine.js` change that feeds `DamageEngine.applyDamage`; it is independent but must land before this
    seam's tests assume `skipDamageTimingRiders` behavior.

### 2.4 EXT-4 Swift-action tracking

1. **Identities (clear):** Vehicle Systems Expertise (`d7736c072de9b86c`, Legacy Era CG p.37), Mon Calamari Shipwright (`bb16070b5fdfccf4`, Rebellion CG p.34),
   Droid Shield Mastery (`d518e8c1220af930`, Scavenger's Guide p.22). To classify: Multi-Targeting (`cefb9edb540745d6`, Scavenger's p.24; aim across rounds),
   Aiming Accuracy (`80805c30ea6dd11e`, Scavenger's p.22), Extreme Effort (talent, Core p.50, two swift actions).
2. **Effects:** VSE 2 (two swift actions; once per encounter one swift on a DC 30 Mechanics check), Mon Calamari Shipwright 2 (two swift to move the vehicle
   +1 condition step; automatic success on Reroute Power), Droid Shield Mastery 2 (automatic success; two swift), Multi-Targeting 1, Aiming Accuracy and Extreme
   Effort to classify. About 7-9 effects.
3. **Rules:** Core Rulebook "Swift Actions" (multiple swift actions in one round by giving up standard and move; multiple swift actions "usually have to
   occur on the same round or consecutive rounds"); Recharge Shields (Core p.172, per the repository catalog; verified in the project TXT): "spend three swift
   actions on the same turn or on consecutive turns". Conditions chapter: the Recover action may be spread over consecutive rounds. VSE failed-attempt
   behavior is a rules question (AUD-RQ-EEW-004).
4. **Authority:** `ActionEconomyConsumption.spend` (protected) with downgrade payment of swift from move/standard; `vehicle-crew-action-catalog.js`
   (`cost: 'three-swift'`, `costTracked: false`; `chargeCrewAction` charges only `'standard'`); and, for the Condition Track only, a hard-coded 3-swift
   ledger, `conditionRecoverProgress` (set in `recoverConditionStepImpl`, expired in `combat-hooks.js`).
5. **Why the ledger reading is too strong:** the same-turn case is already expressible, because swift can be paid by swift, then by move, then by standard.
   What does not exist is (a) a caller that charges the catalog's three-swift cost at all, and (b) a keyed ledger for swift progress that spans turns for
   anything other than the Condition Track. The #1201 F10 cost resolver (held out for having no runtime caller) is a pure calculation; it is stalled for
   want of a consumer, not of an engine contract.
6. **Existing capability:** same-turn multi-swift payment; the CT recover ledger as precedent; EncounterUseTracker for the once-per-encounter option.
7. **Smallest extension, ordered by size:**
   - **Option 0 (no engine change, recommended first):** wire the resolver as a consumer of the crew catalog's `three-swift` cost (non-protected
     `scripts/engine/crew/`), charging same-turn costs through `ActionEconomyConsumption.spend`. Cross-turn spreading stays a table-tracked limit, which is
     exactly the owner's 2026-12-07 policy ("once-per-use limits that players can track").
   - **Option 1 (only if the owner wants enforcement across turns):** generalize the CT ledger into a keyed multi-swift progress ledger with the same
     expiry rule. This touches protected files (damage-condition-orchestration, combat-hooks) and should not be bundled with Option 0.
8. **Protected:** Option 0: none (crew catalog and the F10 adapter). Option 1: yes, same files as EXT-3, and should share that amendment review.
9. **Tests:** two-swift cost with VSE, three without; disabled feat grants nothing; Mon Calamari Shipwright auto-success only on Reroute Power; once-per-encounter
   DC 30 option not offered twice; outside combat nothing is charged and nothing is claimed; no double charge with the pipeline-charged path.
10. **Interactions:** #1201 F10 held files (`swarm/held/F10/`) are the Option 0 consumer; they must go through the swarm's integration allowlist, not this
    workstream. #1199's `encounter-use-tracker.js` change is the once-per-encounter dependency.

### 2.5 EXT-5 Force and deflection bonus typing

1. **Identities (candidates, from the certified talent records):**
   - *Force bonus (22 talents):* Dark Side Talisman, Greater Dark Side Talisman, Attune Weapon, Force Talisman, Greater Force Talisman, Visionary Defense,
     Resist the Dark Side, Gradual Resistance, Master of the Great Hunt, Regimen Aptitude, Psychic Citadel, Telepathic Intruder, Aura of Freedom, Planetary
     Attunement, Defense Boost, Dark Presence, Revenge, Consumed by Darkness, Shadow Armor, Sword of Vahl, Linked Defense, At Peace.
   - *Deflection bonus (6 talents):* Lightsaber Defense (Core p.41), Jar'Kai and Makashi (Core p.218), Vigilance (KotOR CG p.40), Shield Gauntlet Defense
     (Rebellion CG p.37), Wan-Shen Defense (JATM p.81).
   - *Consumer of deflection identity:* Flood of Fire (feat; area targets "lose all dodge or deflection bonuses to Reflex Defense").
2. **Effects:** about 28 typed-bonus effects plus Flood of Fire's negation. Each also needs its own consumer (a defense, attack or skill reader), so "typing"
   is one dimension of each, not the whole of any.
3. **Rules:** each identity prints "Force bonus" or "deflection bonus". The general stacking rule (Core p.241) is cited in code and in AUD-RQ-SKL-004 as
   "the repository records the citation, not the text", and the project TXT contains only the heading, not the paragraph. **Deflection stacking semantics are
   therefore unverified** (AUD-RQ-EEW-006). Force: `ModifierType.FORCE` carries `highestOnly`; that mapping already exists and is not re-opened here.
4. **Authority:** `ModifierTypes.js` (`ModifierType`, `STACKING_RULES`), `ModifierEngine`, `ModifierUtils.resolveStacking`, `EffectIntentEngine.BONUS_TYPES`,
   and the feat-side allow-list in `timed-defense-bonuses.js`.
5. **Why not expressible:** `ModifierType` has `FORCE` but **no `DEFLECTION`**. No shipped feat, talent or Force power record uses `type:"force"` or
   `type:"deflection"` (0 rows in all three packs), so Force typing exists but has no producer. Two allow-lists exclude both types (the EffectIntent UI list
   and the timed-defense list). Lightsaber Defense and Vigilance write an **untyped** ActiveEffect to `system.defenses.reflex.misc` and keep "deflection" only
   as a flag, so two deflection sources would stack and Flood of Fire cannot find them.
6. **Existing capability:** the Force type and its rule; the typed-contribution pipeline; ECG-003 (the `species` type) is **already approved in principle** and
   awaiting the same file.
7. **Smallest extension:** (a) one `ModifierTypes.js` amendment adding `DEFLECTION` (and `SPECIES`, per ECG-003) with stacking entries the owner approves after
   the printed rule is checked; (b) extend the two non-protected allow-lists to the new typed values; (c) retype producers later through canonical data, one
   family at a time. No change to `ModifierEngine` itself expected (the type goes in through `STACKING_RULES`).
8. **Protected:** yes, `ModifierTypes.js` (`scripts/engine/effects/modifiers/**`). One amendment covering SPECIES and DEFLECTION together keeps one review.
9. **Tests:** typed Force +2 and Force +5 to the same defense give +5; deflection from two sources behaves per the verified rule; deflection and dodge both
   apply; untyped records unchanged; Layer B vocabulary accepts the new value only through the reader's own set; Flood of Fire removes dodge and deflection
   but not Force or insight; the 34 Layer C goldens unchanged.
10. **Interactions:** #1200's `timed-defense-bonuses.js` (merged) owns one allow-list; edit it only through the feat-side PR path, not here. ECG-003's
    consumer audit (`feat-ecg003-species-bonus-consumers.md`) should be extended to deflection before integration.


---

## Part 2. Cross-cutting regression requirements (original proposal section 4, unchanged)

## 4. Cross-cutting regression requirements (every extension)

- Failure-first specs in `tests/contract-gap-specs/`, moved into the rolling suite only when the owner-approved change lands.
- `node tools/run-rolling-tests.mjs`, the architecture ratchet (`check-architecture.mjs`, not covered by the rolling suite) and the protected-contract
  check unchanged, with the Layer C goldens unchanged unless an owner-approved source-backed correction says otherwise.
- Generated artifacts (canonical prerequisite index, feat matrices) regenerated only through their generators.
- No new engine and no second authority: each extension lands in the owner named in section 2.
- Status vocabulary stays OFFLINE_VERIFIED / LIVE_TEST_PENDING; live Foundry testing remains deferred by owner directive.


---

## Part 3. Owner decisions requested (original proposal section 5) and their status

1. Approve, amend or reject each of EXT-1..EXT-6 as a design. **Status:** EXT-6 landed; EXT-1 approved, EXT-2 Option A approved in principle, EXT-4 Option 0 approved in principle, EXT-3 and EXT-5 deferred (owner, 2026-12-11).
2. EXT-2: Option A (derive-time read, recommended) or Option B. **Status:** Option A approved in principle.
3. EXT-4: Option 0 now; is cross-turn swift enforcement wanted, or table-tracked? **Status:** Option 0 approved in principle; the cross-turn question is still open.
4. EXT-1: delete or keep the redundant `_unlockGrants.skills.training` ledger. **Status:** open.
5. Rulings AUD-RQ-EEW-001..006. **Status:** EEW-001 resolved by F05-RQ-001; EEW-002 to 006 open (`DEFERRED_RULES_REVIEW`). EXT-3 and EXT-5 cannot be finalized without 005 and 006.
6. Whether the reroll-substitution reader (the other half of EXT-1's talents) is authorized as a separate Skill Engine proposal. **Status:** open.

---

## Part 4. Implementation plans for EXT-1, EXT-2 and EXT-4 (original plans document, sections EXT-1, EXT-2, EXT-4 and Sequence)

## EXT-1: check-scoped "considered trained" (Skill Engine) and the reroll-substitution consumer

### Goal and boundaries
Add a **check-context** property, never a change to `system.skills`, DerivedCalculator or progression. No second training authority: `trainingRule` remains
the one permission rule (SE-R3). Scope: the Skill Engine only (`scripts/engine/skills/**`, not in the protected globs; the B-SKL amendment procedure must be
read and followed first, *to verify*).

### Design
1. **Declaration.** Extend the `skillUseSubstitutions` rule shape with an optional `consideredTrained: true` (meaning: the actor is considered trained in the
   *substituted-from* skill for this use only). Add a Skill Engine schema/validator entry (the contract folder already has `skill-effect-schema.js`) so a record
   that declares it is checked at certification time. Per-identity scope is declared explicitly (use, check, or unconditional); there is no shared default.
2. **Resolver.** `SkillFeatResolver.resolveSkillUseSubstitution` already returns `{skillKey, originalSkillKey, sourceName, sourceId}`. Add
   `consideredTrained` and `consideredTrainedSkill` (the original skill) to that result. Pure addition; callers that ignore it are unchanged.
3. **Consumer.** The roll path that already calls `resolveSkillUseSubstitution` (`skill-use-filter.js`, around the substitution step) copies the result into the
   check context as `context.consideredTrainedSkills = [skillKey]`. `trainingRule` accepts that context list in addition to the derived row. `isConsideredTrained`
   gains an optional third argument (the context) and keeps its two-argument behavior byte-for-byte.
4. **Second reader to cover.** `skill-use-filter.js` also gates Use the Force on `skill.trained` or `derived.useTheForce.trained` directly. The plan must route
   that gate through the same rule, or document it as a separate Use the Force prerequisite, *to verify* which the owner wants. It is the only other
   direct training read found in this pass.
5. **Not in scope:** the four Force talents DerivedCalculator already handles by name, Engineer's permanent grant (`skillTrainingRules`, a progression/derived
   question), and Skill Swap (ECG-034).
6. **Retire `_unlockGrants.skills.training`.** Only after parity: (a) grep shows no reader (already verified: nothing outside `unlock-adapter.js` and
   `ability-execution-coordinator.js` touches it); (b) a test proves a progression-acquired Skill Training feat still yields the trained flag through the
   finalizer; (c) a feat added by a GM directly to a sheet (no progression) is documented: today it grants nothing either way. Delete in its own commit.

### Reroll-substitution consumer (separate proposal, same workstream)
Problem: Force Intuition, Force Pilot, Force Perception, Deception Awareness, White Current Adept, Hot Wire, Computer Language, Spynet Agent, Blend In, Informer,
Cut the Red Tape and similar print "If you are entitled to a [skill] check reroll, you can reroll your [substitute] check instead (subject to the same
circumstances and limitations)". `getSkillRerollOptions` reads only `abilityMeta.skillRerolls` for the skill being rolled; `skillSubstitutions` and `rerolls` have
no reader (asserted by the #1201 F05 evidence).
Plan:
1. The check result already records the substitution (`originalSkillKey`). Persist it on the posted check flags (`substitutedFromSkill`, `substitutionSource`).
2. `getSkillRerollOptions(actor, skillKey, context)` additionally looks up entitlements under `context.substitutedFromSkill` and offers each as an option
   for the *actual* (substitute) check, labelled with the original source. It is the **same grant**, so the existing `oncePer` / `rerollsUsed` keys are shared
   with the original skill (no double entitlement, no extra use).
3. Only sources that declare `rerollSubstitution: true` on the substitution rule participate; the declaration is certified per identity.
4. Tests: entitlement under the original skill is offered on the substituted check; none is offered without the entitlement; the grant cannot be used twice
   (once on each skill); outcome rules (`keepBetter`, must-keep-second) come from the original grant; Take 10/20 and retry rules unaffected.
5. Deliver as a separate PR after the EXT-1 core, because it changes reroll option generation.

### Tests (EXT-1 core)
Trained-only application usable via the substitution and not without it; no leakage to other uses of the skill; the untrained penalty and Droid untrained-skill
list unchanged; two sources count once; disabled item grants nothing; Take 10/20 interaction; `isConsideredTrained(actor, key)` unchanged; skill-effect schema
rejects malformed declarations; full rolling suite and the Skill Engine suites.
### Risk and rollback
Low-medium. Additive fields; callers that ignore them behave as today. Roll back by reverting the PR; no data migration.
### Files expected
`scripts/engine/skills/rules/training-rule.js`, `skill-feat-resolver.js`, `scripts/utils/skill-use-filter.js`, the skill-effect schema, canonical declarations (data PR
afterwards, per identity), tests, the Skill Engine ledger docs. No protected file.

## EXT-2: pilot-sourced vehicle defense, derive-time and read-only (Option A)

### Goal and boundaries
The vehicle's displayed and used Reflex Defense includes pilot-sourced dodge contributions, computed at derive time from the assigned pilot. **No cross-actor
writes, no mirrored ActiveEffects, no new lifecycle.** Writes stay on the pilot actor through the #1200 timed-defense pipeline.

### Design
1. **Declaration.** On the pilot's feat or talent, a defense contribution carries `appliesTo: 'pilotedVehicle'` plus the printed value, `bonusType` (dodge for all
   four identities), the size gate (A Few Maneuvers: Colossal or smaller) and the circumstance flag where one is printed (Outrun: all-out movement; Juke and
   Master Defender: Fight Defensively). Circumstance-bound ones are driven by the existing timed-defense declaration (`player-declared` / `gm-confirmed`
   provenance), which already creates a lifecycle-stamped effect **on the pilot**; the persistent one (A Few Maneuvers) is a passive declaration.
2. **Reader.** One new read-only function in the vehicle domain, next to `vehicle-operating-context.js` (`readPilotedVehicleDefenseContributions(vehicle)`):
   resolve the assigned pilot with the existing `assignedPilotEntry` + `fromUuidSync` (character-type Actor only, same refusal rules as `decidePilotRoller`),
   collect the pilot's enabled passive declarations and active timed effects with `appliesTo: 'pilotedVehicle'`, return typed contributions with provenance.
   It never calls `ActorEngine`. A missing, unresolvable or non-character pilot returns no contributions (fail closed).
3. **Application.** `buildVehicleDerived` adds the contributions to the displayed Reflex (and flat-footed where the rule says) through `ModifierUtils.resolveStacking`
   so the existing typed rules apply (dodge stacks; same-source duplicates removed by the existing contribution identity). Published statblock values are the
   base; a vehicle with no qualifying pilot is byte-identical to today. *To verify first:* what `computeCharacterDerived` already contributes for a vehicle, so no
   path is applied twice, and that the attack-resolution target-defense reader takes the same derived value (see `attack-target-defense-authority` tests).
4. **Invalidation (the cache question).** The result depends on: the vehicle's `system.crewPositions.pilot`; the pilot actor's items (enabled state) and
   effects. Add a bounded notifier: on the pilot actor's item and active-effect create/update/delete, and on the vehicle's crew assignment change, ask the
   vehicles that name that actor as pilot to re-prepare (a `Map` pilotUuid → vehicle ids rebuilt on assignment change; no repository scan). Display-only
   recomputation; nothing is persisted.
5. **Expiry.** Timed effects expire with the existing EffectIntent lifecycle on the pilot (start of the pilot's next turn); the vehicle result changes when the
   notifier fires. No second lifecycle.
6. **Permissions.** Reading the pilot actor is read-only derivation, so no ownership requirement; a pilot the viewing user cannot observe still yields the same
   derived number (the displayed value is a game fact). Declaring the circumstance follows #1200 rules: player on own actor, GM override with `isGM`.
7. **Crew change.** Unassigning or swapping the pilot removes the contributions at the next derive; stale declarations on the old pilot's effects are harmless
   because they are only read while that actor is the assigned pilot.
8. **Not in scope:** A Few Maneuvers' missile/torpedo clause (attack result); Vehicular Combat; Master Defender's gunner penalty beyond using the same declared
   circumstance flag (to be specified with the owner; the penalty side is an attack-roll modifier).

### Tests
No pilot, unassigned, unresolvable pilot, and non-character pilot give nothing; assigned pilot +2; swap or unassign removes it on the next derive; size gate;
Outrun and Juke gated by their declared circumstance and gone after expiry; dodge stacks with a second dodge source and a duplicate declaration counts once; published
statblock vehicles unchanged without a pilot; permissions (no write attempted, spy on `ActorEngine`); invalidation map rebuilds on assignment change; no
repository scan on actor update.
### Risk and rollback
Medium (derived-value correctness, invalidation). Protected-file check expected to stay unchanged because `vehicle-derived-builder.js` is outside the protected
set; if the implementation needs `vehicle-calculations.js` or any `scripts/engine/combat/**` file, stop and request a governance amendment instead.
Rollback: revert; derived values return to published values.
### Files expected
`scripts/domain/vehicles/` (new reader), `scripts/actors/v2/vehicle-derived-builder.js`, a small hook registration, tests, canonical declarations in a later data PR.

## EXT-4: Option 0, connect Action Economy to the vehicle crew-action consumer

### Finding that narrows the plan
The consumer already exists: `crew-skill-router.js` calls `chargeCrewAction(...)` with `ActionEconomyConsumption.spend`. `chargeCrewAction` returns
`not-charged` for anything but a `'standard'` cost, and the catalog marks Recharge Shields (`three-swift`) `costTracked: false`. So the plan is small.

### Design
1. **Cost resolution.** Reuse the held F10 resolver (`swarm/held/F10/combat-action-feat-actions.js`, `resolveVehicleSystemAction`) or an equivalent pure
   function in `scripts/engine/crew/`: base cost three swift actions, reduced to two by declared feat cost types (Vehicle Systems Expertise, Mon Calamari
   Shipwright for Reroute Power, Droid Shield Mastery for shields, On-Board System Link). The F10 files stay in the swarm lane; the crew-side wiring is a
   separate small PR so the swarm never edits crew authorities and this workstream never edits feats. *Coordinate through the coordinator.*
2. **Charging.** Extend `chargeCrewAction` for `three-swift` / `two-swift`: call `spend(actor, 'swift', meta)` N times in the same turn, relying on the existing
   downgrade payment (swift, then move, then standard). If any payment is refused, **refund the ones already taken** (the function must be atomic per
   action) and return `refused` with the reason. Outside combat nothing is charged (already `spend`'s behavior) and the UI says so.
3. **Cross-turn.** Not built. The printed "same turn or consecutive turns" allowance is table-tracked; the card text states it. No ledger, no flag. If the
   owner later wants it, it is a separate extension (it would touch protected files).
4. **No false automation.** The DC 30 one-swift option is offered as a declared, once-per-encounter choice through `EncounterUseTracker`; per AUD-RQ-EEW-004
   the tracker does **not** mark it used on a failed attempt until a ruling exists, and the card says the limit is table-tracked meanwhile. Auto-success
   (Mon Calamari Shipwright, Droid Shield Mastery) is applied only where the declaration says so and only to the matching action.
5. **Catalog.** Flip `costTracked` to true only for entries the new path charges; `chargedByPipeline` entries stay uncharged here (no double charge).

### Tests
Three swift without a feat, two with; Shipwright only on Reroute Power; Shield Mastery only on shields; refused partial payment refunds; outside combat no charge;
roll-helper entries never charged; no double charge with the attack pipeline; the held F10 tests re-homed with a real runtime caller (this also clears the
`testOnlyRuntimeModules` regression the swarm hit).
### Risk and rollback
Low. Non-protected files only (`scripts/engine/crew/`, `crew-skill-router.js`). `ActionEconomyConsumption` is protected and is called, not edited. Rollback: revert.

## Sequence and ownership
EXT-4 Option 0 is independent and smallest; EXT-1 core and EXT-2 can run in parallel (different authorities); the reroll-substitution consumer follows EXT-1.
Every plan ends with: failure-first spec in `tests/contract-gap-specs/`, moved into the rolling suite when the change lands; rolling suite; the architecture
ratchet; protected-contract check unchanged; derived artifacts through their generators. Status vocabulary: OFFLINE_VERIFIED / LIVE_TEST_PENDING.
