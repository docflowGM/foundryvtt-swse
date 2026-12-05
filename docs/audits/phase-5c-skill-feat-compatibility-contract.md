# Phase 5C — Skill-Feat Compatibility Contract for the V2 Skill Engine refactor (2026-12-05)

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
