# Wave 6A: F03 (armor proficiency and grants) and F09 (defense) audit

Audit evidence only. No production code, generated data, pack, canonical record, governance file or protected contract was changed. Statuses use
OFFLINE_VERIFIED / LIVE_TEST_PENDING; nothing here is FOUNDRY_TESTED. No effect below is certified by this document. "Proposed" is a recommendation for
Doc, not an applied status. Format follows `f05-skill-use-audit-2026-12-15.md` (project files).

## 0. Verified repository state (fetched 2026-12-15)

`origin/main` = `fac64f43` (Merge #1215). Wave 6 dependencies, read from GitHub:

| PR | State | Effect on this audit |
|---|---|---|
| #1212 EXT-9 bonus HP | merged | none (F01/F02) |
| #1214 EXT-8b Force Point die | merged | none |
| #1215 EXT-8c attack reroll | merged | none |
| #1216 AMEND-14 droid action cards | open (protected draft) | none; not touched |
| #1201 unified feat/talent refactor | open | generated feat data will conflict later; F03/F09 findings below are on `main` |
| #1202 engine-contract extension design | open (docs) | not touched |

Facts that matter: `mechanical-family-matrix.json` on main predates #1204 (Poison Resistance, merged) and ECG-025 A-C (`getContextualReflexBonus` is in
`defense-calculator.js` and consumed by `scripts/combat/rolls/attacks.js:698`), so its Poison Resistance, Dodge and Mobility rows are stale. I did not
regenerate it. Rows for those feats below say "matrix stale".

Offline tests run on `fac64f43`, all passing: `feat-m1c-passive-defense-family`, `armor-proficiency-feats`, `armor-proficiency-grants-carrier`,
`bothan-will-defense`.

## 1. Rolling table (Wave 6)

"Verified offline" means: printed rule read, real consumer found, existing offline test makes a mechanical assertion. It is not registry certification
(the registry needs an owner-approved contract type in several cases). F05 row is carried from the existing report, unchanged.

| Family | Feats reviewed | Effects | Verified offline (not registry-certified) | Partial | Blocked | Not assessed / hand-off |
|---|---|---|---|---|---|---|
| F05 | 11 | 12 | split per `f05-skill-use-audit-2026-12-15.md` (not re-counted here; one clause working: Quick Skill Take 10 when rushed) | see F05 report | see F05 report | see F05 report |
| F03 | 9 | 13 | 3 (Armor Proficiency `grants` x3) | 5 | 3 | 2 |
| F09 | 32 | 39 | 11 already certified offline per matrix (not re-audited) | 6 | 3 | 19 (hand-off or text-only triage) |

F03 detail: 3 verified-offline are the three Armor Proficiency `grants` effects, which are blocked from registry certification by A3/ECG-029. Partial 5:
three legacy `proficiencyGrants` duplicates, Exotic Weapon Proficiency, Improvised Weapon Mastery. Blocked 3: Vehicular Combat x2 (printed text not in TXT, no
reader), Clawed Subspecies (no reader). Not assessed 2: Skill Training, Force Sensitivity.

F09 detail: deeply traced this pass = Thick Skin, Scion of Dorin, Grand Army of the Republic Training, Warrior Heritage, Bothan Will, Increased
Resistance, Logic Upgrade: Self-Defense, Binary Mind, Implant Training. The other 14 non-certified feats are text-and-carrier triage with hand-off to the
owning family (section 5).

## 2. F03: armor proficiency and proficiency grants

### 2.1 Armor Proficiency (Light / Medium / Heavy): source and effects

Source: Saga Edition Core Rulebook p.82 (TXT lines 8015-8061; canonical ids `773ec00effc7e96f`, `d445051370a88a7f`, `859d6b9f49118499`, page 82).
Printed: you are proficient with that armor category and wear it without impediment. Prerequisites: Medium needs Light; Heavy needs Light and Medium.
Benefit: no armor check penalty on attack rolls or skill checks while wearing that category, and you benefit from all of the armor's special equipment
bonuses. Normal: a non-proficient wearer takes -2 (light), -5 (medium), -10 (heavy) on attack rolls and on skill checks for Acrobatics, Climb, Endurance,
Initiative, Jump, Stealth and Swim, and gains none of the armor's special equipment bonuses (the -2/-5/-10 values are printed in the Skills chapter
armor-check-penalty paragraph, TXT line 6243).

