# Engine Extension Workstream: Implementation Plans for EXT-1, EXT-2 and EXT-4 (DRAFT, plans only)

- **Status:** PLANS ONLY. No engine, pack or manifest change is made by this document. Each plan becomes a separate, separately reviewable PR after
  the owner's go-ahead. Authority: owner decision of 2026-12-11 (EXT-1 design approved, implementation pending contract review; EXT-2 Option A approved in
  principle; EXT-4 Option 0 approved in principle). EXT-6 goes to its own thread. EXT-3 and EXT-5 stay deferred.
- **Base:** `main` (merged into branch `claude/project-thread-0fys08`, PR #1202). Companion to `engine-contract-extension-proposal.md`; the register entries
  `AUD-RQ-EEW-001..006` are unchanged (append-only).
- **Verification notes:** statements marked *to verify* were not traced in this pass and are the first task of the implementation PR.

## Source-data corrections (not engine work): printed-source verification status
The owner asked that the Starship Tactics and Make a Break for It corrections be checked against the printed source first.
**This environment has only the OCR TXT sourcebooks, not the printed PDFs, so printed-source verification is not done and these corrections are not made.**
- *Make a Break for It* (Scum and Villainy p.16): TXT and certified text both say "as a swift action"; the pack combat-action card says `move`. Needs a PDF page check.
- *Starship Tactics* (Starships of the Galaxy p.20): TXT shows no Gunnery Specialist clause in the feat; the Wisdom-increase sentence is present; provenance p.30
  versus p.20 comes from the repository audit. Needs a PDF page check of p.20 and of the pack page value.
Both then go through the append-only canonical amendment path (talent amendments `TCA-NN` for the talent; the feat identity/amendment procedure for the feat),
and the pack rebuild generator, in a data PR separate from any engine PR. The Gunnery Specialist clause placement stays tied to AUD-RQ-EEW-002.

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
