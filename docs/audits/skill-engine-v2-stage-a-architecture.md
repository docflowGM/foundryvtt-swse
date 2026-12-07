# SWSE V2 Skill Engine — Stage A: Architecture Foundation (2026-12-07)

**Status:** Stage A checkpoint (architecture, contract, plan, failure-first specs). **No production behavior is changed.** The production
Skill Engine rewrite (Stage B onward) is not started and waits for owner review of this document.

**Branch:** `claude/loving-babbage-4cnd2s`, based on `refactor/coordinated-backlog-completion` (PR #1190) at `063069ab6`. Draft PR targets
that branch. The Phase 5C feat workstream (PR #1191, `feature/phase-5c-mechanical-convergence`) is a separate branch and is not modified here.

**Authority:** the repository at `063069ab6` is the implementation authority. Published SWSE rules and errata are the rules authority. Rules
questions found during this audit are registered (`AUD-RQ-SKL-001`–`003`) and are not decided here.

---

## A. Current-state verification

### A.1 Branches, PRs and ancestry (verified 2026-12-07)

| Item | Finding |
|---|---|
| Architecture workstream | PR #1190 `refactor/coordinated-backlog-completion` → `main`, head `063069ab6` |
| Phase 5C feat workstream | PR #1191 `feature/phase-5c-mechanical-convergence` → `refactor/coordinated-backlog-completion`, head `63b746d14`, forked at `325c5ee8f` (the base has since moved; see the Phase 5C governance blocker) |
| Skill Engine workstream | This branch, from the #1190 head. Ancestry: `main` ← #1190 ← (this branch, sibling of #1191) |
| Skill-domain code already changed on #1191 but not on #1190 | `scripts/engine/skills/skill-feat-resolver.js` (team-feat scaling folded in, identity dedupe), `scripts/engine/feats/team-feat-runtime-patches.js`, `scripts/utils/canonical-ability-identity.js` |
| Phase 5C protected-contract ratchet | Exists on #1191 only (`data/audits/phase-5c-ratchet/protected-combat-contracts.json`). It protects skill-path files: `scripts/rolls/skills.js`, `rolls/roll-config.js`, `rolls/custom-skill-roller.js`, `rolls/force-powers.js`, `rolls/skills-reference.js`, `combat/rolls/enhanced-rolls.js`, `actors/derived/derived-calculator.js`, `engine/effects/modifiers/ModifierEngine.js`, `ModifierTypes.js`, `engine/roll-engine.js`, `governance/actor-engine/derived-recalc.js` |
| Phase 5C skill contract | `docs/audits/phase-5c-skill-feat-compatibility-contract.md` exists on #1191 only. This document adopts it as the feat-side input (section B.6) |
| Other in-flight work touching skill execution | Class/Force phase chain PRs #1122–#1164 (Force Point receipts, Temptation, Serenity: RollCore and ForcePointsService paths); none edits the skill files listed above (by PR title and branch scope; not diffed individually) |

### A.2 Prior audit material

| Reference | Availability | Use in this document |
|---|---|---|
| `SWSE_Skill_Ecosystem_Canonical_Audit_Master.md` (Checkpoints 11–15, SkillInteractionContract v0.3/v0.4, roadmap R0–R6) | **Not available.** Not in the repository on any branch (`git grep` over every remote branch, `docs/` and `data/`), and not on this machine | Not cited as fact. Its findings as summarized in the owner's directive are treated as hypotheses and re-verified below; its contract text could not be compared |
| `docs/audits/phase-5c-skill-feat-compatibility-contract.md` (#1191) | Available | Feat-side requirements R-1–R-10, acceptance tests, HP-Q1/HP-Q2 rulings |
| `docs/audits/skill-roll-dialog-base-authority.md` | Available | Dialog base total = derived total (fixed defects A and B) |
| `data/audits/architecture-census/contracts/domain-facts/skills.json`, `domains/skills.json` | Available, audited at `f734b4d33` (older) | Re-derived at the current head (A.3) |
| Skill Challenge audits (`docs/audits/skill-challenge-*.md`) | Available | Skill Challenge boundary (C-SKL-1) |

### A.3 Skill domain at the current head

- **Census refresh.** `tools/architecture-census/build-census.mjs --current` was run at `063069ab6` (output not committed). 64 skill-named
  files under `scripts/`, about 19,460 lines in total (the `f734b4d33` census counted 34 runtime modules and 7,059 SLOC under a narrower
  domain assignment; the numbers are not comparable one to one).
- **Unreachable** (census `orphan-unreferenced` / `unreachable-importers-only`):
  - `scripts/skills/skill-uses.js` (3,453 lines);
  - `scripts/rolls/skills-reference.js`;
  - the four skill-feat normalization-hook modules (`skill-feat-normalization-hooks.js`, `skill-feat-expanded-normalization-hooks.js`,
    `skill-feat-expanded-addendum-normalization-hooks.js`, `rebellion-species-skill-feat-normalization-hooks.js`);
  - `houserules/houserule-skill-training.js` and `houserules/houserule-healing-skill-integration.js` (reachable only from unreachable
    importers).
  - Every other skill-named module is statically or dynamically reachable.
- **Identity data:**
  - Skills: 25 records in `data/skills.json` versus 19 in `packs/skills.db`. The difference is entirely Knowledge: the data file has seven
    Knowledge fields, the pack has one "Knowledge" record (18 shared skills + 7 versus 18 + 1). See `AUD-RQ-SKL-003`.
  - Extra skill uses: 140 entries in `data/extraskilluses.json` versus 138 in `packs/extraskilluses.db`. Neither set has duplicate names;
    the two use different identity schemes (several data entries carry no skill key; titles differ, for example "Catch self when falling"
    versus "Catch self when falling | climb"). Reconciliation is required before either is treated as canonical.
  - Skill definitions also live in code: `CANONICAL_SKILL_DEFS` (`utils/skill-normalization.js`, 11 importers), the progression
    `skill-registry.js` (12 importers), and `CONFIG.SWSE.skills`.
  - Two modules export the same `ExtraSkillUseRegistry` symbol: `engine/skills/extra-skill-use-registry.js` and
    `utils/extra-skill-use-registry.js`.

### A.4 Live skill-check path (as executed today)

1. **Entry points:**
   - sheet/shell → `rollSkillWithConfig` (dialog: `rolls/roll-config.js`) → `rollSkill` (`scripts/rolls/skills.js`);
   - `SWSERoll.rollSkill` (`combat/rolls/enhanced-rolls.js`, used by grappling, reactions, fire state and the Atlas shell) → the same
     `rollSkill`;
   - extra skill uses → `SkillUseFilter.rollSkillUseApplication`.
2. **Base:**
   - `system.derived.skills[key].total` (DerivedCalculator).
   - It sums these buckets: ability, misc, species/special-ability passive bonuses, trained or ranks, half level, the Skill Focus checkbox,
     occupation, the ModifierEngine `skill.<key>` aggregate (typed stacking applies inside this bucket only), passive-state modifiers and
     the condition penalty.
3. **Permission:**
   - `SkillEnforcementEngine.evaluate` runs the rule pipeline (`engine/skills/rules/*`).
   - Only `allowed` is read; its penalties, substitutions and overrides are discarded.
4. **Roll-time contributors**, added to the base as plain numbers:
   - `SkillFeatResolver.getSkillCheckBonuses`;
   - equipment skill hooks (`resolveEquipmentForSkillUse`);
   - Shaper Lore and Targeted Suspect;
   - the custom modifier;
   - team-feat ally counts (prompt) and the Force Point die upgrade.
5. **Execution:** `RollCore.execute` (Take 10/20 handling, Force Point, keep-better dice for Master Saboteur, Score and Master of
   Movement).
6. **After the roll:**
   - chat card;
   - feat reroll buttons (`SkillFeatResolver.buildRerollChatOptions`) and implant Knowledge rerolls;
   - species reroll offer (`SpeciesRerollHandler`). Its result is returned to the direct caller only.

### A.5 Prior findings re-verified against current code

| # | Finding (owner's summary of the earlier audit) | Status at `063069ab6` | Evidence |
|---|---|---|---|
| F1 | Skill bonuses are summed without respecting bonus type | **Reproduced** | `skill-feat-resolver.js:269-300` records `type` then sums all values; `skills.js:294` adds that sum to the derived total; DerivedCalculator sums species, focus, state and occupation buckets untyped (`derived-calculator.js:536-715`). Spec **S1** |
| F2 | Trained-only restrictions depend on which interface starts the check | **Reproduced** | Application-level `trainedOnly` is enforced by callers only (`character-like-sheet.js:1021`, `:6535`; `crew-skill-router.js:282`), each reading raw `system.skills[key].trained`; `rollSkill`/`rollSkillUseApplication` do not enforce it (comment at `crew-skill-router.js:275-280`) |
| F2b | (new) Considered-trained is not honored at the canonical gate | **Found** | Three training answers coexist: raw `skill.trained` (`rules/training-rule.js`, sheet, crew router); DerivedCalculator (hard-coded talent names Force Intuition, Force Deception, Force Treatment, Force Persuasion, plus Logic Upgrade and ranks, `derived-calculator.js:519-641`); passive rule tokens `TREAT_SKILL_AS_TRAINED` (`enhanced-rolls.js:1298-1304`). `SWSERoll.rollSkill` pre-checks the token, then `rollSkill`'s gate re-checks the raw flag. Spec **S2** |
| F3 | Rerolls produce separate results without updating the original check | **Reproduced** | Feat rerolls post a separate card with their own `finalTotal` (`skill-feat-resolver.js:386-462`); the original message is not updated, and Skill Challenge review reads the original message total (`SkillChallengeRollAdapter.js:38-45`). Species rerolls return a new roll to the direct caller only (`skills.js:409-413`) |
| F4 | Substitutions are not routed through the authoritative calculation | **Partly reproduced** | Skill-use substitutions resolve a target skill (`resolveSkillUseSubstitution`) but the pipeline's `substitutionRule` is an empty stub; ability substitution (Mind of Reason class) has no general mechanism. DerivedCalculator honors only `selectedAbility` |
| F5 | Some systems use their own skill-roll formula | **Reproduced** | Rolling outside `rollSkill` with a separately read total: Force powers and regimens (`RollCore.execute` with UtF total), lightsaber construction (`RollEngine.safeRoll`), Sith talent actions (9 × `RollEngine.safeRoll`), vehicle installation and custom vehicle design (`new Roll('1d20')` + raw `system.skills.mechanics.total`). These skip roll-time contributors (feat bonuses, equipment, team, rerolls). Primary reads of the non-schema `system.skills.<key>.total`: spec **S3** |
| F6 | (new) Take 10/20 legality is advisory only | **Found** | The dialog shows a note ("not threatened or distracted"); no engine check, and no reader for published exceptions (Wary Sentries, Quick Skill, droid-part `take10Threatened`) |
| F7 | (new) Rule-pipeline outputs are computed and dropped | **Found** | Armor and condition penalties from `SkillEnforcementEngine` are discarded (correctly, since the derived total already contains them), so the pipeline duplicates logic it never applies |

---

## B. Reconciled architecture

### B.1 Principles

1. **One lifecycle, one result.** Every skill check, from any entry point, runs one pipeline and produces one `SkillCheckResult`. Domain
   owners consume the result; none recalculates or rerolls a skill.
2. **Declarations in, execution out.** Feats, talents, species, equipment, conditions and effects publish typed declarations in one
   vocabulary (B.3). The engine evaluates them. No source name appears in skill math.
3. **Reuse, do not rebuild.**
   - `ModifierTypes` stacking rules;
   - `ModifierEngine` collection (its source registry already spans feats, talents, species, items, conditions, passives and effects);
   - `DerivedCalculator` for the static sheet value;
   - `RollCore` for dice, Take X and Force Points;
   - the existing equipment and armor authorities (`armor-usage-resolver`, `equipment-skill-hook-resolver`, `engine/equipment/*`);
   - `EncounterUseTracker` for usage limits;
   - the Skill Challenge store and adapter for challenges.
4. **Hybrid tabletop adjudication** (owner policy; HP-Q1 Option B). Context facts may be verified, player-declared or GM-declared. Verified
   state only prefills. The submitted declaration governs. Provenance is kept on the result.
5. **Clean cutover.** No permanent dual paths. Legacy readers are migrated by a one-time, tested data migration where shape changes;
   compatibility shims are time-boxed to one stage and listed for deletion (section D).

### B.2 Pipeline (execution order)

| Step | Responsibility | Reused authority | New code |
|---|---|---|---|
| 1. Request | Normalize the `SkillCheckRequest` (B.4): canonical skill and skill-use identity, mode, declared context with provenance | `canonicalizeSkillKey`; extra-skill-use registry (after reconciliation) | Request builder (replaces ad hoc option bags) |
| 2. Identity | Fold embedded legacy copies into canonical identities; one grant per non-repeatable identity | `canonical-ability-identity.js` (#1191 changes) | none |
| 3. Permission | One `PermissionDecision`: trained / considered-trained (single training authority), application `trainedOnly`, Take 10/20 legality and exceptions, retry rules, resource availability | rule pipeline structure (`engine/skills/rules/*`) kept as the evaluation frame; `SkillAttemptRegistry` for retries | training authority consolidation; Take X legality; trainedOnly enforcement moved from callers into the gate |
| 4. Substitution | Skill-for-skill (skill-use substitutions) and ability-for-ability (Mind of Reason class) before contributions are collected | `resolveSkillUseSubstitution` logic (re-homed) | ability-substitution declaration support |
| 5. Contributions | Collect every contribution as a typed ledger entry: static sheet entries and situational entries | `ModifierEngine` collectors; DerivedCalculator buckets emitted as typed entries instead of a summed number; equipment hooks; armor ACP from `armor-usage-resolver` | ledger entry emission |
| 6. Stacking | One pass over the whole ledger with `STACKING_RULES` | `ModifierTypes`, ModifierEngine stacking resolver | none beyond calling it once over the full ledger |
| 7. Roll | Dice, Take X, Force Point, die upgrades, keep-better dice | `RollCore.execute` | none |
| 8. Reroll lineage | Reroll grants and outcome upgrades attach to the original check (same `checkId`); the final result is recomputed once; usage limits enforced | `EncounterUseTracker`; existing reroll declarations | lineage on the result; chat update of the original card |
| 9. Result | `SkillCheckResult` (B.4) with final total, success against DC when given, ledger, provenance, outcome riders | `SWSEChat` card | result object; outcome-rider list |
| 10. Hand-off | Domain owners apply outcomes (healing, Force resources, vehicle and crafting transactions, Skill Challenge progress, GM adjudication) | existing domain engines | none in the skill engine |

The static sheet value is steps 2, 5 and 6 over static entries only: the same code path, without situational entries or the roll. That
removes the current split where the sheet total and roll-time contributors are computed in different places.

### B.3 Shared mechanical-effect contract: `SkillEffect` declarations (v1, proposed)

Every source declares skill effects as a list of `SkillEffect` objects. All share an envelope:

| Field | Meaning |
|---|---|
| `kind` | One of the kinds below |
| `source` | Canonical identity of the owning document (`identityKey` / canonicalId), item id, item type |
| `scope` | `skill` (canonical key or list), optional `skillUse` (canonical use identity), optional `application` |
| `when` | Conditions: a list of named context facts (B.5), each satisfied by verified or declared input |
| `limit` | Optional usage limit `{ per: 'round' \| 'encounter' \| 'day', key }`; enforced or player/GM-tracked per owner HP-Q3 |
| `cost` | Optional resource cost `{ resource: 'forcePoint' \| 'destinyPoint' \| ..., amount }`; paid through the owning resource authority |

| `kind` | Payload | Replaces today |
|---|---|---|
| `bonus` | `value` (number or formula), `type` (ModifierTypes) | `abilityMeta.skillCheckBonuses`, skill-target `modifiers`, species `passiveSkillBonuses`, equipment skill hooks' bonuses, team `TEAM_FEAT_SKILL_BONUS` (with `scaling: { perAlly, max, fact }`) |
| `penalty` | `value`, `type` | armor check penalty (from armor authority), condition track, movement penalties (Stealth) |
| `trained` | `treatAs: 'trained'` | `TREAT_SKILL_AS_TRAINED` tokens; DerivedCalculator's hard-coded talent names; Logic Upgrade swap |
| `permission` | `allow` or `deny` of an action mode: `take10`, `take20`, `untrainedUse`, `retry`, with the circumstances it overrides (`threatened`, `rushed`, `distracted`) | `skillUseRules` Take 10/20 variants, droid-part `take10Threatened` |
| `abilitySubstitution` | `from`, `to` ability | Mind of Reason class (no general carrier today) |
| `skillSubstitution` | `fromSkill`, `toSkill` | `abilityMeta.skillUseSubstitutions` |
| `reroll` | `outcome: 'keepBetter' \| 'mustAccept'`, `trigger` (always, on failure, natural 1, ...) | `abilityMeta.skillRerolls`, species rerolls, implant Knowledge rerolls, Master of Movement |
| `rerollUpgrade` | changes the outcome of a reroll granted elsewhere; grants none | `abilityMeta.skillRerollOutcomeUpgrades` (Perfect Swimmer class) |
| `dieUpgrade` | Force Point die step upgrade | `RebellionSpeciesSkillFeatRuntime.getForcePointDieUpgrade` |
| `override` | `dc`, `actionCost`, `time` overrides for a skill use | `skillUseRules` DC/time overrides |
| `aid` | Aid Another modifiers: amount override (+4 with the same team feat), eligibility | `abilityMeta.aidAnotherRules` |
| `outcome` | rider produced on a result (`onSuccess`, `onFailure`, `byMargin`) for a domain owner: debuff, healing amount, auto-success, enable application | `skillUseRules` debuff-on-success, Medical Team healing rider, `buildSkillResultRiders` |

**Migration of carriers (one time, tested):** current `abilityMeta.*` skill carriers on feats, talent rule tokens, species flags,
special-ability `passiveSkillBonuses` and equipment `skillHooks` are rewritten to `SkillEffect` lists by a world/pack migration (D.3). The
engine reads `SkillEffect` only. No runtime translator from old shapes is kept after the cutover stage.

### B.4 Request, decision and result objects

- **`SkillCheckRequest`:**
  - `actor`;
  - `skill` (canonical key) and optional `skillUse` (canonical identity);
  - `mode`: `roll`, `take10` or `take20`;
  - optional `dc`;
  - `context`: named facts with provenance (B.5);
  - `options`: Force Point, chosen rerolls, custom modifier with reason;
  - `origin`: sheet, shell, extra use, talent, Force, vehicle, crafting, Skill Challenge or GM;
  - `requestId`.
- **`PermissionDecision`:**
  - `allowed` and `reasons[]`;
  - `trainedState`: `trained`, `considered-trained` (with source) or `untrained`;
  - `modeAllowed` (with the exception source when one applied);
  - `costs[]`.
- **`SkillLedgerEntry`:** `{ source, kind, type, value, scope, condition satisfied (fact + provenance), applied | suppressed (stacking reason) }`.
- **`SkillCheckResult`:**
  - `checkId`, request echo, decision;
  - ledger and `staticTotal` / `situationalTotal` / `bonus`;
  - roll data (dice, natural, Take X value);
  - reroll lineage (`attempts[]`, `finalAttempt`) and `finalTotal`;
  - `success` / `margin` when a DC is given;
  - `outcomes[]` (riders for domain owners);
  - `provenance` (facts used).
  - Consumers read `finalTotal`, never a component.

### B.5 Context facts and provenance

- Facts are named, versioned identifiers, for example:
  - `threatened`, `rushed`, `distracted`;
  - `alliesWithFeat(<identity>)` (count);
  - `targetAttitude`;
  - `movedMoreThanSpeed`, `movedTwiceSpeed` (HP-Q2 Stealth movement);
  - `aboardStarship`, `biotechDevice`, `observedTarget`, `aidedBy`.
- Each fact carries `value` and `provenance`: `verified` (from tracker, tokens or state), `player-declared` or `gm-declared`.
- Verified values prefill only. The submitted value governs (HP-Q1). A fact used by two declarations is applied once.
- The engine performs no geometry and runs no timers. It accepts facts and applies deterministic math.

### B.6 Reconciliation with the Phase 5C compatibility contract (#1191)

The Phase 5C requirements map onto this design without a new schema:

| Phase 5C requirement | Here |
|---|---|
| R-1 typed bonuses (ECG-008: team competence vs Skill Focus) | Steps 5–6; `bonus` kind with `type`; Skill Focus emitted as a `competence` entry |
| Conditional modifiers | `when` facts with provenance (B.5) |
| Skill-use-specific bonuses by identity | `scope.skillUse` canonical identity |
| R-4 rerolls, upgrades, die upgrades | `reroll`, `rerollUpgrade`, `dieUpgrade`; lineage (step 8) |
| ECG-010 Take 10/20 and exceptions | `permission` kind; step 3 |
| Movement-related modifiers | `penalty` with movement facts; distances/rates as `outcome` for movement owners |
| ECG-011 Aid Another | `aid` kind; aid check is a normal request with `skillUse: aid-another` |
| Declared vs verified context | B.5 |
| Resource effects and special outcomes | `cost`, `limit`, `outcome` |
| R-10 identity and lifecycle | Step 2; migration D.3 refreshes embedded copies by canonical identity |

---

## C. Source-to-consumer matrix

| Source (declaration today) | Where it is evaluated today | Applied by | Proposed consumer (step) | Migration |
|---|---|---|---|---|
| Feat `abilityMeta.skillCheckBonuses` (21 feats) | `SkillFeatResolver.getSkillCheckBonuses` | `skills.js` adds sum at roll time | Contributions (5) as `bonus` | carrier rewrite (D.3) |
| Feat `TEAM_FEAT_SKILL_BONUS` (13) and `teamworkRules` (13) | resolver (+ #1191 scaling); teamwork rules mostly unread | roll time | `bonus` with `scaling`; `aid`/`outcome` | rewrite; ECG-010–013 per Phase 5C |
| Feat `skillRerolls` (9), `skillRerollOutcomeUpgrades` (4) | resolver → chat buttons | separate chat card | Reroll lineage (8) | rewrite |
| Feat `skillUseSubstitutions` (4) | `resolveSkillUseSubstitution` | caller-dependent | Substitution (4) | rewrite |
| Feat `skillUseRules` (23) | partly `SkillFeatRuleResolver`, skill-use registry | varies | `permission`, `override`, `outcome`, `trained` | rewrite after family review (feat workstream) |
| Feat `aidAnotherRules` (4) | `collectAidAnotherRiders` (display) | none | `aid` | rewrite |
| Feat/talent skill-target `modifiers` (Skill Focus selected choice) | ModifierEngine `skill.<key>` | derived total | Contributions (5) | none (already typed) |
| Skill Focus checkbox `system.skills[key].focused` | DerivedCalculator | derived total | Contributions (5) as `competence` entry tied to the Skill Focus identity | none |
| Talent considered-trained by name (Force Intuition, Force Deception, Force Treatment, Force Persuasion) | DerivedCalculator hard-coded names | derived trained flag | `trained` declaration on the talents | talent data change (talent workstream) |
| Passive `TREAT_SKILL_AS_TRAINED` tokens | ResolutionContext / RuleRegistry | `SWSERoll.rollSkill` pre-gate only | Permission (3) | token → `trained` |
| Logic Upgrade skill swap (droid) | DerivedCalculator | derived trained | `trained` | rewrite |
| Species `flags.speciesPassiveBonuses`; special-ability `passiveSkillBonuses` (4) | DerivedCalculator (untyped sum) | derived total | `bonus` with type | rewrite; type per source rules |
| Species rerolls | `SpeciesRerollHandler` | caller only | Reroll lineage (8) | rewrite |
| Equipment `skillHooks` (136 items across equipment packs) | `equipment-skill-hook-resolver.js` | roll time | Contributions (5) via the equipment authority (not rebuilt) | none to the authority; adapter emits ledger entries |
| Armor check penalty | `armor-usage-resolver` → ModifierEngine | derived total | Contributions (5) | none |
| Condition track | DerivedCalculator | derived total | `penalty` entry | none |
| Passive state modifiers | DerivedCalculator | derived total | Contributions (5) | none |
| Occupation bonus (actor flag) | DerivedCalculator | derived total | `bonus` entry | none |
| Implants (Knowledge rerolls) | `ImplantEffectRules` | chat buttons | `reroll` | rewrite |
| Class features (Shaper Lore, Targeted Suspect/Score, Master Saboteur, Master of Movement) | dedicated helpers called from `skills.js` | roll time | `bonus` / `reroll` with `when` facts; resource costs via owners | rewrite to declarations; helpers retire |
| Rage skill context flags | `RageEngine.getSkillContextFlags` | context | fact provider (B.5) | none |
| Force Point die upgrade (Rebellion species feats) | `RebellionSpeciesSkillFeatRuntime` | RollCore option | `dieUpgrade` | rewrite |

| Consumer of skill results | Today | Proposed |
|---|---|---|
| Sheet and shell skill rolls | `rollSkill` | request → result |
| Extra skill uses | `rollSkillUseApplication` (callers enforce trainedOnly) | request with `skillUse`; gate enforces |
| Grapple escape, reactions, fire state, Atlas | `SWSERoll.rollSkill` → `rollSkill` | request → result |
| Force powers and regimens | own `RollCore.execute` with UtF total | request (`origin: force`); Force engine applies power outcomes |
| Lightsaber construction, item customization workbench | `RollEngine.safeRoll` / raw total | request (`origin: crafting`); workbench owns the transaction |
| Vehicle design and installation | `new Roll('1d20')` + raw `system.skills.mechanics.total` | request (`origin: vehicle`); vehicle services own the transaction |
| Sith / Force Adept / Jedi prestige talent actions | own rolls over derived total | request (`origin: talent`) |
| Holonet decryption | derived total read | request |
| Initiative (combat) | derived/raw initiative total | static value from the engine (no change in ownership of turn order) |
| Skill Challenges | reads the posted message total | reads `SkillCheckResult.finalTotal` (after rerolls) |
| GM-initiated checks | sheet path | request (`origin: gm`) |
| Prerequisite checks (athletics total) | raw total read | static value from the engine |

---

## D. Migration and deletion plan

### D.1 Preserve (reuse as authorities)

`ModifierTypes`, `ModifierEngine` (collection and stacking), `DerivedCalculator` (static value producer, refactored to emit ledger
entries), `RollCore`, `SWSEChat`, `EncounterUseTracker`, `armor-usage-resolver` / `armor-data-resolver`, `equipment-skill-hook-resolver`,
`engine/equipment/*`, `canonical-ability-identity.js`, `SkillAttemptRegistry`, the Skill Challenge engine/store/adapter, `skill-normalization.js`
(canonical key function).

### D.2 Replace or consolidate (after behavioral equivalence tests pass)

| Module | Disposition | Condition |
|---|---|---|
| `scripts/rolls/skills.js` `rollSkill` | Becomes a thin entry that builds a request and renders the result | Stage C equivalence suite green; ratchet authorization (OD-1) |
| `engine/skills/skill-feat-resolver.js` | Logic moves into contribution/reroll/substitution steps; resolver retires | carrier migration done; #1191 changes merged first (OD-2) |
| `engine/skills/skill-feat-rule-resolver.js`, `skill-resolution-layer.js` | Fold into permission/override steps | traced per function in Stage B |
| `engine/skills/skill-enforcement-engine.js` + `rules/*` | Keep the pipeline frame as step 3; delete the stub rules and the discarded-output armor/condition rules | single training authority in place |
| Hard-coded talent names in DerivedCalculator | Removed | talents carry `trained` declarations |
| Caller-side trainedOnly checks (`character-like-sheet.js`, `crew-skill-router.js`) | Removed | gate enforces (spec S2 and an application spec green) |
| Own-roll consumers (Force, regimens, lightsaber, workbench, vehicle design/installation, talent actions, decryption) | Call the engine | per-consumer acceptance test |
| Duplicate `ExtraSkillUseRegistry` (engine vs utils) | One registry | extra-use identity reconciliation (OD-5) |
| `team-feat-runtime-patches.js`, `rebellion-species-skill-feat-runtime-patches.js`, `skill-feat-runtime-patches.js` | Retire once declarations are evaluated by the engine | reachability re-check |

### D.3 Data migration (proposed; not executed)

- One world migration rewrites embedded skill carriers on actors' owned items to `SkillEffect` lists, keyed by canonical identity. Packs
  regenerate from canonical data.
- Embedded copies are refreshed by canonical identity (Phase 5C R-10). Legacy copies keep their current benefit until refreshed, and are
  never double-counted.
- The migration is idempotent and versioned, with dry-run reporting (counts per carrier, skipped and repaired records). It is gated by the
  owner.

### D.4 Delete (unreachable now; delete only in a prune stage with path and symbol greps)

`scripts/skills/skill-uses.js` (still cited by docs and guarded by tests: retire those references in the same change),
`scripts/rolls/skills-reference.js` (also listed in the ratchet manifest: needs ratchet reconciliation),
the four skill-feat normalization-hook modules, and `houserule-skill-training.js` / `houserule-healing-skill-integration.js` (confirm the
house-rule settings they read are served elsewhere first).

---

## E. Joint integration plan (Skills × Feats)

| Responsibility | Skill workstream | Feat workstream (Phase 5C) |
|---|---|---|
| Published feat effect | Consumes `SkillEffect` | Owns the canonical declaration and its source verification |
| Skill calculation, typed stacking | Owns | Declares `type`; never recalculates |
| Rerolls | Owns lineage and final result | Declares grants, upgrades, limits |
| Take 10/20 | Owns legality | Declares exceptions |
| Context facts | Accepts verified or declared facts | Names the facts a feat needs |
| Outcomes | Produces riders | Declares riders; domain owners apply them |
| Base skill rules | Verifies (Core skill chapter) | — |
| Feat-specific rules | — | Verifies |

**Branch and file ownership:**

1. Merge order: **#1191 merges into #1190 before Stage B edits** `skill-feat-resolver.js`, `team-feat-runtime-patches.js` or
   `canonical-ability-identity.js` (OD-2). Until then Stage B builds new modules only (request, ledger, permission, result) and touches no
   file #1191 changed.
2. The feat workstream does not add new capability to `SkillFeatResolver` (Phase 5C legacy freeze, section 5 of its contract). New
   skill-related feat declarations are written in the `SkillEffect` vocabulary once the owner approves v1. Until then they stay on today's
   carriers with the Phase 5C field read-sets.
3. Protected files: once #1191 merges, every Stage C/D edit to a ratchet-protected file needs general-workstream approval and a recorded
   baseline update (OD-1). Neither workstream re-baselines the ratchet on its own.
4. Shared acceptance tests (G) live in one place. Specs move from `tests/skill-engine-specs/` into the rolling suite when they pass.

---

## F. Phased roadmap

| Stage | Scope | Acceptance criteria | Depends on |
|---|---|---|---|
| **A** (this checkpoint) | Architecture, contract v1 proposal, matrix, plan, failure-first specs | Owner approval of B.3–B.5 and decisions OD-1–OD-6 | — |
| **B1** Contract modules | `SkillEffect` schema + validator, `SkillCheckRequest` builder, `SkillLedgerEntry`, `SkillCheckResult` (new files only, unused by runtime) | Unit tests; validator rejects unknown kinds/types; no runtime import | A approved |
| **B2** Static ledger | DerivedCalculator emits typed entries for skills; the total is computed by one stacking pass. **Equivalence:** identical totals for all fixture actors except the documented F1 corrections | Golden-total suite (fixture actors: trained/untrained, focus, species, armor, condition, droid, ranked mode); S1 passes | B1; OD-1 (DerivedCalculator protected after #1191) |
| **B3** Permission | Single training authority; application trainedOnly in the gate; Take 10/20 legality and exception declarations | S2 passes; application trainedOnly spec; Wary Sentries / Quick Skill cases | B1 |
| **C1** Roll path | `rollSkill` builds a request and renders the result; roll-time contributors become ledger entries; reroll lineage updates the original card and result | ECG-008 (team competence vs Skill Focus), Mind of Reason, Perfect Swimmer, Covert Operatives, Aid Another +4, legacy-copy dedupe, equipment modifiers, Force Point die upgrade; Skill Challenge reads the final result | B2, B3, OD-2 |
| **C2** Carrier migration | `SkillEffect` migration for feats, talents, species, special abilities, equipment hooks (dry run, then apply) | record counts before/after; idempotence; existing-actor fixtures | C1; owner go-ahead |
| **D1** Consumer cutover | Force, regimens, lightsaber, workbench, vehicle design/installation, talent actions, decryption, initiative/prerequisite static reads | per-consumer test; S3 passes | C1 |
| **D2** Prune | Delete D.4 and retired modules with full path/symbol greps; ratchet reconciliation | census shows no unreachable skill modules; validation suite | D1; OD-1 |
| **D3** Live Foundry v13 | Sheet, shell, extra uses, crew router, Force, crafting, vehicle, Skill Challenge, GM checks; existing world actors | live checklist signed off | D1/D2 |

Regression coverage carried through every stage: the rolling suite; `skill-uses-ability-authority`, `shield-recharge-skill-dispatch-authority`,
`class-phase-6f9-shaper-lore` and the skill-dialog base-authority tests; Phase 5C skill acceptance tests (its section 9).

---

## G. Failure-first acceptance tests (added in Stage A; non-mutating)

Specs live under `tests/skill-engine-specs/` (not run by the rolling suite). The rolling guard
`tests/skill-engine-stage-a-specs-are-failure-first.test.mjs` asserts each fails by assertion at its first unmet expectation.

| Spec | Requirement | Fails today because |
|---|---|---|
| `s1-typed-skill-bonus-stacking.spec.mjs` | SE-R1 one typed ledger (competence highest-only) | two competence feat bonuses (+2, +3) and an untyped +1 total +6, not +4 |
| `s2-considered-trained-gate.spec.mjs` | SE-R3 one training authority | a considered-trained character (derived trained, `isTrained` passed) is refused a trained-only skill |
| `s3-no-raw-skill-total-consumers.spec.mjs` | SE-R6 one authoritative result | five primary runtime reads of the non-schema `system.skills.<key>.total` (workbench ×2, prerequisite checker, vehicle design, vehicle installation) |

**Owner's ten integration cases → contract acceptance tests (written in Stage B/C against the contract, not as feat patches):**

| # | Case | Contract parts exercised | Existing evidence |
|---|---|---|---|
| 1 | Skill Focus + Galaxy at War team competence stacking | `bonus`/`type`, `scaling`, stacking | ECG-008 spec on #1191 (`tests/contract-gap-specs/ecg-008-...`) |
| 2 | Mind of Reason ability substitution | `abilitySubstitution`, step 4 | none (no carrier today) |
| 3 | Perfect Swimmer reroll upgrade, no extra reroll | `rerollUpgrade`, lineage | #1191 batch 1 tests |
| 4 | Wary Sentries / Quick Skill Take 10/20 | `permission`, step 3 | ECG-010 design |
| 5 | Covert Operatives Stealth movement | `penalty` + movement facts (HP-Q2) | HP-Q2 ruling |
| 6 | Aid Another incl. team +4 override | `aid`, request `skillUse: aid-another` | ECG-011 design; `aid-another-action-adapter.js` |
| 7 | Training and considered-trained | `trained`, step 3 | spec S2 |
| 8 | Legacy feat copies and identity dedupe | step 2 | `tests/feat-team-legacy-lifecycle.test.mjs` (#1191) |
| 9 | Equipment-derived modifiers | contributions via equipment authority | `equipment-skill-hook-resolver` tests |
| 10 | Feat resource expenditure and special outcomes | `cost`, `limit`, `outcome` | Force Point die upgrade path |

---

## H. Owner decisions and risks

### H.1 Decisions required before Stage B

| ID | Decision | Why it blocks |
|---|---|---|
| OD-1 | Authorize the path for Skill Engine edits to Phase 5C ratchet-protected files (`skills.js`, `roll-config.js`, `enhanced-rolls.js`, `derived-calculator.js`, `ModifierEngine`, `ModifierTypes`, `roll-engine.js`) and who records the baseline update | B2, C1, D2 edit these files |
| OD-2 | Merge order: #1191 into #1190 before Stage B touches the skill files #1191 changed (recommended), or the skill branch rebases onto #1191 | avoids conflicting edits to `skill-feat-resolver.js` and identity code |
| OD-3 | Approve `SkillEffect` v1 (B.3) and the request/result objects (B.4) as the shared vocabulary for both workstreams | the feat workstream writes new skill declarations against it |
| OD-4 | Derived skill shape: may `system.derived.skills[key]` gain a typed `ledger` alongside `total` (derived data, not persisted source data)? | B2 |
| OD-5 | Which extra-skill-use set is canonical (data 140 vs pack 138), and the identity key scheme | registry consolidation, `skillUse` scope |
| OD-6 | Approve the one-time carrier migration (D.3) in principle, including embedded actor items | C2 |

### H.2 Rules questions registered (not decided here)

`AUD-RQ-SKL-001` Take 10 with Use the Force (the dialog asserts a restriction without a source citation); `AUD-RQ-SKL-002` vehicle Reflex
and a pilot value (`vehicle-calculations.js` reads a field vehicles do not have); `AUD-RQ-SKL-003` Knowledge as one skill or seven fields
(25 vs 19 identities). Details in `docs/audits/swse-rules-decisions-pending.md`.

### H.3 Risks

- **Total drift.** Correcting F1 changes some displayed totals. Every change must be listed per fixture in B2 and explained by a stacking
  rule. No silent changes.
- **Existing actors.** Embedded legacy carriers are not refreshed by pack rebuilds. C2 must run before legacy readers are removed.
- **Ratchet and merge order.** The skill path overlaps the Phase 5C protected set and #1191's resolver changes (OD-1, OD-2).
- **Live-only paths.** Chat reroll updates, sheet and shell entry points and vehicle crew routing need Foundry v13 verification (D3). Offline
  tests do not prove them.
- **Lost prior audit.** The Skill Ecosystem audit master is unavailable. If it is supplied later, its contract and roadmap should be diffed
  against B.3–F, and any divergence resolved by the owner.