Source anomaly (not a ruling): the OCR of the Light feat's "Normal" clause reads "heavy armor ... -2", while the penalty paragraph on p.62 gives
light -2, medium -5, heavy -10 and the Medium and Heavy feats read consistently. Treat as OCR. A PDF check closes it.

| # | Effect | Pack declaration | Runtime consumer and V2 authority | Test | Classification |
|---|---|---|---|---|---|
| 1 | Category grant (covers lower categories) | `abilityMeta.grants` PROFICIENCY/armor | `UnlockAdapter.register` -> `_unlockGrants.proficiencies.armor` -> `collectActorArmorProficiencies` -> `armorProficiencyCovers` (`scripts/items/armor-data-resolver.js`) | `armor-proficiency-grants-carrier` (grants alone, renamed items, per category, no duplicates) | Verified offline. Registry certification blocked by A3 (ECG-029). |
| 2 | No ACP on skill checks | same grant | `resolveArmorUsageEffects` (`armor-usage-resolver.js`) -> `DerivedCalculator` skill total; affected-skill list is `ACP_AFFECTED_SKILLS` | `armor-proficiency-feats` (no feat: -5 once; right category: 0; lower category does not cover higher) | Verified offline. Same A3 block. |
| 3 | No ACP on attack rolls | same grant | `resolveArmorUsageEffects().attackCheckPenalty` read by combat-roll-math | `armor-proficiency-feats` | Verified offline. Same A3 block. |
| 4 | Armor's special equipment bonuses only for proficient wearer | same grant | `DefenseCalculator` `armorProficient` gate on `fortitudeBonus` (l.944), Armored Defense, Second Skin, GAR Training | `armor-proficiency-feats` (Fortitude bonus +2 only when proficient) | Partial. Only the Fortitude equipment bonus is data-backed (54 armors). See 2.3. |
| 5 | Prerequisite chain | `prerequisite` strings; `feat-prerequisite-authority.js` | `PrerequisiteEvaluator` | matches printed (Heavy lists Light and Medium) | Source-matched. Not re-tested here. |
| 6 | Legacy duplicate carrier | `abilityMeta.proficiencyGrants` ARMOR_PROFICIENCY | normalized by `UnlockAdapter._normalizeUnlockAbility` only when `grants` is absent | `armor-proficiency-grants-carrier` (parity shown) | DATA_MIGRATION_REQUIRED. Retirement is gated, see 2.2. |

Runtime behavior for effects 1 to 3 is already correct. The remaining F03 armor work is certification contract plus data hygiene, not a mechanics fix.

### 2.2 Protected amendment A3: narrowest proposal (stop for Doc)

Why existing authorities cannot already satisfy it: the runtime is correct, but the feat-contract validator has no contract type that reads the
`grants` carrier, so the registry cannot certify the effect (`tools/phase-5c-ratchet/feat-contract-validator.mjs` has `skill.*`, `defense.betterAbility`,
`weapon.rule`, `resource.*` only). AMEND-03 added `skill.forcePointDie` and `defense.betterAbility` the same way.

Exact files affected (all protected governance): `tools/phase-5c-ratchet/feat-contract-validator.mjs` (new `proficiencyContracts['proficiency.armor']` plus
a `proficiency.` branch in `validateDeclaration`), `data/audits/phase-5c-ratchet/executable-feat-declarations.json` (append three entries, append-only),
and the existing prepared entries `amendment-01-prepared-entries.json`. Needs the `phase-5c-ratchet-baseline-update` label applied by Doc and owner review.

Proposed hunk: carrier `grants`, selector `{category:'PROFICIENCY', proficiencyType:'armor', proficiencies:[light|medium|heavy]}`; the category set is derived
from `armorProficiencyRank`, the field set from what `UnlockAdapter.register` and `collectActorArmorProficiencies` read. It rejects wrong
`proficiencyType`, unknown category, empty list, wrong `category`, and unread fields.

Failure-first test (written, fails today at "proficiency.armor contract exists"):
`tests/contract-gap-specs/a3-armor-proficiency-contract.spec.mjs`, guarded by `tests/wave6a-specs-are-failure-first.test.mjs`.

Before/after: before, the three feats stay NEEDS_CORRECTION with effect `grants` ENGINE_CONTRACT_GAP. After, effect 1 to 3 can be declared and certified; the feat
completes only when effect 6 is also resolved and effect 4 is scoped (2.3). Impact: up to +3 feats, matching the A3 row in the Amendment 01 preparation.

Sequence constraint for effect 6: retiring `proficiencyGrants` from the three feats is safe (parity test), but the carrier is still the only declaration on
Exotic Weapon Proficiency, so the validator and `UnlockAdapter` branch must stay until that feat is migrated.

