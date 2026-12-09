# Phase 5C — Skill Engine Refactor Integration TODO and Compatibility Contract (2026-12-05)

> **Revised direction (owner, 2026-12-05):** the legacy `SkillFeatResolver` is frozen. It gets no further expansion or hardening except
> to prevent an immediate regression. Feats, talents, species traits, equipment and other character features **declare** typed mechanical
> effects into one shared contract. The **V2 Skill Engine** collects, validates and resolves those effects in a deterministic order, and
> produces one authoritative skill-check result. Schemas never invoke or modify one another, and no feat name is hardcoded into skill
> math. The feat workstream owns the accuracy and portability of its declarations. The Skill workstream owns evaluation. This document does
> **not** design the replacement schema. Sections 5–9 are the integration TODO.

**Purpose:** owner addendum "Skill Refactor Compatibility". The SWSE skill system will be replaced by a V2 Skill Engine. Feats keep declaring
their mechanics as portable data; the future engine becomes their consumer. This document lists:
- what the 353 canonical feats declare today;
- what the new engine must consume;
- which open gaps become refactor requirements.

The feat workstream prepares the declarations. It does not build the engine.

- **Priority order:** canonical correctness → portable declarations → documented consumer requirements → integration with the V2 Skill Engine.
- **Certification scope:** a skill feat can be `SOURCE_VERIFIED` / `DATA_RECONCILED` / `OFFLINE_TESTED` against today's
  `SkillFeatResolver` while its V2 Skill Engine integration is still pending. Registry scopes say which.

## 1. Declarations feats ship today (packs/feats.db, 2026-12-05)

| Carrier / rule type | Feats | Current consumer | Field read-set authority |
| --- | --- | --- | --- |
| `abilityMeta.skillCheckBonuses` | 8 | `SkillFeatResolver.getSkillCheckBonuses` → `skills.js` `featSkillBonuses` | Layer B `skill.checkBonus` (parsed from the resolver) |
| `abilityMeta.skillRerolls` | 3 | `SkillFeatResolver.getSkillRerollOptions` → chat reroll buttons | Layer B `skill.reroll` |
| `abilityMeta.skillRerollOutcomeUpgrades` | 5 | `getSkillRerollOptions` keep-better upgrade (never grants a reroll) | Layer B `skill.rerollUpgrade` |
| `rules[TEAM_FEAT_SKILL_BONUS]` | 13 | `getSkillCheckBonuses` → `buildTeamFeatBonuses` (ally count player-declared) | Layer B `skill.teamBonus` |
| `abilityMeta.teamworkRules` | 13 | none (each traced; ECG-010 to ECG-013 or AUTOMATABLE_NOT_IMPLEMENTED) | — |
| `abilityMeta.skillUseRules` | 23 | partly `SkillFeatRuleResolver` / skill-use registry; mostly unreviewed (later batch) | — |
| `abilityMeta.aidAnotherRules` | 4 | `collectAidAnotherRiders`, display only (ECG-011) | — |
| `rules[MOVEMENT_MODE_*]`, movement riders | 3+ | `getMovementSkillRiders`, no caller | — |

The skill-use rule types present include Take 10/20 variants, DC and time overrides, considered-trained, reroll substitution, skill-aids-skill,
debuff-on-success, multi-target use and enable-application. They are reviewed family by family in later batches. This contract only requires
that the engine can consume them.

## 2. Capabilities the V2 Skill Engine must provide (consumer requirements)

1. **Typed bonus contributions and stacking.**
   - Every contribution carries a ModifierType. Same-type bonuses follow `ModifierTypes` stacking: competence, circumstance, etc. are
     highest-only; untyped stacks.
   - Built-in rows such as Skill Focus (+5 competence, Core p.88) are typed too.
   - **ECG-008** (approved; the team feat +3 to +7 must not sum with Skill Focus +5) is a mandatory acceptance case. Its spec is
     `tests/contract-gap-specs/ecg-008-team-competence-vs-skill-focus.spec.mjs`.
