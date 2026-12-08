# Skill Engine V2 — hard cutover record and failure ledger

Branch: `claude/skill-engine-hard-cutover` (isolated integration branch; not merged until the completion criteria below pass).

## 1. Owner authorization (2026-12-08)

Owner directive "SWSE V2 Skill Engine — HARD CUTOVER AUTHORIZED", recorded verbatim in substance:

- The legacy Skill Engine is no longer an operational requirement during the replacement. There are no active players, campaigns or worlds
  requiring backward compatibility; no historical-world migration is required.
- Authorized changes include derived skill calculations, skill roll execution, training and permission gates, modifier collection and
  stacking, skill feat/talent interaction, sheet and application consumers, and obsolete skill handlers. This is an explicit owner-approved
  architectural replacement of protected files.
- Boundary retained: the shared `ModifierEngine`, `RollCore` and `DerivedCalculator` are V2 authorities that other systems rely on. They are
  improved where needed, never dismantled. Combat, Force power and other domain mechanics keep their own authorities.
- No compatibility adapters, parallel calculations, dual execution or permanent shims. Exactly one authoritative skill-resolution path.
- Intermediate commits on this branch may fail. Tests are never weakened or silently changed to hide a failure; every failure is recorded
  below as expected transitional breakage, confirmed implementation defect, incorrect legacy expectation, or unrelated regression.
- Governance: the architecture workstream records the authorization and reconciles the architecture ratchet and the Phase 5C
  protected-contract manifest. This branch does not rebaseline either itself.
- Rules authority is unchanged (CLAUDE.md): ambiguous mechanics are deferred to the register, not decided here.