Redundant path to reconcile (not protected: `scripts/items/armor-data-resolver.js` is outside the protected globs): `collectActorArmorProficiencies` also
grants from a feat/talent/feature name-and-choice text haystack ("armor proficiency" plus light/medium/heavy). With `grants` proven alone, the haystack is
a second, text-matching grant path. Proposed: remove it once Doc approves A3, with the existing renamed-item test as the guard. Not done now.

### 2.3 Other armor-adjacent findings

- Contradictory legacy comment: `ModifierEngine.js` ~l.1351 says proficiency "does not erase base armor check penalty; it only prevents the extra
  non-proficiency penalty". The live contract (`armor-usage-resolver.js`, tests) is proficient = 0 ACP. Comment only; the file is protected, so no edit.
- "Special equipment bonuses" beyond Fortitude are not data-backed. Core Rulebook armor chapter (TXT l.12761; page not recovered) says Stormtrooper armor gives a wearer with Armor Proficiency
  (light) +2 equipment bonus on Perception and low-light vision, and snowtrooper/sandtrooper armor gives hazard immunity. `packs/armor.db` carries
  `equipmentPerceptionBonus: 0` on Stormtrooper armors and no consumer reads it. This is an equipment-data gap (F14 / equipment ecosystem), not a feat
  defect. Hand-off: any new equipment bonus must take the `proficient` input from `actorHasArmorProficiencyForArmor`.
- Class-granted armor proficiency (for example Soldier) enters through other carriers; not assessed here.

### 2.4 Remaining F03 feats

| Feat | Source / page | Printed (paraphrased) | Declaration and consumer | Classification |
|---|---|---|---|---|
| Exotic Weapon Proficiency | Core p.84 (TXT l.8897) | Choose an exotic weapon; attack normally with it. Prereq BAB +1. Normal: -5 without proficiency. | Pack `proficiencyGrants` EXOTIC_WEAPON_PROFICIENCY with `targetFromSelectedChoice`. No script reads that type. Real consumer is the weapon-runtime proficiency resolver, matching by feat name "Exotic Weapon Proficiency (X)" (`weapon-runtime-proficiency` test). | Partial: the mechanic works through a name match, the declaration is inert. Needs migration to `grants` weapon proficiency before `proficiencyGrants` retires. Weapon family owner, not armor. |
| Improvised Weapon Mastery | Unknown Regions p.27 (TXT l.2606) | Improvised weapons count as simple weapons, no penalty, work with simple-weapon feats and talents; +1d6 damage on a hit. Prereq Weapon Proficiency (simple). | Pack has only a `grants` weapon proficiency "improvised". The treat-as-simple override and the +1d6 HIT_RIDER are injected at `createItem` by `unknown-regions-weapon-feat-normalization-hooks.js`. No test mentions either rule. | **Blocked (dead hook, verified by census `orphan-unreferenced` and by `tests/wave6a-improvised-weapon-mastery-probe.test.mjs`):** the real rules live in a hook module that no production file imports, so neither the treat-as-simple override nor the +1d6 is ever injected at runtime (the pack declares only the proficiency grant). Wiring or replacing the hook is a feat-family implementation decision, not done here. Two paths for proficiency (grant plus override) need a duplicate check. Needs a test, then declaration alignment. |
| Skill Training | Core p.88 (TXT l.8732) | Pick one untrained class skill; you become trained in it. Repeatable, different class skill. | `grants` SKILL_TRAINING `skills: selectedChoice`; `UnlockAdapter.handleSkillTraining` writes `_unlockGrants.skills.training`. I found no Skill Engine reader of that ledger; training is probably committed through progression. | Not assessed: needs a progression-finalizer trace. Skill Engine is the owner; do not patch here. |
| Force Sensitivity | Core p.85 | Printed Benefit not recoverable from the TXT (OCR keeps only list mentions). | `grants` SYSTEM_ACCESS `force_sensitivity`; droid exclusion covered by `ability-engine-acquisition`. | Not assessed: source verification (PDF) needed first. |
| Vehicular Combat | Core p.89 | Printed entry not recoverable from the TXT (only npc stat-block mentions). | Pack `rules` REACTION (`vehicleHitWhilePiloting`, Pilot vs incoming attack, negate hit, once per round) and PROFICIENCY_GRANT (`vehicleWeapon.pilotOperated`). No script reads `vehicleHitWhilePiloting` or `negateHit`. | Blocked: source verification, then F12/F15 reaction contract. Do not certify from the pack text. |
| Clawed Subspecies | Rebellion Era CG p.31 (TXT l.2769) | Quarren. Claws on unarmed attacks deal 1d6 slashing instead of normal unarmed damage. | Pack `rules` NATURAL_WEAPON_UNLOCK. No reader anywhere in `scripts/` or `tools/`. | Blocked: missing executable carrier. Candidate for the weapon-runtime natural-weapon path. |