2. **Conditional modifiers.** Contributions are gated by declared context: target attitude, species/terrain, starship, "against the
   observed target", and so on. The engine must report which gate was satisfied and by which source (see 8).
3. **Skill-use-specific bonuses.** Matching is by published skill-use identity (for example Use Computer: Astrogate), never by free text.
4. **Rerolls and outcome upgrades.**
   - Reroll grants: once-per scope, resource cost, keep-better versus must-take-second.
   - Upgrades that change the outcome of a reroll granted elsewhere, without granting one.
   - A Force Point die upgrade on a skill.
5. **Take 10 / Take 20 eligibility and exceptions** (**ECG-010**, base rule first).
   - The engine knows when Take 10 is forbidden (threatened, distracted, rushed) and when Take 20 is.
   - It applies feat exceptions: Wary Sentries (Perception when threatened or rushed), Quick Skill (Take 10 when rushed; Take 20 in half
     time), Feat of Strength (Take 10/20 on a Strength check).
   - Base-rule failure-first cases come first, then the exceptions.
6. **Movement-related skill modifiers** (**ECG-010** Stealth part; movement clauses AUTOMATABLE_NOT_IMPLEMENTED).
   - Stealth penalties for moving more than speed or twice speed, and feat reductions (Covert Operatives −2).
   - Climb and Swim rates (Ascension/Aquatic Specialists).
   - Jump distance (+1 square, Unhindered Approach) and Tumble distance (+1 square, Nimble Team).
   - Movement-mode set/adjust rules (Sure Climber, Fast Swimmer, Increased Agility).
   - Outputs are distances and rates handed to whatever owns movement. The skill engine does not move tokens.
7. **Aid Another and teamwork** (**ECG-011**, skill part; base action first).
   - Eligibility, the aid check (DC 10, no Take 10), success, and the bonus delivered to the aided ally's next check.
   - Target association, and expiration or consumption of the bonus.
   - Typed riders that override the amount: +4 instead of +2 when the aided ally has the same team feat.
   - Medical Team's extra +4 HP restored on an aided Treat Injury check is a distinct healing rider, not a check bonus.
   - Team bonuses scale per matching ally (base, per-ally, cap) and are evaluated at check time.
8. **Player-declared versus verified context.**
   - Every context input records its source: `player-declared`, `gm-declared` or `verified` (token geometry or combat state).
   - Today team-feat ally counts are `player-declared`. A verified count (allies within 12 squares who own the same feat identity) may
     replace it later, and the source must stay visible on the roll.
9. **Feat-driven resource effects and special outcomes.**
   - Force Point / Destiny / Dark Side costs and the die upgrades attached to skill uses.
   - Once-per-encounter or per-day use tracking (EncounterUseTracker).
   - Special outcomes: debuff on success (Intimidator), automatic success on a skill use (Unified Squadron, after vehicle work, ECG-012),
     DC/time overrides, considered-trained, reroll substitution.
10. **Identity and lifecycle.**
    - A non-repeatable feat counts once per canonical identity (`canonical-ability-identity.js`).
    - A legacy embedded copy of a feat folds into its canonical identity.
    - Embedded copies are never assumed refreshed when packs regenerate (see section 4).

## 3. Gap disposition under the refactor

| Gap | Owner decision (2026-12-05) | Under the Skill refactor addendum |
| --- | --- | --- |
| ECG-008 competence stacking | APPROVED (general skill architecture) | Mandatory V2 Skill Engine acceptance requirement (capability 1); a patch to the legacy `skills.js` is not required first |
| ECG-010 Take 10 / Stealth movement | Design approved; implementation needs contract review | V2 Skill Engine requirement (capabilities 5 and 6); base rules before exceptions |
| ECG-011 Aid Another | Design approved; implementation needs contract review | Skill part: V2 Skill Engine requirement (capability 7). Action-economy part stays with the action architecture |
| ECG-009 Zero Range adjacency | APPROVED (general combat architecture) | Not skill-related; unaffected |
| ECG-012 Avoid Collision | Deferred to vehicle architecture | Unaffected; the special-outcome hook (capability 9) is needed once the vehicle workflow exists |
| ECG-013 Mounted Regiment | Deferred to mounted-combat architecture | Unaffected |

