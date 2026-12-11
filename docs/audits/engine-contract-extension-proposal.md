# V2 Engine Contract Extension Proposal (DRAFT for owner review)

- **Status:** DRAFT. Read-only audit plus proposal. **No engine, pack, manifest or governance file is changed by this document.** Every extension
  below needs the owner's architectural approval, and every protected one also needs its own Phase 5C amendment, before any code is written.
- **Authorization:** owner message of 2026-12-11 ("Separate Engine Contract Extension Workstream"). Branch `claude/project-thread-0fys08`, docs and
  one failure-first spec only. Not part of #1199, #1200 (merged) or #1201.
- **Base:** `main` at d2c0d63f (includes #1200). The F01-F16 swarm stays feat/talent-only and does not edit these engines.
- **Companion documents:** `engine-extension-rules-review-packet.md` (rules questions, feat-pack defect inventory) and the register entries
  `AUD-RQ-EEW-001..006` appended to `swse-rules-decisions-pending.md`.
- **Source of the six gaps:** the blocked/engine ledger in the #1201 description. The worker reports it points to were not available to this audit, so
  each gap was re-derived from the repository (code, packs, certified records, source TXT). Where a finding differs from the ledger's wording, it says so.
- **Counts:** "blocked identities" come from certified identities (`data/canonical/feats.json`, `talents.json`) plus the shipped pack records. Any count
  found by text search is labelled *candidate*; each must be confirmed against the certified record before implementation. Effects are counted per
  printed benefit, never per feat, as the standing method requires.

## 1. Result at a glance

| # | Gap | Verdict | Blocked identities (effects) | Protected? | Risk | Proposed order |
|---|-----|---------|------------------------------|-----------|------|----------------|
| EXT-6 | Nested prerequisite evaluation | **Genuine, plus a verified evaluator defect** | 38 text-level disjunctions in the index, about 30 true OR/nested shapes (see 2.6) | No (progression/PRQ authority) | Low-Med | 1 |
| EXT-1 | Skill Training reader (check-scoped "considered trained") | **Partly misread.** The ledger is redundant; the real gap is a per-check training carrier in the Skill Engine | 2 feats + 13 talent identities candidate, +1 (Engineer) | No (Skill Engine); DerivedCalculator stays untouched | Med | 2 |
| EXT-5 | Force and deflection bonus typing | **Split.** Force typing exists; deflection typing is missing; allow-lists and producers are absent | 22 Force + 6 deflection talents, plus Flood of Fire (candidate) | Yes (`ModifierTypes.js`) | Med | 3 (needs rules evidence first) |
| EXT-2 | Pilot-sourced vehicle defense carrier | **Genuine** | 1 feat + 3 talents (4 numeric effects, plus 1 non-defense clause) | No (vehicle builder is outside the protected set) | Med | 4 |
| EXT-3 | Pre-0-HP reaction interception | **Genuine** | 1 feat (Never Surrender); 3-4 effects | Yes (ActorEngine damage orchestration, DamageResolutionEngine) | High | 5 (needs rulings first) |
| EXT-4 | Swift-action tracking | **Mostly an absent consumer.** Same-turn costs already work; only cross-turn tracking is missing, and the owner policy may make it table-tracked | 3 feats clearly, 3 more to classify | Partly (ActionEconomyConsumption is protected; crew catalog is not) | Low if scoped as below | 6 (smallest change is no engine change) |

Headline for the owner: **two of the six are smaller than reported** (EXT-1 and EXT-4), **one is larger than reported** (EXT-6 has a live
defect in the legacy evaluator path, proven by an executable probe), and **three need an owner ruling or a source check before design is final** (EXT-5,
EXT-3 and the swift-tracking choice in EXT-4).

## 2. Per-gap audit

Each section answers the ten required questions in order: (1) blocked identities, (2) effects blocked, (3) published rules, (4) existing authority and
interface, (5) why it cannot express the behavior, (6) existing approved capability, (7) smallest extension, (8) protected files and ratchet, (9) tests,
(10) interaction with #1199 and #1200 (and #1201 where relevant).

### 2.6 EXT-6 Nested prerequisite evaluation

1. **Identities (candidates, from `data/generated/canonical-prerequisite-index.json`, texts containing or/any/one of).** 38 entries, of which this audit
   classifies by shape (heuristic; confirm each against the certified record):
   - *Nested AND inside OR:* Ion Shielding ("(Droid and Strength 13) or (Cyborg Hybrid and Constitution 13)"); Spynet Agent ("Bothan species, or two
     talents from the Infiltration tree", an OR whose branch is a count).
   - *OR inside AND:* Shield Surge, Sensor Link ("Droid or Cyborg Hybrid"), Turn and Burn, Rapid Assault, Master of Elegance, Single Weapon Flourish I/II.
   - *Plain OR of leaves:* Risk Taker, Mounted Defense, Momentum Strike, Sport Hunter, Elder's Knowledge, Hobbling Strike, Staggering Attack, Defensive
     Circle, Sheltering Stance.
   - *Count/tree-scoped or choice-scoped (different leaf type, not only OR):* Share Talent, Supervising Droid, Scomp Link Slicer, Stolen Form, Squadron
     Maneuvers, Squadron Tactics ("any other ace pilot talent"), Insightful Aim, Penetrating Attack, Weapon Specialization, Mandalorian Ferocity.
   - *False positives of the text search:* True Betrayal ("Friend or Foe" is a talent name), Heavy-Duty Actuators and Powerful Charge ("or larger").
   Of the 1,540 index entries, only 85 of 353 feats and 310 of 1,187 talents are COMPILED; the other states (UNRESOLVED 196 feats / 288 talents, and
   others) are a wider prerequisite-compilation backlog that nesting alone does not clear.
2. **Effects blocked:** eligibility correctness for the identities above (one prerequisite effect each). Not a combat or skill mechanic.
3. **Published rules:** each identity's printed prerequisite line. No new rules question, except where the index already records an unresolved source
   conflict (PRQ-SRC-001..005; for example Powerful Charge, Squadron Maneuvers, Mandalorian Ferocity), which stay with those rulings.
4. **Authority:** `PrerequisiteEvaluator` (`prerequisite-evaluator.js`), `ActorPrerequisiteSnapshot`, the generated index
   (`tools/build-canonical-prerequisite-index.mjs`, `GROUP_TYPES = {'all'}`), and `compiledLeafToRequirement` (`canonical-prerequisite-index.js`).
5. **Why it cannot express it:** (a) the index grammar has one group type, `all`; anything disjunctive is left UNRESOLVED by design ("new types must be
   added deliberately, with an evaluator handler"). (b) The evaluator's `or` handler, `evalOr`, does `req.conditions || req.groups?.flat()`. For a legacy
   `{type:'or', groups:[[A,B],[C,D]]}` it flattens the AND groups, so holding only A passes "(A and B) or (C and D)".
6. **Existing capability:** a flat OR over leaves works (the species leaf already compiles to `{type:'or', conditions}` and passes/fails correctly).
   Nested groups are not covered. The legacy normalizer (`normalizePrerequisiteString`) does emit `groups`, and is called from
   `item-normalizer.js`, `PrerequisiteEnricher.js` and the class-prerequisite path, so the flattening defect is reachable. *Reachability for a specific
   shipped record was not traced; the failure-first spec below proves the evaluator behavior.*
7. **Smallest extension:** (i) make `evalOr` evaluate each `groups` entry as an AND (all members) and pass when any group passes, with `conditions` kept as
   the flat form; (ii) add a group type `any` to the index grammar with the same semantics and an evaluator mapping, allowing `all` and `any` to nest;
   (iii) no new leaf types in this step. Count and tree-scoped leaves (Share Talent, Spynet Agent's count branch) are a separate, later leaf-type decision.
8. **Protected:** none of `scripts/engine/progression/**` is in the protected globs. Requires an amendment of the PRQ contract
   (`docs/architecture/v2-contracts/PRQ-canonical-prerequisite-registry.md`: grammar and "new types added deliberately") and regeneration of the index with
   its verifier. The index-state changes are mechanical but must come through the existing generator, never by hand.
9. **Tests:** failure-first spec `tests/contract-gap-specs/eew-06-nested-prerequisites.spec.mjs` (included; fails today at the AND-group case). Then:
   nested AND-in-OR, OR-in-AND, three-level nesting, empty group fails closed, advisory/unresolved leaf inside a group does not turn a failure into a pass,
   the 20-scenario PRQ list re-run, `prerequisite-evaluator-compiled-parity`, the canonical index verifier, and a before/after diff of every feat/talent
   eligibility result for a fixed snapshot corpus (no identity may change eligibility except the intended ones).
10. **Interactions:** none with #1199. #1200 is not involved. #1201 does not touch these files.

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

## 3. Implementation sequence and dependencies

1. **EXT-6** first: lowest risk, unprotected, and it contains a proven correctness defect. Independent of everything else.
2. **EXT-1** second: unprotected, benefits the largest set of talents once the reroll-substitution dependency is also scheduled (a separate Skill Engine
   item; this document does not propose it, but flags that EXT-1 alone completes no talent).
3. **EXT-5** third, after the Core p.241 paragraph is verified against the printed page. Bundle with ECG-003 into one `ModifierTypes.js` amendment.
4. **EXT-2** fourth: depends on nothing protected; needs the owner's Option A or B choice.
5. **EXT-3** fifth, after the AUD-RQ-EEW-005 rulings, and reviewed together with any Option 1 of EXT-4 and the CT-interception talents (one seam, one review).
6. **EXT-4** sixth. Option 0 needs no architecture approval beyond the swarm's own lane and can proceed as a consumer wiring task.

Items 1, 2 and 4 can proceed in parallel. 3 and 5 are protected and each needs its own Phase 5C amendment authorization; they should not be implemented
simultaneously, to keep `protected-combat-contracts.json` exception entries from conflicting.

## 4. Cross-cutting regression requirements (every extension)

- Failure-first specs in `tests/contract-gap-specs/`, moved into the rolling suite only when the owner-approved change lands.
- `node tools/run-rolling-tests.mjs`, the architecture ratchet (`check-architecture.mjs`, not covered by the rolling suite) and the protected-contract
  check unchanged, with the Layer C goldens unchanged unless an owner-approved source-backed correction says otherwise.
- Generated artifacts (canonical prerequisite index, feat matrices) regenerated only through their generators.
- No new engine and no second authority: each extension lands in the owner named in section 2.
- Status vocabulary stays OFFLINE_VERIFIED / LIVE_TEST_PENDING; live Foundry testing remains deferred by owner directive.

## 5. Owner decisions requested

1. Approve, amend or reject each of EXT-1..EXT-6 as a design (not an implementation).
2. EXT-2: Option A (derive-time read, recommended) or Option B (mirrored vehicle effect).
3. EXT-4: Option 0 now; is cross-turn enforcement of swift progress wanted at all, or is it table-tracked under the 2026-12-07 policy?
4. EXT-1: delete or keep the redundant `_unlockGrants.skills.training` ledger.
5. Rulings AUD-RQ-EEW-001..006 (see the rules packet). EXT-3 and EXT-5 cannot be finalized without 005 and 006.
6. Whether the reroll-substitution reader (the other half of EXT-1's talents) is authorized as a separate Skill Engine proposal.

## 6. Audit limitations

- Swarm worker reports were not available; the six gaps were taken from the #1201 summary and independently re-derived.
- Counts marked candidate were found by text search over certified records and need identity-by-identity confirmation.
- Not re-verified in this pass: the B-SKL amendment procedure, the reachability of the legacy `groups` OR path for a specific shipped record, and the
  printed page numbers for Core Recharge Shields (taken from the repository's catalog; text confirmed in the project TXT, page not separately confirmed).
- Offline only. Nothing here is FOUNDRY_TESTED.