## 3. F09: defense

### 3.1 Thick Skin (Rebellion Era CG p.36, canonical `e97cc5c5128a55ce`)

Printed: Prerequisite Trandoshan species. Benefit: +2 species bonus to Fortitude Defense. Pack `benefit` and prerequisite match.

| Effect | Carrier and consumer | Verified | Classification |
|---|---|---|---|
| +2 Fortitude, unconditional, once | `abilityMeta.modifiers` `defense.fortitude` +2 `untyped`, static. PassiveAdapter -> ModifierEngine -> DefenseCalculator adjustments | `feat-m1c-passive-defense-family`: exactly +2, once, no other defense moved | Value and target verified offline. Bonus **type** wrong (`untyped`, printed `species`). Partial, blocked on ECG-003. |

New fact: retyping Thick Skin to `species` before the amendment is a hard failure, not a silent mis-stack.
`PassiveAdapter` throws "Invalid modifier type 'species'. Must be one of: untyped, competence, ..." (reproduced by the new spec). The amendment must merge
before the data change.

### 3.2 Scion of Dorin (Rebellion Era CG p.35, canonical `08a15012d82f0d16`)

Printed (TXT l.3209): Prerequisite Kel Dor species. Benefit: +5 species bonus to Fortitude Defense **against all natural hazards**. Doc's ruling is preserved
exactly: +5 species to Fortitude against natural hazards only, never permanent, never a universal environmental shield.

| Effect | Carrier and consumer | Verified | Classification |
|---|---|---|---|
| +5 Fortitude vs natural hazards only | `modifiers` `defense.fortitude` +5 `type: "species"`, `mechanicsMode: conditional`, `staticSheetPolicy: contextual_only`, predicates `defense.fortitude` + `hazard.natural`. Read by `DefenseCalculator._sumPassiveStateDefenseModifiers`, predicate `hazard.natural` in `passive-state.js` | Offline: static sheet unchanged; `{defenseType:'fortitude'}` alone unchanged; `{naturalHazard:true, defenseType:'fortitude'}` = +5 | Partial. Three open items below. |

Open items, all verified in this pass:
1. **No production producer of the hazard context.** No caller passes a non-empty context to `DefenseCalculator.calculate` (the only two production calls pass none), and no
   script sets `naturalHazard`, `hazardTags` or `hazardType`. The +5 is therefore reachable only programmatically. Under the Hybrid Tabletop Adjudication
   Policy this is a **DECLARED_CONTEXT** effect: the GM or player declares "natural hazard" when the Fortitude Defense is requested. The missing piece is
   the declared-context interface (the same shared interface that Shield Surge is waiting on), not another engine. Documented, not implemented.
2. **Type is ignored by the reader and the sum is raw.** A second species Fortitude bonus under a hazard gives +7, not +5 (probe: 7 !== 5). Today no legal
   build overlaps (Kel Dor and Trandoshan carry no species Fortitude trait; the three Fortitude species traits are Feeorin, Kaminoan and Nikto), so this is latent.
3. **Summary text narrower than print.** Pack `benefit` says "Atmospheric Hazards"; the printed text and the pack description say all natural hazards.
   The predicate token list (`natural, atmospheric, weather, environmental`) is a third wording. Data-summary defect; fixing needs canonical data and
   regeneration, so it waits for the gate.

Cross-reference: Galaxy at War (TXT l.5877, l.5897) uses "+5 to all defenses against natural hazards" for creature and mount traits. A shared
`hazard.natural` declaration would serve those too.

### 3.3 ECG-003: narrowest protected amendment (stop for Doc)

Read first: `feat-ecg003-species-bonus-consumers.md` and the owner resolution record in `phase-5c-engine-contract-gaps.md` (approved in principle 2026-12-05).
`ModifierType` has no `species` member (`ModifierSource.SPECIES` is a different thing). No approved general implementation exists on main: grep and
`ModifierTypes.js` confirm it.