## 4. Existing-actor lifecycle (team feats)

- Packs regenerate; embedded actor items do not. No runtime path refreshes embedded feats from the compendium. The orphan
  `team-feat-normalization-hook` was never registered (git history), so no world holds a hook-stamped scaling rule.
- Tested (`tests/feat-team-legacy-lifecycle.test.mjs`, with the legacy shape frozen in `tests/fixtures/team-feat-legacy-records.json`):
  - A legacy copy alone (static +3, with or without canonical flags) keeps +3. No benefit is lost.
  - An old copy plus a current copy of the same feat, in either order, gives scaling once and suppresses the static +3. It is never +3 on top
    of +3 to +7.
  - Duplicate current copies count once.
  - Different team feats and unrelated skill bonuses are unaffected.
  - The fix is a small, portable identity rule in `SkillFeatResolver`: a feat identity carrying `TEAM_FEAT_SKILL_BONUS` supersedes its own
    static competence entry for the same skill. It transfers directly to the V2 engine (capability 10).
- **Migration requirement (recorded, not executed):** actors with a legacy copy get the +1 per ally / +7 maximum scaling only after their
  embedded team feat is refreshed from the compendium. Either a world migration replaces the embedded `abilityMeta` with the canonical record,
  or the V2 Skill Engine integration includes an embedded-feat refresh by canonical identity. Until then those actors keep the static +3.

## 5. Legacy freeze — classification of the Phase 5C `SkillFeatResolver` code

The working tree has no uncommitted resolver changes. The committed Phase 5C changes are classified below. None is discarded, because each
one either removes a parallel path or prevents a regression the owner named.

| Change (commit) | Classification | Keep? | Superseded by |
| --- | --- | --- | --- |
| Team scaling moved from the monkey-patch in `team-feat-runtime-patches.js` into the resolver (`adbd7bfa6`, −115/+89 lines) | Removes a parallel authority (monkey-patch). Consolidation, not new investment | Keep | Engine requirement R-4 (scaled team contribution) |
| Identity dedupe and "TEAM rule supersedes own static competence" (`50eceec77`) | Owner-required regression prevention: no double grant for legacy plus current copies | Keep | Engine requirement R-10 (identity and lifecycle) |
| ECG-008 competence-versus-Skill Focus stacking | Not patched in legacy `skills.js` (protected) | — | Engine requirement R-1 |

From now on, a legacy-resolver change needs a demonstrated immediate regression. Everything else goes into section 6.

## 6. Integration TODO — feat-side declarations the V2 Skill Engine must consume

"Current support" means today's legacy consumer. "Missing" means an execution capability the engine must supply. A row is done only when its
acceptance case (section 8) passes against the V2 Skill Engine.

### 6.1 Check bonuses (`abilityMeta.skillCheckBonuses`)