Dependencies integrated: Skill Engine B1/B1b/B1c contracts and the R0 census (this branch's base, `28e247fbb`), and the Phase 5C feat
workstream (`feature/phase-5c-mechanical-convergence`, PR #1191, merged at `281008bda`; the append-only register kept both sides).

## 2. Implementation sequence and status

| Step | Scope | Status |
|---|---|---|
| 1a | Shared stacking authority: Core p.241 / AUD-RQ-SKL-004 in `ModifierTypes` / `ModifierUtils` (K.8) | done |
| 1b | Skill total as one typed contribution list (DerivedCalculator static entries + roll-time entries, one resolution) | done |
| 2 | One permission authority (training, considered-trained, skill use, Take 10/20) | done (Force Sensitivity gate for Use the Force stays in the skill-use filter: a domain rule, not training) |
| 3 | One skill-check entry point over RollCore (final result, rerolls, Force Points, dispatch) | done (synchronous callers move with step 4) |
| 4 | Convert R0 consumers | in progress (4a done: talents, grapple, Block/Deflect, Atlas, weapon mount; 4b: vehicles, poison, customization, prerequisites) |
| 5 | Delete legacy skill paths | partial (5a below): rebellion patch deleted, Recall transferred; the talent grants and their dormant modules await the owner decision on amending the certified talent pack |
| 6 | Repository-owned data | pending |
| E | Skill tab and Skill Uses functional-parity verification (below; part of the cutover acceptance) | after steps 1-6 |

### Owner clarification (2026-12-08): preserve the existing Skill tab UX

The existing Skill tab already gives players the experience wanted: it answers "what can my character do with this skill?". The refactor
exists because the mechanics underneath were inconsistent, incomplete or incorrect, not because the tab needs a redesign. This
supersedes the earlier Phase E framing (E3 "UX refinement").

| Component | Direction |
|---|---|
| Existing Skill tab layout | Preserve |
| Skill Uses organization and discoverability | Preserve |
| Player-facing descriptions and explanations | Preserve; correct inaccurate rules text |
| Skill totals and modifier calculations | Replace with the V2 authority |
| Training and prerequisites | Replace with the unified permission rules |
| Skill roll execution | Replace with the canonical V2 pipeline |
| Feat, talent, species and equipment effects | Connect to the canonical contracts |
| Skill Use actions and results | Reconnect to V2 execution and outcome handling |
| Legacy calculators and duplicate handlers | Delete after their functionality is transferred |

**Cutover acceptance requirements (Skill tab and Skill Uses):**

1. Every displayed skill total comes from the V2 derived-stat / modifier authority (the tab never recalculates).
2. Existing Skill Uses invoke the V2 Skill Engine, not legacy execution paths.
3. Existing Skill Uses functionality is preserved: contextual actions, descriptions, availability indicators, interactive controls.
4. Prerequisites, training requirements, action costs, DCs, bonuses, penalties and other restrictions follow canonical SWSE rules
   (ambiguities go to the register, per CLAUDE.md).
5. Feats, talents, species traits and equipment modify skills and their available uses correctly.
6. Rerolls, Force Points, Take 10/20, Skill Challenges and final results run through the authoritative V2 path.
7. The Skill Uses registries are reconciled without losing unique, valid functionality.
8. Obsolete mechanical implementation is removed; useful presentation components are kept.
9. Each existing Skill Use is tested: the action still works and produces the correct mechanical result.
10. The UX changes only where an interaction is demonstrably broken, misleading, inaccessible or needlessly difficult.

**Acceptance standard:** a player familiar with the old Skill tab recognizes the interface and keeps the same legitimate capabilities. The
numbers are correct; bonuses and penalties apply correctly; prerequisites and restrictions are enforced; Skill Uses execute; roll results
are authoritative and consistent; feat, talent, species and equipment interactions work; duplicate calculations and disconnected handlers
are gone. *Same Skill tab, same useful Skill Uses, one mechanical authority, correct numbers, working actions.*

### Owner clarification (2026-12-08): downstream consumers from PR #1190 (Command System, Dice Console)

PR #1190 is frozen at `25e27787f`; this branch already contains that commit. This branch is the authority for replacing the old skill
calculation and execution paths; the Command System and Dice Console are downstream consumers. No unrelated Command System refactoring:
any change they need for the atomic cutover is made, tested and committed here.

| Consumer | Entry today | Status |
|---|---|---|
| `/swse roll skill` (`player.roll.skill`) | the registered `skill` roller | `rollSkillWithConfig` -> dialog -> `rollSkill` (one ledger, one gate) |
| Dice Console skill launcher (`launchMechanicalRoll` kind `skill`) | the same `skill` roller (`getCommandRollers`) | same path |
| `/swse skills` (`player.skills`) | reads `system.derived.skills[key].total` | the authoritative V2 total; no own calculation |
| `/swse aid` | catalogued; no handler | not a skill-check path today (reported unavailable by the dispatcher) |
| Skill tab rolls and Skill Uses | `rollSkillCheck` / `SkillUseFilter.rollSkillUseApplication` -> `rollSkill` | same path |

Locked by `tests/skill-engine-cutover-downstream-consumers.test.mjs`: exactly one `skill` roller registration, bound to
`rollSkillWithConfig`; `rollSkillWithConfig` calls `rollSkill` once; `rollSkill` takes its bonus from the skill ledger; command and console
modules never read a raw skill total, roll dice themselves or reach a retired calculator; the retired helpers are absent from `scripts/`.

**Added cutover acceptance requirements:** the Dice Console skill launchers and the skill chat commands use the V2 Skill Engine; the
Skill tab and Skill Uses keep functional parity; roll results and chat presentation carry accurate totals and contribution breakdowns
(the chat card's skill ledger); no retired skill calculator is reachable through command, console or sheet workflows.

**Phase E (after steps 1-6)** is the verification pass of the above: a per-Skill-Use parity test (each existing use, permitted and
prohibited), a sheet-total versus roll-dialog versus chat-result agreement check, and Foundry v13 live verification with representative
characters (Knowledge disciplines, Skill Focus, species, feat, talent, equipment and condition effects, rerolls, Skill Challenges),
including the `/swse roll skill` command, the Dice Console skill launcher and `/swse skills`. The pre-roll dialog shows the static total;
roll-time contributions appear on the chat card's ledger: Phase E checks that the dialog, the card and the sheet agree.

### Step 1a (shared stacking authority)

- `STACKING_RULES`: `armor` and `equipment` best only (were silently summed: no entry); `restriction` lowest only (cap selection); `penalty`
  stacks (was most-severe per source); `circumstance` uses the new `stackUnlessSameCircumstance` (was best per source).
- `ModifierUtils.resolveStacking`: duplicate application of one contribution is removed first (`contributionKey` = sourceId + ruleId +
  target + application + instance; entries without `ruleId` never merge; a conflicting duplicate keeps the first and warns). Named-bonus
  selection is by signed value, never `Math.abs`. A circumstance modifier without a `circumstance` id is its own circumstance (it is never
  grouped by `sourceId`, which the ruling rejects); new SkillEffect declarations must name the circumstance.
- `createModifier` carries the optional identity fields (`ruleId`, `application`, `instance`, `circumstance`).
- The skill ledger reuses `ModifierUtils.contributionKey` (one identity function) and forwards application and instance.
- Player-facing stacking help (`effect-intent-engine.js`) and the combat suppression reason (`combat-roll-math.js`) now state the ruling.
- Specs S4 and S8 are met and moved into the rolling suite.

### Step 1b (skill total as one typed contribution list)

- `ModifierEngine.getStaticModifiersByTarget`: static, context-allowed, condition-met modifiers per target BEFORE stacking (`aggregateAll`
  now uses it; same totals for every other target).
- `DerivedCalculator` builds each skill as ledger entries (ability with its component, misc, species/special-ability bonuses with their
  declared types, training or ranks, half level, Skill Focus, occupation, the unstacked ModifierEngine modifiers, passive state, the
  condition penalty) and resolves them once with `resolveSkillLedger`. `derived.skills[key].contributions` carries the applied and
  suppressed receipts. Skill Focus is one contribution by identity (checkbox and Skill Focus modifier; extra copies are duplicates).
- `ledgerEntryFromModifier`: records that break the ledger contract (unknown type, negative named bonus) are counted exactly as declared
  (untyped, signed) with a visible `note` until data conversion (step 6). A circumstance without identity is its own circumstance.
- `rollSkill`: one `resolveSkillCheckLedger` call stacks the derived receipts with the roll-time contributions (situational feat bonuses,
  equipment hooks, Shaper Lore, Targeted Suspect, the custom modifier). The chat card lists the ledger; its Base is the static share after
  stacking, so Base plus the listed lines still equals the rolled bonus.
- The equipment hook resolver no longer selects the best equipment bonus itself (a second stacking rule): it returns candidates.
- `SkillFeatResolver.getSkillCheckBonuses().total` is the same authority's view of its candidates; the check never adds it separately.
- Spec S1 met: moved into the rolling suite, extended with a static-versus-roll-time competence case.

### Step 2 (one permission authority)

- `SkillEnforcementEngine` (the pipeline frame is kept) runs: `trainingRule` (considered-trained from the derived row; untrained use from
  the derived `canUseUntrained`, which includes the droid list; trained-only Skill Use applications), `retryRule`, the new `takeXRule`,
  and `environmentRule` (notes only). The stub rules (substitution, feat/species) and the rules whose outputs were computed and
  discarded (armor, condition: both are ledger contributions) are deleted. `getModifiers` (no caller) is removed.
- `takeXRule` (AUD-RQ-SKL-001, Core p.60 / p.77): Take 10 is refused while threatened, distracted or rushed (declared facts,
  `options.facts`) and for untrained use; Use the Force can never Take 20. Exceptions from structured declarations only: Wary Sentries
  `TAKE_10_ALLOWED` (Perception, threatened or rushed) and Quick Skill `TAKE_10_WHEN_RUSHED`.
- `rollSkill` asks the gate with the real check mode, the Skill Use and the declared facts; the chat card's `trained` is the gate's answer.
- Callers: the Skill tab's trained-only badge asks the gate (same layout); the sheet's own pre-roll training check is removed (the gate
  enforces and warns); the vehicle crew router asks the gate (keeps its structured `trainingBlocked` result).
- Roll dialog: Use the Force skill checks may Take 10 (the unsourced blanket block is removed; Force power activation rolls are
  unchanged); Take 20 is disabled for Use the Force, matching the gate.
- Specs S2, S5 and S6 met and moved into the rolling suite. Remaining failure-first specs: S3 (raw total consumers, step 4) and S7
  (vehicle workstream).

### Step 3 (one entry point) — done

- `rollSkill` (`rollSkillCheck`) is the one skill-check entry: the sheet, the Skill Uses filter and `SWSERoll.rollSkill` all reach it.
- `SWSERoll.rollSkill` no longer runs its own training check (a third training answer reading the raw flag and `TREAT_SKILL_AS_TRAINED`
  tokens); it only collects dialog input. No repository record declares `TREAT_SKILL_AS_TRAINED`. Whether such a token, if a record ever
  declares it, also grants the +5 trained bonus is a rules question and is not decided here.
- **One final result per check** (`scripts/engine/skills/skill-check-result.js`, finding F3 closed):
  - a reroll posts an authoritative reroll message (`authoritative`, `finalTotal`, `sourceMessageId`, `checkFormula`, `dc`) and marks the
    message it rerolled `superseded` / `supersededBy` with a banner. This is the convention attack rerolls already use
    (`resolveAttackRerollButton`); no new mechanism was introduced;
  - `authoritativeSkillCheckMessage` follows the chain and `finalSkillCheckTotal` reads the result. A second reroll (another grant)
    compares against the CURRENT result. Before, each reroll compared against the total printed on its own button;
  - one use of a given grant per check (`rerollsUsed` travels with the result). A re-rendered card shows its buttons again, so this
    prevents a duplicate grant;
  - feat rerolls (`SkillFeatResolver.resolveChatRerollButton`) and the species reroll dialog (`SpeciesRerollHandler.offerReroll`, called by
    `rollSkill` with the posted message) both go through it. The dialog path now spends a once-per-encounter species grant when it is
    used; before, it never marked the grant used;
  - a Take 10 / Take 20 result offers no reroll (there is no die).
- **Removed (unreachable):** the species chat reroll button (`addRerollButton`, `resolveChatRerollButton`, `_sendRerollMessage`, its
  bridge binding and CSS). Nothing produced the button. Its handler rolled `1d20 + system.skills.<key>.total`, a retired calculator read
  that ignored roll-time contributions.
- **Implant (Memory Implant) Knowledge reroll:** the old button carried no actor, skill or formula and could never execute. It is now a
  reminder line on the card (`rerollNotes`), not a button. Its outcome and frequency are not in any repository source
  (SKL-CUT-RD-002).
  - *Resolved by owner ruling (2026-12-08):* the KOTOR Campaign Guide lets the implant reroll any Knowledge check and keep the better
    result, with no stated limit. `ImplantEffectRules.buildKnowledgeRerollOptions` now returns a keep-better reroll option
    (`oncePer: null`), and `rollSkill` adds it to the card's reroll buttons through `SkillFeatResolver.toRerollChatOptions`. The button
    resolves through `applySkillCheckReroll`. The `rerollNotes` reminder line and its template block are removed.
- **Skill Challenge review on the final result:**
  - the review-card wiring after a skill roll had been deleted by an unrelated commit (433e8d630). The repository's own audit
    (`audit-skill-challenge-complete.mjs`, `skill-roll:wired`) reported it. It is restored;
  - the card is posted once, after the species reroll dialog, from the authoritative message;
  - a feat reroll posts a fresh review card from its reroll message;
  - a GM action on a review card whose roll was rerolled afterwards is refused with a pointer to the newer card;
  - the adapter's message total reads `finalSkillCheckTotal`.
- **Force Points:**
  - the Force Point is spent once, on the original check (RollCore). A reroll never spends again;
  - the reroll re-evaluates the original formula, which already contains the rolled Force Point bonus as a number. That is the
    behavior both reroll paths already had. Whether the bonus should carry is SKL-CUT-RD-001 (deferred, not decided).
  - *Resolved by owner interpretation (2026-12-08):* the bonus carries to the reroll, the point is spent once, and no second bonus is
    rolled. The current behavior matches the ruling, and `skill-engine-cutover-final-result.test.mjs` check 7b pins it.
- **Moved to step 4 (consumer conversion):** callers that consume `rollSkill`'s return value synchronously, for example Block/Deflect
  reaction resolution, use the result at return time. A chat-button reroll made later supersedes the message but cannot reach a
  resolution that already finished. Talent-owned rerolls (`jedi-prestige-talent-actions.js rerollSkillKeepBetter`: Difficult to Sense,
  Scholarly Knowledge) roll two fresh `1d20 + total` dice outside the entry point. Both belong to the R0 consumer list.

### Step 4a (talent, combat-wrapper and shell consumers) — done

- `rollSkill` gains two caller options:
  - `keepBetterSource`: one check with two d20s (`2d20kh1`), the primitive Score, Master of Movement and Master Saboteur already use;
  - `sourceName`: names the caller on the roll card.
- `rollSkillWithConfig` now keeps the caller's options (DC, Skill Use, source) through the dialog. Before, it forwarded only the dialog's
  form fields.
- **Talents** (`force-adept`, `sith`, `jedi-prestige`): Persuasion and Use the Force talent checks, Dark Healing Field, Charm Beast,
  Entreat Beast, Wild Sense (the beast's own Perception), Difficult to Sense and Scholarly Knowledge call `rollSkill`.
  - The raw skill-total readers in those files are deleted.
  - A blocked check (permission gate) returns null, so a contracted Force Point is refunded and nothing is applied.
  - Charm Beast and Entreat Beast were missed by the census: the detector does not see the local `rollAndPost` wrapper.
- **Closed Mind:** the card rolled the defender's own Use the Force twice as a "sample" of the attacker's roll. That number had nothing
  to do with the attacker, so the card now states the rule (the attacker rolls twice and keeps the lower) for manual resolution.
- **`SWSERoll.rollSkill` retired (confirmed defect, pre-existing since `325c5ee8f`):**
  - it expected `{ roll }` from `rollSkill`, which returns the Roll itself, so it returned null to every caller after posting the card.
    Grapple escape by Acrobatics never resolved; the weapon mount check always read as cancelled;
  - grapple escape (seam `SWSEGrappling._rollSkillCheck`), the Block/Deflect fallbacks, Atlas research and the weapon-mount check now
    call `rollSkill` / `rollSkillWithConfig`;
  - a blocked Block/Deflect check is reported as not rolled, not as attempted;
  - Atlas research no longer falls back to an unmodified `1d20` when the roll throws, and its stale census review decision was removed.
- **Left with the Force domain (owner direction: preserve Force domain ownership):** Dark Side Adept/Master and Embrace the Dark Side
  reroll a Force-power activation check. Converting them means the Force executor's activation check takes a reroll through the
  final-result authority; that is coordinated with the Force executor, not done here.
- **Census:** live call sites outside the skill engine went from 31 to 15: vehicles 7, poison 2, customization 2, prerequisites 1,
  Force-power activation rerolls 3.
- **Tests:** `skill-engine-cutover-stage4a-consumers` (5 checks).

### Step 4 — immediate-result consumers (owner direction 2026-12-08): done

Owner direction: "Ensure Block, Deflect and other reactions receive the correct result before their domain-owned effects are
adjudicated. Later chat rerolls must not silently invalidate already-resolved actions."

- **Declaring a consumer:** a caller that resolves with `rollSkill`'s return value passes `resultConsumer: '<label>'`. For such a
  check:
  - no chat reroll buttons are posted;
  - the species reroll dialog (as before) and then each feat, talent or implant reroll grant are offered before `rollSkill` returns,
    one confirmation per grant (`SkillFeatResolver.offerRerollsBeforeResolution`). Each offer shows the current result, the consumer
    and the outcome rule. Accepted grants go through `applyRerollOption` → `applySkillCheckReroll`;
  - `rollSkill` returns the final result (the reroll Roll when it stands, the earlier Roll when keep-better kept it);
  - the authoritative message is then marked `resultConsumedBy` (`markSkillCheckResultConsumed`).
- **No silent invalidation:** `applySkillCheckReroll` refuses a reroll of a consumed result with a warning naming the consumer. No
  dice are rolled and nothing is superseded. A re-rendered card or a macro cannot produce a second, disconnected result.
- **Consumers declared:**
  - reactions: Intimidating Defense, Feign Harmlessness, Primitive Block, and the registry's Block/Deflect fallbacks;
  - Lightsaber Block, Deflect and both Lightsaber Throw pull-backs;
  - the seven consular talent checks; Force Haze; Dampen Presence; Sense Deception;
  - the keep-better Jedi talents; the Force Adept and Sith/Beastwarden talent helpers;
  - Sith Lord Temptation, grapple escape, weapon mount, Atlas research, modification install, Tech Specialist modification, and
    noticing a space mine;
  - shield-restoring skill uses (`_dispatchRestoreShieldRating`).
- **Not consumers:** Skill tab rolls and combat-action rolls that only post the card keep their chat reroll buttons (Skill tab UX
  unchanged). Guardian Spirit Crucial Advice records usage only. Vehicle pilot, astrogation and sensor checks return the result to
  their own callers; they are reviewed with stage 4b.
- **Found for stage 4b (pre-existing defect):** `crew-skill-router.js rollVehicleCrewSkill` reads `result?.roll`, but `rollSkill`
  returns the Roll itself. Every crew action's charge is therefore rolled back, and the success notice never shows.
- **Tests:** `skill-engine-cutover-immediate-result` (4 checks).

### Step 4b (poison, vehicle, customization and prerequisite consumers) — done

- **Poison:** Treat Poison and Modify Poison made `1d20 + <skill total>` rolls of their own. They now make the canonical check
  (`PoisonEngine._rollSkillCheck` → `rollSkill`), passing the DC and a `resultConsumer`. A blocked or cancelled check treats or
  modifies nothing. Poison records name skills loosely, so `_canonicalSkillKey` maps those names to Skill Engine keys. The
  `_getSkillTotal` reader is deleted.
- **Vehicle design and installation checks (pre-existing defect):** both read `system.skills.mechanics.total`. No actor preparation
  writes that field (spec S3), so every non-GM check stopped with `MECHANICS_BONUS_UNKNOWN`. Both now make the canonical Mechanics
  check through a `roller` seam whose default is `rollSkill`:
  - an installation retry bonus is a modifier on that check, so it shows on the card;
  - a check that did not complete reports `SKILL_CHECK_NOT_COMPLETED`.
- **Crew skill router (pre-existing defect):** `rollVehicleCrewSkill` reads `result?.roll` from `rollSkillCheck`, which returns the Roll
  itself. Every charged crew action was therefore rolled back and the success notice never showed. The router now reads the Roll and
  returns `{ roll, ... }`.
- **Lightsaber workbench:** the build preview and summary read `system.derived.skills.useTheForce.total`.
- **Prerequisite checker:** `_actorSkillTotal` had no caller and is deleted.
- **Space mine:** an operator's sensor notice check passes `resultConsumer`. The mine's own Stealth (`1d20 + 5`, rolled once at
  deployment) is the mine's printed statistic, not an actor skill check.
- **Left with their owners:**
  - `computeVehicleReflexDefense` has no caller and is the vehicle workstream's (spec S7, owner ruling AUD-RQ-SKL-002);
  - the abstract-crew pilot check (`RollCore.executeFormula`, crew quality) is a vehicle statistic, not an actor skill;
  - the three Force-power activation rerolls (Dark Side Adept/Master, Embrace the Dark Side) stay with the Force executor.
- **Spec S3** (no primary reads of `system.skills.<key>.total`) is met and moved into the rolling suite.
- **Tests:** `skill-engine-cutover-stage4b-consumers` (3 checks); `skill-engine-s3-no-raw-skill-total-consumers`.

### Step 5a (move dormant skill patch behavior into the Skill Engine) — partial; talent grants blocked on an owner decision

Owner direction (2026-12-08): "Do not reactivate the legacy patch registration system. Transfer all unique canonical reroll,
substitution and usage-limit functionality into the new Skill Engine. Delete the old patches only after functional parity is
established." Under that direction nothing is registered. A dormant module is deleted only after everything unique in it has moved.

- **Moved and deleted:**
  - `rebellion-species-skill-feat-runtime-patches.js` is deleted. It was imported live only for the Force Point die upgrade, which is
    now `SkillFeatResolver.getForcePointDieUpgrade` (moved unchanged) and called directly by `rollSkill`. Its species skill bonus and
    reroll-outcome patches were never registered and are covered by the live `skillCheckBonuses` / `skillRerollOutcomeUpgrades` shapes.
  - The area-attack cover damage negation helper is moved unchanged into its only consumer, `damage-packet-builder.js`
    (`resolveAreaAttackCoverDamageDisposition`).
  - Recall (The Force Unleashed Campaign Guide p.35): reroll a trained Knowledge check once per day and keep the better result. It is a
    `skillRerolls` grant in the canonical feat record (`data/canonical/feats.json`, generated into `packs/feats.db`). The resolver gained
    a `requiresTrained` gate, using the one training authority `isConsideredTrained`.
  - **Usage limits:** the engine enforces only the encounter limit (EncounterUseTracker). Any other printed frequency (Recall: once per
    day) is labelled on the button ("once per day: track at the table") and is never claimed as enforced. The dormant daily limit keyed
    on the real-world date and is not transferred (owner direction 2026-12-07).
- **Blocked: owner decision required (governance, not a rules question).**
  - What is blocked: the four talent grants (Expert Rider, Acute Senses for Perception, Jury-Rigger, Hyperspace Savant). Their only
    machine-readable rules are dormant `skillRules` entries in `packs/talents.db`.
  - Why the old reader is no basis: it was never registered, and it was defective. It ignored `mustKeepReroll`, so the reroll result
    would have been "keep better" instead of "must accept". It also parsed Jury-Rigger's string `context` character by character, so
    that grant could never match.
  - The correct fix is to convert those records to the live `skillRerolls` / `skillUseSubstitutions` shapes. That was implemented and
    tested, then withdrawn. `packs/talents.db` is pinned by the talent certification ladder (Phase 3B ... Phase 12 final, through
    `tools/lib/certified-talent-pack-view*.mjs`): any content edit fails about 26 certification tests whose baselines pin the pack's
    historical bytes.
  - **Owner question:** how may certified talent records be amended?
    - (a) Re-baseline the certification ladder onto the amended pack.
    - (b) Extend the certified view with an exact inverse of the conversion, as owner ruling D-4 did for the flag-scope rename.
    - (c) Another route.
  - Until a decision, the dormant modules that carry these rules stay, so nothing is deleted before parity:
    `skill-feat-runtime-patches.js`, `SkillFeatRuleResolver`, its `scripts/engine/skills/extra-skill-use-registry.js`, and the four skill
    normalization hook modules. The hook modules also hold the only Force Point die-upgrade values for Nature Specialist, Sharp Senses,
    Master Tracker and Imperceptible Liar, which are stage 6 data needing rules verification.
  - Hyperspace Savant will need a declared `pilotOfVehicle` context. That is an interface need for the UI refactor: no skill-use dialog
    offers the declaration yet.
- **Deferred rules question:** Acute Senses' Use Computer (perceive enemy ships) extension is `DEFERRED_RULES_REVIEW` SKL-CUT-RD-003.
- **Not touched (recorded holds):** `scripts/skills/skill-uses.js` (HOLD_FOR_RULES_REVIEW, R-HOLD-LEGACY-SKILL-USES) and
  `scripts/rolls/skills-reference.js` (proposed RETAIN_AS_DEVELOPMENT_EVIDENCE).
- No feat record carries `AREA_ATTACK_COVER_DAMAGE_NEGATION` data (Advantageous Cover). That is a combat workstream data item.
- **Tests:** `skill-engine-cutover-stage5-parity` (4 checks: Recall from the real pack record, the Force Point die upgrade, the cover
  helper, and the deleted rebellion module).

## 3. Failure ledger

| Test / check | Classification | Detail | Resolution |
|---|---|---|---|
| `phase-5c-ratchet-protected-contracts` | Expected transitional breakage | Protected files changed under the owner authorization (`ModifierTypes.js`, `ModifierUtils.js`, `combat-roll-math.js`, `effect-intent-engine.js`) | Architecture workstream reconciles the manifest (do not rebaseline here) |
| Phase 5C immutable combat contract ratchet (CI step 14) | Expected transitional breakage | Protected files modified under the owner authorization, e.g. `scripts/rolls/roll-config.js`, `scripts/rolls/skills.js` (10 violations at `34b7aa81b`) | Architecture workstream reconciles the manifest |
| Architecture ratchet (CI step 07) | Expected transitional breakage | Same as before the cutover (four contract modules, 183 > 179) plus whatever this branch adds | Architecture workstream exception / reconciliation |
| `attack-bonus-math-integrity` (same-source circumstance) | Incorrect legacy expectation | Locked "two circumstance bonuses from one source: best only", contrary to AUD-RQ-SKL-004 | Expectation corrected: one circumstance twice counts once (+3); two circumstances from one source stack (+5) |
| `damage-modifier-ssot` (penalty labels) | Incorrect legacy expectation (labels only) | Assertion text named `stackUnlessSameSource`; the asserted totals are unchanged | Labels corrected; values unchanged |
| `skill-engine-b1-contract` (bonus types) | Incorrect legacy expectation | `restriction` became a `STACKING_RULES` key; the test's own title says caps are not bonuses | `restriction` added to the refused list |
| `skill-engine-b1b-interaction` (fixture parity) | Unrelated regression (dependency merge) | #1191 moved Wary Sentries into a `TEAM_FEAT_SKILL_BONUS` rule (`wary-sentries-team-skill-bonus`) | Fixture rule id and parity check follow the record |
| `skill-engine-b2-ledger-integration` (applications) | Confirmed implementation defect | The ledger did not forward `application` / `instance`, so the shared dedupe merged distinct applications | Fixed in the ledger |
| `skill-engine-r0-caller-census` | Expected transitional breakage | Line numbers moved with the #1191 merge | Census regenerated |
| `skill-engine-stage-a-specs-are-failure-first` | Expected (by design) | S1, S4 and S8 now pass | Moved into the rolling suite |
| `derived-skill-focus-single-calculation` (case 1) | Incorrect legacy expectation | Suppressed an unrelated untyped +5 active effect on a focused skill only because its value was 5 | Expectation corrected to identity (17); a new case proves the checkbox and a real Skill Focus modifier count once (12) |
| `class-phase-6f9-shaper-lore`, `class-realignment-iv-wave-b-target-observation` (source pins) | Incorrect legacy expectation (implementation pin) | Pinned the old `baseBonus: canonicalTotal + ... + shaperLore` / `canonicalTotal + observedSuspect` expressions | Pins retargeted: each bonus is exactly one ledger contribution, and `baseBonus` is the ledger total; the "applied once" property is unchanged |
| `skill-engine-b1-contract` (no runtime importer) | Expected (stage gate retired) | The B1 rule "contract modules are imported only by each other" ends with the cutover | Replaced by an exact list of the declared live consumers |
| `feat-mechanical-matrix-current`, `h1-module-review-current`, `feat-v2-contract-probes` (crosswalk) | Expected (generated evidence) | Consumers moved (e.g. the skill modifier consumer is now `DerivedCalculator.computeAll`) | Regenerated |
| `roll-expression-transform-authority` check 26 (species reroll source pin) | Incorrect legacy expectation (implementation pin) | Pinned `RollEngine.safeRoll(` inside the species handler | The species handler rerolls through `applySkillCheckReroll`, which calls `RollEngine.safeRoll(` (both asserted) |
| `chat-roll-cards-via-swse-chat` (reroll posters) | Incorrect legacy expectation (implementation pin) | Required the feat and species reroll modules to post their own cards | The one poster is `skill-check-result.js` (asserted to use `SWSEChat.postHTML`); the two reroll modules are asserted to reroll through it |
| `audit-skill-challenge-complete` `skill-roll:wired` (dev audit, not CI) | Confirmed implementation defect (pre-existing) | The review-card wiring was deleted by an unrelated commit (433e8d630) | Restored through `postSkillChallengeReviewForResult`; the dev audits follow the new route |
| `skill-engine-r0-caller-census`, `h1-module-review-current` | Expected (generated evidence) | Reroll execution moved from `skill-feat-resolver.js` to `skill-check-result.js` (a VERIFIED_CALLER) | Regenerated |
| `weapon-phase-5d-i-c-b-grapple-control`, `weapon-phase-5d-i-c-c-reaction-defense` (wrapper stub) | Incorrect legacy expectation (implementation pin) | Stubbed `SWSERoll.rollSkill` with `{ total }`; the real wrapper returned null, so the stub hid the defect | The stub moves to the `SWSEGrappling._rollSkillCheck` seam, which returns the check's Roll; DC 15 expectations unchanged |
| `skill-roll-dialog-base-authority` Test 4 (wrapper dialog call) | Incorrect legacy expectation (implementation pin) | Pinned the retired wrapper's dialog call | Retargeted to `rollSkillWithConfig` (still forwards `skillKey`; now also keeps caller options) |
| `skill-engine-r0-caller-census` (stale review decision) | Expected (generated evidence) | The Atlas fallback the decision described was removed | Decision removed (the tool requires it), census regenerated |
| `weapon-phase-5d-i-d-a1-equipment-skill-hooks` (loser report) | Expected transitional breakage | The resolver's private best-equipment selection was removed (stacking happens once, in the ledger) | The loser is asserted on the check's ledger receipts; totals unchanged |
| `skill-engine-cutover-final-result` check 8 (roller pins) | Incorrect expectation (this branch's own implementation pin) | Pinned the step 3 `speciesReroll` variable and `rerollNotes` reminder | Retargeted: rerolls are adopted into `finalRoll`; the review card uses `authoritativeSkillCheckMessage`; the Memory Implant is a reroll button (owner ruling SKL-CUT-RD-002) |
| `skill-engine-cutover-stage4a-consumers` (call-shape pins) | Incorrect expectation (this branch's own implementation pin) | Pinned the 4a call shapes of the Jedi keep-better talent, grapple `_rollSkillCheck` and the Block/Deflect fallbacks | Retargeted to the same calls, now carrying `resultConsumer` |
| `vehicle-universal-phase4e-p12-construction-service`, `vehicle-universal-phase4e-p9-installation-jobs` (roller seam) | Incorrect legacy expectation (fixture) | The fixtures set `system.skills.mechanics.total`, a field no actor preparation writes, and the seam returned only a d20 | Fixtures use `system.derived.skills.mechanics.total`. The seam is the canonical check and returns its total (d20 + derived total + modifier). Totals and outcomes are unchanged (25, 27 ...) |
| `skill-engine-cutover-immediate-result` check 4 (consumer counts) | Expected (new consumers) | Poison, vehicle design and installation, and the mine's sensor notice now declare `resultConsumer` | Counts updated |
| `skill-engine-stage-a-specs-are-failure-first` (S3) | Expected (by design) | S3 now passes | S3 moved into the rolling suite |
| `feat-mechanical-matrix-current`, `h1-module-review-current`, `feat-v2-contract-probes`, `skill-engine-r0-caller-census` | Expected (generated evidence) | Step 5a deleted the rebellion skill patch and gave Recall a live carrier | Regenerated |

## 4. Completion criteria (owner list)

One calculation authority; one permission authority; one execution path; all intended consumers on it; typed declarations for feats,
talents, species and equipment; Skill Challenges and rerolls on final outcomes; legacy calculators, handlers and adapters removed;
repository data compatible; full regression and GitHub CI green; Foundry v13 runtime verification; and the ten Skill tab / Skill Uses
requirements of section 2 (same Skill tab, same useful Skill Uses, working actions).