Consumers of species bonuses (from the existing audit, re-checked): (1) `DefenseCalculator._collectSpeciesDefenseBonus`, first non-zero source wins,
untyped sum; (2) `ModifierEngine._getSpeciesModifiers` for skills, emitted `untyped`; (3) ModifierEngine passive pool (Thick Skin); (4) DefenseCalculator
PASSIVE/STATE reader (Scion), raw sum. Duplicate application today: none in legal play. The first-non-zero rule in (1) deliberately prevents double
counting between actor fields and species item traits and must be preserved.

Proposal in two independent parts so the first can land alone:

- **Part A (needed for Thick Skin type):** `scripts/engine/effects/modifiers/ModifierTypes.js` only. Add `SPECIES: 'species'` to `ModifierType` and
  `species: 'highestOnly'` to `STACKING_RULES`. Rationale for the stacking value, for Doc to confirm and not a ruling of mine: the owner direction was
  "same-descriptor bonuses normally do not stack" and the file already encodes that for every other named type (AUD-RQ-SKL-004). Then, outside the
  protected set, retype Thick Skin and Scion of Dorin in canonical data and regenerate the pack. Protected files: one. Ratchet exception for that file
  (exact sha256, `approvalRef: ECG-003`, `approvedBy: project owner`), label applied by Doc. No new registration, no new reassignment.
- **Part B (only if a second species-typed source can reach the same defense through channel 4):** resolve stacking by type in
  `DefenseCalculator._sumPassiveStateDefenseModifiers`, the way `getContextualReflexBonus` already does with `ModifierUtils.resolveStacking`. Not needed
  today (item 2 above); recommend deferring until a real overlap exists.

Channel 2 (species skill bonuses emitted untyped) is the same decision for skills; leave as is until Doc rules on it.

Failure-first test (written): `tests/contract-gap-specs/ecg-003-species-bonus-typing.spec.mjs`, guarded by `tests/wave6a-specs-are-failure-first.test.mjs`.
Part A fails today at "ModifierType.SPECIES exists". Part B fails at "two species Fortitude bonuses vs a hazard => +5 only" (I confirmed the Part B
assertions in isolation: the preserved Scion assertions pass and that one yields 7). Before/after: Thick Skin +2 species, two species bonuses give +2,
species plus untyped stack to +4; Scion unchanged (+5 only against a hazard, 0 static).

Not done and out of scope: no separate species calculator, no feat-specific defense workaround.

### 3.4 Other F09 feats traced this pass

| Feat | Source / page | Printed (paraphrased) | Declaration, consumer, tests | Classification |
|---|---|---|---|---|
| Grand Army of the Republic Training | Clone Wars CG p.31 | Prereq "proficient with armor worn". If armor gives a Fortitude equipment bonus, apply it to Will too. | `defenseArmorRules` APPLY_ARMOR_FORT_EQUIPMENT_TO_WILL; consumer `DefenseCalculator` `willArmorBonus`, gated on armor proficiency. No test names it. Pack prerequisite is "Armor Proficiency (Light)", which is not the printed condition. | Partial: calculation path exists and gating matches print; no test; prerequisite text differs (candidate R-F09-2). Equipment-bonus non-stacking with other Will equipment bonuses not modeled (none exist). |
| Warrior Heritage | Rebellion Era CG p.36 | Gungan. +2 morale to Will Defense while wielding an atlatl or cesta. | Conditional `modifiers` +2 morale, predicate `weapon.atlatl-or-cesta-equipped` in `passive-state.js`; `bothan-will-defense` already asserts value, type, predicate and the atlatl/cesta/other-weapon cases. | Partial: value, gate and type verified offline; no production producer of the weapon context beyond the actor's readied weapon text. **Follow-up finding:** two applicable morale Will bonuses add (+4) because the state reader ignores type (failure-first spec below). |
| Bothan Will | Rebellion Era CG p.31 | Bothan. When an attack or skill check vs Will fails, +2 circumstance to Will until start of next turn. | `modifiers` +2 circumstance, predicate `trigger.enemy-failed-will`. Test `bothan-will-defense` passes. No code sets `enemyFailedWill` (limitation stated in the test). | Partial: value and type verified; trigger is a declared-context or F12 trigger with no producer. |
| Increased Resistance | Rebellion Era CG p.34 | Gamorrean. Same trigger on Fortitude, +2 circumstance until start of next turn. | `archived_triggeredDefenseRules`, an archived carrier no reader uses; `modifiers` is empty. No test. | Missing executable carrier. Same mechanic as Bothan Will carried differently. Hand to the trigger-context owner (F12); once that exists, declare it as Bothan Will does. |
| Logic Upgrade: Self-Defense | KOTOR CG p.34 (TXT l.3187) | Droids only. Once per encounter, as a reaction, +2 morale bonus to one defense of your choice until end of your next turn. | Pack `activeRules` TEMPORARY_DEFENSE_BONUS_CHOICE +2 for 1 round, no reaction, no once-per-encounter, no morale type. No consumer. | **Source now recovered from the TXT**, so the AUD-RQ-FEA-013 premise ("printed Benefit not available") is out of date for this feat. Pack disagrees with print. Needs owner decision on unblocking (R-F09-3), then a correction and a reaction contract (F12). |
| Binary Mind | Rebellion Era CG p.31 (TXT l.2744) | Cerean. Whenever an enemy tries to use a mind-affecting effect against you, the enemy rolls twice and keeps the lower. | `defenseRiders` ATTACKER_ROLL_TWICE_KEEP_LOWER; no reader. | **Source recovered**, same note as above. A roll made by the enemy: manual-resolution candidate (five standards not yet checked, needs Doc). |
| Implant Training | KOTOR CG p.33 (TXT l.3123) | Must possess an implant. Not moved an extra step down the condition track. Normal: implant characters move one extra step. | `ImplantRules` (`hasImplantTraining` by slug) suppresses the extra CT step and the -2 Will penalty; pack `resourceRules` declarations are read by nobody. The -2 Will clause is not in the KOTOR text I read; Doc's Wave 3 ruling already covers it. | Partial: runtime is a slug match, not the declaration. One test touches `ImplantRules`. Ruling preserved, no change proposed. |
| Poison Resistance | KOTOR CG p.34 (TXT l.3222) | Con 13. +5 Fortitude Defense when attacked by poison; on a successful attack take half damage. | Merged in #1204 (PoisonEngine reader), AUD-RQ-FEA-019 resolved. Matrix stale. | Not re-assessed; do not recount from the matrix. |