| Feat | Declared effect | Current support | Missing / migration |
| --- | --- | --- | --- |
| Veteran Spacer | +5 species, Use Computer, application Astrogate (aboard a starship) | Resolver applies; application gate | Skill-use identity matching (R-3); starship context source (R-8) |
| Disarming Charm | +2 circumstance (conditional) | Resolver applies | Typed stacking (R-1); context gate provenance (R-8) |
| Master of Disguise | +5 (typed `feat`) | Resolver applies | Verify bonus type against the ModifierTypes vocabulary (R-1); no rules change |
| Droid Focus | +1 (typed `feat`) | Resolver applies | As above |
| Powerful Rage | +4 untyped Strength skills while raging | Resolver plus RageEngine context flags | Rage state as a declared condition (R-2), not a RageEngine side channel |
| Focused Rage | −5 (type `rage`) and permission to use patience skills while raging (`RAGE_ALLOW_PATIENCE_SKILLS`) | Resolver plus RageEngine | Penalty typing (R-1); permission effect (R-6) |
| Pall of the Dark Side | +½ Dark Side Score (min +1) to Use the Force to resist Sense Force | Resolver, `requiresContextFlags: resistDetection` | Formula value source (R-9); context gate (R-2/R-8) |
| **Mind of Reason** | Today: emulated as an untyped `abilityDelta` bonus (WIS − INT, use-better) on 10 INT skills | Works numerically through the resolver | **Declaration shape to migrate**: an ability-substitution permission (WIS for INT, use-better) (R-5). It stays an emulated bonus until the engine provides substitution, because changing it earlier would break current behavior |

### 6.2 Rerolls and outcome upgrades

| Feat | Declared effect | Current support | Missing |
| --- | --- | --- | --- |
| Conditioning, Dreadful Countenance, Nikto Survival | Reroll grant, keep second | `getSkillRerollOptions` → chat buttons | Reroll grant effect with scope/frequency/cost (R-7) |
| Perfect Intuition, Perfect Swimmer, Flawless Pilot, Hunter's Instincts, Forest Stalker | Keep-better upgrade of a reroll granted **elsewhere**; never grants one | Resolver upgrade path | Outcome-modifier effect that requires an existing grant (R-7) |
| Rebellion-era species skill feats | Force Point die upgrade on skill checks | `RebellionSpeciesSkillFeatRuntime.getForcePointDieUpgrade` (separate runtime) | Resource-rider effect (R-9); fold this side runtime into the engine |

### 6.3 Team feats (13 × `TEAM_FEAT_SKILL_BONUS` + 13 × `teamworkRules`)

| Declared effect | Feats | Current support | Missing |
| --- | --- | --- | --- |
| Competence +3, +1 per matching ally within 12 squares, max +7 | all 13 | Resolver, ally count `player-declared` via `TeamFeatRuntime.promptForTeamFeatAllyCounts` | Scaled contribution (R-4); verified ally count by feat identity (R-8); **ECG-008** stacking with Skill Focus (R-1) |
| Take 10 allowed when threatened/rushed (Perception) | Wary Sentries | None (**ECG-010**) | Take 10/20 permission model, base rule first (R-6) |
| Stealth movement penalty reduced by 2 | Covert Operatives | None (**ECG-010**) | Movement-derived skill penalties (R-6) |
| Aid Another override (+4 if the ally has the same feat) | Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists | None (**ECG-011**, skill part) | Aid Another lifecycle and typed rider (R-11) |
| Aid healing rider (+4 HP on Treat Injury) | Medical Team | None (**ECG-011**) | Distinct healing rider, not a check bonus (R-11) |
| Climb/Swim rate; Jump +1 square; Tumble +1 square | Ascension, Aquatic, Unhindered Approach, Nimble Team | None (AUTOMATABLE_NOT_IMPLEMENTED) | Movement outputs (R-6) |
| Auto-succeed skill use | Unified Squadron | None (ECG-012, vehicle) | Special-outcome effect (R-9), after vehicle architecture |
| Ride-check defense reaction | Mounted Regiment | None (ECG-013, mounted) | After mounted-combat architecture |

**Migration:** see section 4, plus the duplicate-record rule R-10.

### 6.4 Skill-use rules (`abilityMeta.skillUseRules`, 23 feats)

These are inventoried here and classified feat by feat in a later batch. The engine needs one effect category per row family.