### 3.5 Remaining F09 feats: triage and hand-off

None of these was traced to a production consumer in this pass; the carrier and the owning family are recorded so the next wave does not re-derive them.

| Feat | Carrier today | Printed or note | Owner / dependency |
|---|---|---|---|
| Dodge, Mobility | ECG-025 A-C (merged); `getContextualReflexBonus` | Dodge text read (Core p.84, +1 dodge vs a designated opponent) | Matrix stale; re-assess after regeneration. F12/ECG-025. |
| Melee Defense | `ATTACK_OPTION` slider | ECG-016, ECG-017 | Attack-option contracts. |
| Channel Rage | modifier +5 Will, rage-spend | Galaxy of Intrigue p.25: once per day, instead of raging, +5 Will until end of encounter, counts as rage use | ECG-025 / resource tracking. |
| Brilliant Defense, Indomitable Personality | `reactionRules` TEMP_DEFENSE_BONUS_ABILITY_MOD | Once per encounter reaction; Int bonus to Reflex until start of next turn (Brilliant); Cha bonus to Will until end of next turn (Indomitable). Pack matches print. | F12 reactions plus a declared-context trigger. |
| Republic / Sith Military Training | `actionRules` / `reactionRules` | Republic: once per encounter reaction, DR 10 vs one attack when you have cover. Sith: once per encounter reaction, enemies within 6 squares of the target take -2 defenses until end of your next turn, mind-affecting. | F12 reactions; Sith needs a target-held timed penalty (protected combat layer). |
| Meat Shield | `defenseRules` GAIN_COVER... | Galaxy of Intrigue p.28: treated as in cover from an attacker when its cover is another creature | Cover authority (F12/F-cover). |
| Erratic Target | `archived_riderRules` DEFENSE_OPTION | Scavenger's Guide p.22: trade up to 2 squares of speed for +1 Dodge per square, must move 2 squares | Archived carrier; ECG-025. |
| Increased Agility | three `rules` types | KOTOR CG p.33: +2 squares Climb, Swim, Jump; keep Dex to Reflex while climbing | Movement (F-E). Pack prerequisite "Conditioning" vs printed "Conditioning" matches. |
| Wrruushi Training, Flood of Fire | `ATTACK_OPTION` | ECG-014 | Not defense mechanics in the strict sense; matrix placed them in F09. Leave to the attack family. |
| Improved Defenses, Predictive Defense, Resilient Strength, Force of Personality, Improved Damage Threshold, Fight Through Pain, Martial Arts I-III | Certified offline per matrix | not re-audited | Martial Arts I-III are PARTIAL at feat level in the matrix for reasons outside this pass. |

### 3.6 Follow-up (after Doc's 2026-12-15 review): probes and the generalized Part B gap

- Doc supports A3 as designed and ECG-003 Part A with `highestOnly`, limited to the paths Part A actually covers. Part B (cross-channel stacking) stays **open and
  unresolved**; Part A does not fix it. No amendment is implemented and no ratchet label is requested. Do not retype Thick Skin before Part A lands.
- New finding, not species-specific: `DefenseCalculator._sumPassiveStateDefenseModifiers` sums PASSIVE/STATE modifiers raw and ignores their type, so any two
  applicable same-type named bonuses (shown with two morale Will bonuses, +4 not +2) add. Failure-first spec:
  `tests/contract-gap-specs/defense-state-reader-typed-stacking.spec.mjs` (guarded; same fix as Part B, `ModifierUtils.resolveStacking` as in `getContextualReflexBonus`).
- Test-only probes added (all pass today): `tests/wave6a-gar-training-probe.test.mjs` (armor Fortitude equipment bonus is applied to Will, only while proficient with the
  armor worn, and not at all when the armor has no such bonus) and `tests/wave6a-improvised-weapon-mastery-probe.test.mjs` (the createItem hook writes exactly the
  treat-as-simple override and the +1d6 hit rider, idempotently; the pack declares only the proficiency grant). The Warrior Heritage probe turned out to duplicate
  `bothan-will-defense` except for stacking, so it became the failure-first spec above. Probes do not certify the feats.
- Doc's proposed rulings, **recorded as proposals only, not registered, register not edited**: (a) Scion of Dorin: a natural hazard is a naturally occurring environmental
  danger adjudicated as a hazard, not an attack by a creature, weapon, power or manufactured device; broader than atmospheric; GM may declare origin (P1); +5 applies only when
  that hazard targets Fortitude Defense. (b) GAR Training: the prerequisite is proficiency with the armor worn from any legitimate source (including class-granted), applied at use,
  not the Armor Proficiency (Light) feat. Both would replace R-F09-1 and R-F09-2 below once Doc formally registers them.
- PR #1219's failure-first guard (`tests/wave6a-specs-are-failure-first.test.mjs`) and its specs must be converted into rolling tests or removed in the same integration that
  implements the matching amendment.

### 3.7 Part B amendment proposal (typed stacking in the DefenseCalculator state reader) — PROPOSAL ONLY, not implemented

Status (Doc, 2026-12-15): Part B is a general defense-calculation defect, not a species-only extra. Part A (draft amendment, separate PR) does not fix it and must not be read as doing so.

- **Defect.** `DefenseCalculator._sumPassiveStateDefenseModifiers` (protected `defense-calculator.js`) adds every allowed PASSIVE/STATE modifier raw, and ignores `type`/`bonusType`
  except for the dodge filter used by flat-footed. Two applicable same-type named bonuses therefore add (verified: two morale Will bonuses give +4, two species Fortitude bonuses give +7 with Scion of Dorin).
  Source of the stacking rule: `STACKING_RULES` in `ModifierTypes.js` (AUD-RQ-SKL-004), applied elsewhere by `ModifierUtils.resolveStacking`.
- **Existing authority to reuse.** `DefenseCalculator.getContextualReflexBonus` already does exactly this for contextual Reflex bonuses: it collects the allowed entries, then
  `ModifierUtils.sumModifiers(ModifierUtils.resolveStacking(allowed))`. No new calculator or stacking table is needed.
- **Narrowest change.** In `_sumPassiveStateDefenseModifiers`, collect the entries that pass `isModifierAllowedInContext` and the state predicates as modifier objects (type from `modifier.type ?? modifier.bonusType`,
  `circumstance` identity from `modifier.circumstance`, `ruleId`/`sourceId` for de-duplication) and return `sumModifiers(resolveStacking(collected))` instead of the raw `+=`. Keep the `onlyDodge` filter. One protected file.
- **Interaction to check before implementing.** The state bonus is added to `fortMiscBonus + fortSpeciesBonus + fortAdjust` outside the ModifierEngine adjustment; same-type bonuses arriving through two different channels
  (state reader plus ModifierEngine adjustments plus species traits) would still not be compared with each other. Part B as proposed fixes stacking within the state reader only; a cross-channel
  comparison needs its own decision and stays open.