| Effect family (R-#) | Rule types (feats) |
| --- | --- |
| Take 10/20 permissions (R-6) | `TAKE_10_WHEN_RUSHED`, `TAKE_20_HALF_TIME` (Quick Skill); `TAKE_10_OR_20_ON_STRENGTH_CHECK` (Feat of Strength); `REDUCE_RUSH_PENALTY_OR_TIME` (Gearhead) |
| Training / permission (R-6) | `CONSIDERED_TRAINED` (Informer); `SELECTED_SKILL_TRAINING` (Logic Upgrade: Skill Swap); `ENABLE_SKILL_APPLICATION` (Biotech Surgery); `LANGUAGE_PICK_ENTITLEMENT` (Linguist) |
| DC / time / action overrides (R-9) | `SKILL_USE_DC_ADJUSTMENT` (Expert Briber); `SKILL_USE_TIME_OVERRIDE` (Droidcraft, Surgical Expertise); `TIME_REDUCTION` (Informer); `PERSUASION_STANDARD_ACTION` (Silver Tongue); `SELF_APPLICATION_PENALTY` (Biotech Surgery) |
| Reroll substitution (R-7) | `REROLL_SUBSTITUTION` (Informer) |
| Skill aids skill (R-3) | `SKILL_AIDS_SKILL_USE`, `STEALTH_DRAW_OR_PASS_HIDDEN_OBJECT` (Improved Sleight of Hand) |
| Outcome riders on success (R-9) | `INTIMIDATE_DEBUFF_ON_SUCCESS` (Intimidator); `DECEPTION_VS_WILL_FEAR_PUSH` (Hideous Visage); `TWO_SWIFTS_MAKE_TARGET_FLAT_FOOTED` (Combat Trickery); `ASTROGATION_HYPERSPACE_TANGLE_BONUS` (Hyperblazer) |
| Multi-target / special uses (R-3/R-9) | `MULTI_TARGET_SKILL_USE` (Expert Droid Repair, Experienced Medic); `DECEPTION_IMPERSONATE_SPECIFIC_PERSON` (Impersonate); `SCAVENGE_MATERIALS` (Scavenger); `RISK_TAKER_CLIMB_JUMP` (Risk Taker); `IGNORE_COVER_AND_CONCEALMENT` (Read the Winds); `MOVEMENT_THROUGH_THREATENED_WITH_DECEPTION` (Disturbing Presence) |

Movement-mode rules (`MOVEMENT_MODE_SET/ADJUST/BONUS`: Sure Climber, Fast Swimmer, Increased Agility) feed R-6 outputs.

## 7. Cross-system contributors today (the parallel paths the engine absorbs)

`scripts/rolls/skills.js` currently sums separate contributors itself. Each one is a candidate publisher into the shared effect contract.
None is changed in Phase 5C.

| Contributor | Source system | Today |
| --- | --- | --- |
| `SkillFeatResolver.getSkillCheckBonuses` / `getSkillRerollOptions` | Feats (and team feats) | Summed into `baseBonus` as `featSkillBonuses.total` |
| `TeamFeatRuntime.promptForTeamFeatAllyCounts` | Feats | Pre-roll context prompt |
| `RebellionSpeciesSkillFeatRuntime.getForcePointDieUpgrade` | Feats (species-locked) | Separate runtime |
| `RageEngine.getSkillContextFlags` | Species / feats | Context side channel |
| `resolveEquipmentForSkillUse` | Equipment | Summed separately |
| `ImplantEffectRules` | Equipment (implants) | Separate |
| `SpeciesRerollHandler` | Species | Separate reroll path |
| `shaperLoreBonus`, `observedSkillBonus` / `observedSkillRerolls`, `canMasterSaboteurReroll`, `resolveSaboteurSkillUse`, `spendMasterOfMovement` | Class features / talents | Each special-cased in `skills.js` |
| Built-in `trained` / `focused` (+5 / +5) | Derived skill schema | Hard-added in `skills.js` and `derived-calculator.js`. They need typing (Skill Focus = competence) for R-1 |

**Recommendation recorded (owner's, 2026-12-05):** make the shared mechanical-effect contract one of the **first** architectural decisions
of the Skill Engine overhaul, so the new calculator does not need per-source patches later.

## 8. Required engine capabilities (renumbered as requirements)

| ID | Requirement | From section 2 |
| --- | --- | --- |
| R-1 | Typed contributions and central stacking, including the built-in Skill Focus/trained rows | 1 (ECG-008) |
| R-2 | Declared conditions/gates evaluated centrally (rage state, attitude, terrain, target) | 2 |
| R-3 | Skill-use identity matching; skill-aids-skill; multi-target uses | 3 |
| R-4 | Scaled contributions (base, per-matching-ally, cap) evaluated at check time | 7 |
| R-5 | Ability substitution permission (with use-better) | new: Mind of Reason |
| R-6 | Permissions: Take 10/20 eligibility and exceptions, considered-trained, enable application, movement-derived penalties and movement outputs | 5, 6 (ECG-010) |
| R-7 | Reroll grants (scope, frequency, cost, keep rule), upgrades of existing grants, reroll substitution | 4 |
| R-8 | Context provenance: `player-declared` / `gm-declared` / `verified`, shown on the roll | 8 |
| R-9 | Resource costs/riders, formula value sources, DC/time/action overrides, outcome riders, special outcomes | 9 |
| R-10 | Canonical identity: non-repeatable feats count once, legacy copies fold in, no assumed refresh of embedded copies | 10 |
| R-11 | Aid Another lifecycle: eligibility, aid check, delivery, consumption, typed overrides, distinct healing rider | 7 (ECG-011 skill part) |

Deterministic order (owner): collect → validate → filter by gates → resolve substitutions/permissions → stack typed bonuses → roll →
reroll/upgrade → outcome riders and resources. The order is recorded as an owner direction. Its detailed semantics belong to the Skill
workstream.

## 9. Regression acceptance tests the V2 Skill Engine must keep green

Existing offline tests. They currently target the legacy consumer and must be re-pointed, not deleted, when the engine lands:

- `tests/feat-m1c-skill-family.test.mjs` — check bonuses, rerolls, upgrade-never-grants, team scaling 3/5/7/7, negative count → 3, per-rule key
  precedence, no monkey-patch.
- `tests/feat-team-legacy-lifecycle.test.mjs` with `tests/fixtures/team-feat-legacy-records.json` — the legacy lifecycle and
  duplicate-record matrix (section 4).
- `tests/contract-gap-specs/ecg-008-team-competence-vs-skill-focus.spec.mjs` with `tests/feat-ecg008-spec-is-failure-first.test.mjs` — must flip
  from failure-first to passing. The guard is then retired with an owner-recorded resolution.
- `tests/phase-5c-ratchet-feat-contracts.test.mjs` and the Layer B validator `skill.*` contracts — re-derive the read-sets from the engine's
  consumer instead of the resolver.
- `tests/derived-skill-focus-single-calculation.test.mjs`, `tests/skill-roll-dialog-base-authority.test.mjs`,
  `tests/equipment-skill-hook-roll-regression.test.mjs`, `tests/phase2-reroll-outcome-integrity.test.mjs`,
  `tests/phase3-reroll-supersession.test.mjs`, `tests/species-skill-ownership.test.mjs` — cross-system parity.

New acceptance cases the engine must add. Each is failure-first until delivered. Rule content is limited to established rulings:

1. Skill Focus +5 and team +3 to +7 → highest competence only (ECG-008, approved).
2. Mind of Reason → WIS replaces INT only when better, on the 10 declared skills. The result equals today's emulated value.
3. Perfect Swimmer without any Swim reroll grant → no reroll offered. With a grant → keep better.
4. Team feat ally count records provenance. A verified count, once available, never silently replaces a declared one.
5. Wary Sentries / Quick Skill / Feat of Strength → base Take 10/20 restriction first, then the exception (ECG-010; implementation needs
   contract review).
6. Aid Another base action, then the +4 override, then the Medical Team healing rider kept separate (ECG-011; implementation needs contract
   review).
7. Legacy plus current copies of one team feat → one scaled contribution (R-10).

## 10. Owner decisions still open for the Skill workstream (not decided here)

- The schema of the shared effect contract (the owner recommends deciding it first).
- Whether Mind of Reason's declaration is migrated in the canonical data before or at engine cutover. The feat side is ready to re-declare
  it once R-5 exists.
- Bonus-type vocabulary for `feat` / `rage` / `species` labels used in current declarations. Each row is verified against its printed source
  before re-typing. No type is changed in Phase 5C.

## 11. Hybrid Tabletop Adjudication Policy — Skill Engine requirements (owner, 2026-12-05)

The policy text is in `CLAUDE.md`. For the Skill Engine it means:

- **Facts come from either source.** The engine accepts situational facts established automatically *or* declared by a player/GM, and
  records each fact's source (`verified` / `player-declared` / `gm-confirmed`) on the roll (extends R-8). No canvas, token, target actor
  or combat tracker is ever required to apply a skill feat.
- **Declared inputs needed by current feat declarations:**
  - qualifying-ally count (13 team feats; accepted primary input);
  - threatened / rushed / distracted (Take 10/20 permissions: Wary Sentries, Quick Skill, Feat of Strength; R-6);
  - Stealth movement band (Covert Operatives; open question HP-Q2);
  - "aided by an ally (with the same team feat)" (ECG-011, narrowed: no cross-actor lifecycle required; R-11);
  - context gates already declared through `requiresContextFlags` (Pall of the Dark Side `resistDetection`, rage state).
- **Verified state is optional:** it may only suggest or prefill. Precedence when verified and declared facts disagree is open owner
  question HP-Q1.
- **No double application:** when a fact is both verified and declared, the benefit is applied once (same rule as the R-10 identity dedupe).
- **Deterministic math stays automated:** once facts are set, typed stacking (ECG-008), scaled team bonuses, substitutions (Mind of Reason),
  rerolls/upgrades and resource costs are computed by the engine. They are never left to the table.
- **MANUAL_RESOLUTION** is acceptable for table-resolved outcomes (for example Unified Squadron's automatic Avoid Collision success,
  Mounted Regiment's Ride-as-Reflex reaction). The engine must not claim to enforce them, and their player/GM action must be stated.
- **Acceptance cases added:**
  1. A declared ally count with no tokens gives the same result as a verified count.
  2. Take 10 offered with no combat tracker; the threatened restriction is applied only when declared (once R-6 lands).
  3. A declared plus verified identical fact is applied once.

### 11.1 Owner decisions (2026-12-07)
- **HP-Q1 (Option B):** verified state (tracker, tokens) only prefills a contextual fact. The submitted player/GM declaration is
  authoritative, subject to GM override, and provenance is recorded. The same rule governs skill facts (threatened/rushed, ally count,
  movement band).
- **HP-Q2:** the V2 Skill Engine accepts a **declared Stealth movement circumstance** and applies the published movement penalty plus
  qualifying feat adjustments (Covert Operatives −2), with no canvas or token verification. This supersedes "open question HP-Q2" in
  section 11 and is a required Skill Engine capability (R-6). Not implemented in the legacy `SkillFeatResolver`.

## Status update — ECG-008 (2026-12-09)
The ECG-008 spec and guard listed above have flipped as planned.
- The contract now lives in `tests/skill-engine-ecg008-competence-stacking.test.mjs` (rolling suite).
- The spec and guard files are retired.
- The resolution is recorded in `docs/audits/phase-5c-engine-contract-gaps.md` ("ECG-008 implementation record").