- **Failure-first test (written):** `tests/contract-gap-specs/defense-state-reader-typed-stacking.spec.mjs` (two equal morale Will bonuses count once; the greatest applies; neither applies off-context). Must pass before the amendment merges; convert it to a rolling test and remove its guard line in the same PR.
- **Regression surface:** `feat-m1c-passive-defense-family` (Martial Arts I-III dodge bonuses must still sum to +3: dodge is `stack`), `bothan-will-defense`, `flat-footed-dodge-bonus-authority`, the defense-calculator goldens.
- **Needs from Doc:** approval to prepare it as a separate draft protected amendment (AMEND-17 proposed), the label, and a decision on whether the cross-channel comparison is in or out of scope.

## 4. Rules ambiguities (candidates only, `DEFERRED_RULES_REVIEW`; not appended to the register)

All with decision authority = project owner and recommended ruling = none.
- **R-F09-1 "Natural hazards" scope.** Rebellion Era CG p.35 says "all natural hazards" with no definition; Core's Survival skill names natural hazards as a use but I could not recover a defining list from the TXT. The pack summary says atmospheric; the predicate also accepts weather and environmental. Blocks which declared contexts count, not the +5 value, type or the hazard-only limit.
- **R-F09-2 GAR Training prerequisite.** Clone Wars CG p.31 prints "proficient with armor worn" (a condition at use); the pack prerequisite is the feat Armor Proficiency (Light). Both could be source-supported. Blocks prerequisite correction only.
- **R-F09-3 AUD-RQ-FEA-013 refresh.** Printed text for Binary Mind and Logic Upgrade: Self-Defense is now recovered from the TXT. Doc to decide whether to close the "not available" premise for those two and open ordinary correction work. Not my call.
- **R-F03-1 Source verification (not a ruling).** Printed entries for Force Sensitivity and Vehicular Combat are not in the TXT; the Armor Proficiency (Light) "Normal" clause OCR says "heavy". PDF check needed before certification.
- **R-ECG003-1 Stacking value for `species`.** Proposed `highestOnly` follows the owner's stated direction; Doc to confirm at amendment approval.

## 5. Report sections requested

1. **Completed source-certified findings:** Armor Proficiency L/M/H printed text and prerequisites; Thick Skin; Scion of Dorin; GAR Training; Warrior Heritage; Bothan Will; Increased Resistance; Binary Mind; Logic Upgrade: Self-Defense; Improvised Weapon Mastery; Clawed Subspecies; Exotic Weapon Proficiency; Skill Training.
2. **Actual runtime defects:** none found that change a certified number. Latent: Scion raw-sum stacking (3.2 item 2). Retyping Thick Skin pre-amendment would crash PassiveAdapter (3.1).
3. **Missing executable carriers:** Clawed Subspecies; Vehicular Combat; Increased Resistance (archived); Logic Upgrade: Self-Defense; Binary Mind; hazard-context producer for Scion; trigger-context producer for Bothan Will; Improvised Weapon Mastery pack-side declaration (hook-only).
4. **Manual-resolution candidates (none certified):** Binary Mind; hazard declaration for Scion if Doc prefers a table call.
5. **Engine-contract blockers:** A3 (ECG-029); ECG-003 Part A (and Part B when needed); reaction contract for Logic Upgrade, Brilliant Defense, Indomitable Personality, Republic and Sith Military Training.
6. **Safe for immediate implementation (non-protected, after the #1201 gate):** none without a gate; candidates that are not protected: remove the feat-name haystack from `collectActorArmorProficiencies` after A3; add an Improvised Weapon Mastery test and align its declaration; add GAR Training and Warrior Heritage probe tests (test-only, can go in a draft PR any time, not written here).
7. **Requires Doc's authorization:** A3 amendment; ECG-003 Part A amendment and its ratchet exception; the rulings in section 4.
8. **Tests created:** `tests/contract-gap-specs/a3-armor-proficiency-contract.spec.mjs`, `tests/contract-gap-specs/ecg-003-species-bonus-typing.spec.mjs` (both failure-first, outside the rolling runner), guard `tests/wave6a-specs-are-failure-first.test.mjs` (in the rolling runner, passes). Proposed, not written: GAR Training Will-bonus probe, Warrior Heritage probe, Improvised Weapon Mastery rule test, `proficiencyGrants` retirement parity once Exotic Weapon Proficiency migrates.
9. **Git:** see the PR link in the thread reply.
10. **Next concrete action:** Doc approves or declines the A3 and ECG-003 Part A amendments; independent of that, write the three test-only probes (item 6).
