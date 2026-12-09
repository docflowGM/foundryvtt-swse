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
| 5 | Delete legacy skill paths | done (5a, TCA-01, 5b below). `scripts/skills/skill-uses.js` retired in stage 6 once every application was accounted for |
| 6 | Repository-owned data | done (stage 6 below); SKL-CUT-RD-004 ruled 2026-12-09 (errata governs; Jump and Mechanics are Jedi class skills) and 19 published applications recorded as gaps |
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

### Step 5a (move dormant skill patch behavior into the Skill Engine) — superseded: the blocker below was resolved by owner Option A (TCA-01, step 5b)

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

### Talent Certification Amendment 01 (owner decision 2026-12-08, Option A) — done

`packs/talents.db` records for Expert Rider, Acute Senses (Perception only; SKL-CUT-RD-003 ruled in part), Jury-Rigger and Hyperspace Savant
now carry the live `skillRerolls` / `skillUseSubstitutions` shapes. The Phase 3B-12 evidence is preserved: the certified pack is archived
(`data/audits/talent-certification/talents.phase12-certified.db.gz`, sha-pinned) and the certified pack view binds historical verifiers to
it. `data/audits/talent-certification/amendments.json` records each record's previous and current representation and its source, and
`tools/verify-talent-certification-amendments.mjs` proves the live pack equals the archive plus exactly the declared amendments. No
historical hash was regenerated and no reverse conversion exists. Full record: `docs/audits/talent-certification-amendment-01.md`.

### Step 5b (Force Point die upgrades; retire the remaining dormant skill modules) — done

- **Force Point die upgrades, audited against source (Rebellion Era Campaign Guide pp.34-35, certified `canonicalRulesShape`):** Nature
  Specialist (Knowledge (Life Sciences)), Sharp Senses (Perception), Master Tracker (Survival) and Imperceptible Liar (Deception) increase
  the Force Point die by **two steps** (d6 to d10, d8 to d12). The canonical records carried `FORCE_POINT_DIE_STEP value 1` or a
  `resourceRules.forcePoints` die-size shape, neither of which any code read, so the benefit never applied. Each now carries one
  `SKILL_FORCE_POINT_DIE_UPGRADE` rule (`dieUpgradeSteps: 2`) read by `SkillFeatResolver.getForcePointDieUpgrade` and applied by RollCore /
  `ForcePointsService.upgradeDieSize`. Source of truth: `data/canonical/feats.json`, regenerated into `packs/feats.db`.
- **Accounting before deletion.** Every feat the four skill normalization hook modules would stamp (10 + 30 + 5 + 26 = 71 stampings over the
  pack) was compared with the shipped record (one-off evidence script; method: register each module's `createItem` listener, capture the
  ActorEngine write, diff against the pack). None of the four modules, `skill-feat-runtime-patches.js` or `SkillFeatRuleResolver` was
  registered, here or at the merge base, so none of their stamps or globals (`game.swse.skills.SkillFeatRuleResolver`, `.skillFeatRuntime`,
  the `ExtraSkillUseRegistry` alias) ever reached a running world. Of the 58 rule types they stamp, six have a reader outside the
  retired set:
  - `SKILL_FORCE_POINT_DIE_UPGRADE`: now carried by the pack (above).
  - `AREA_ATTACK_COVER_DAMAGE_NEGATION` (Advantageous Cover): read by `damage-packet-builder.js`; no record carries it. Out of scope for the
    skill workstream: a combat data item, recorded below.
  - `ATTACK_OPTION`, `SKILL_BONUS`, `MOVEMENT_SKILL_RIDER`, `EXTRA_SKILL_USE_PENALTY_OVERRIDE`: generic names also used by live combat and
    team-feat code; the stamped entries were only on Staggering Attack, Sensor Link, Increased Agility and Fast Swimmer / Sure Climber, whose
    pack records already carry their live shapes (or, for Staggering Attack, are owned by the combat attack-option workstream).
  Every other feat is covered by a live pack carrier (`skillRerolls`, `skillUseSubstitutions`, `skillRerollOutcomeUpgrades`,
  `skillCheckBonuses`, `skillUseRules`, `actionRules`, `reactionRules`, `riderRules`, `rules`); those rule shapes are what the live V2
  readers consume, and the stamped duplicates had no reader.
- **Deleted:** `skill-feat-normalization-hooks.js`, `skill-feat-expanded-normalization-hooks.js`,
  `skill-feat-expanded-addendum-normalization-hooks.js`, `rebellion-species-skill-feat-normalization-hooks.js`,
  `skill-feat-runtime-patches.js`, `scripts/engine/skills/skill-feat-rule-resolver.js` and its private
  `scripts/engine/skills/extra-skill-use-registry.js` (the live registry is `scripts/utils/extra-skill-use-registry.js`).
- **`scripts/rolls/skills-reference.js` deleted** (owner condition: keep only as a reference, never a runtime authority). It was not a
  reference: it held a second skill calculator writing `system.skills.<key>.total`, a fake `SWSEActor` class and its own `1d20 + modifier`
  roller, with rules errors (untrained Use the Force total 0; cover and concealment as +2 skill bonuses). Nothing imported it.
- **Hold kept:** `scripts/skills/skill-uses.js` (R-HOLD-LEGACY-SKILL-USES) until stage 6 accounts for each application.
- **Combat data item (not this workstream):** Advantageous Cover has no `AREA_ATTACK_COVER_DAMAGE_NEGATION` record data, so the
  damage-packet reader never fires for it. This predates the cutover.
- **Tests:** `skill-engine-cutover-stage5-parity` now 8 checks (adds the four Force Point feats from the real pack records, and the
  retired modules with no importer).

### Stage 6 (canonical skill data convergence: 25 skills, 140 Skill Uses) — done

Evidence: `docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md` (Table 4-2 matrix in 1A and its P0 findings; the audit's proposed V2
schema, checkpoints 11-13, is not approved and was not implemented). The per-record result is the generated
**skill data ledger**, `docs/audits/skill-engine-skill-data-ledger.md` (JSON: `data/audits/skill-engine/skill-data-ledger.json`, generator
`tools/skill-engine/skill-data-ledger.mjs`). For each of the 25 skills it records ability, untrained use, armor check penalty, and class access
against Table 4-2. For each of the 140 Skill Use source entries (138 pack records and 2 source-only) it records:
- identity and source;
- owning skill and training;
- other requirements;
- timing;
- DC or table/opposed wording;
- modifiers and stacking;
- reroll eligibility;
- Take 10/20;
- resources;
- owning domain;
- runtime reachability;
- audit cross-reference.

- **DCs and timing (`tools/skill-engine/reconcile-extra-skill-uses.mjs`).** The one-shot populator reduced every DC to the first number in
  the source text. For example, Pick Pocket "opposed: target Perception +5" became DC 5, and Conceal Item became DC 1. That number decided
  the chat card's verdict. The pack now carries 64 fixed DCs and 74 `dcText` entries (table, opposed or variable checks that are never sent
  as a DC), and the source action time on every record. The tool edits records in place, matched by `application`, and is deterministic.
  The registry's virtual uses follow the same rule (Expert Knowledge "15-25" and Anticipate Enemy Strategy are no longer sent as DC 15 / 10).
  The Skill tab shows `dcText` in the existing DC slot; no layout change.
- **Ownership and training corrections (verified, applied through `data/extraskilluses.json` and the reconciler):**
  - Avoid Feint → Initiative (P0-149);
  - both diversion-to-hide uses → Deception (P0-149);
  - Start Battle While Piloting → Pilot, trained-only (P0-154);
  - Increase Vehicle Speed → trained-only (P0-145/154);
  - Knowledge (expert) → trained-only (P0-014/152);
  - Anticipate Enemy Strategy → trained-only (P0-015/030);
  - Reduce Falling Damage → Acrobatics (P0-026);
  - Cross Difficult Terrain → Acrobatics (P0-027);
  - Create Defensive Position → Survival, trained-only (P0-029);
  - Identify Item Function → Gather Information (P0-037).

  Fighting Defensively is combat-owned and left as a reference record, as the audit directs (P0-028/139). One source key's casing was
  normalized (`Survival` to `survival`).
- **Skill definitions (`CANONICAL_SKILL_DEFS`).**
  - The seven Knowledge disciplines are untrained (Common Knowledge DC 10; Expert Knowledge stays trained-only).
  - Mechanics is trained-only, with the errata's untrained Aid Another exception (`untrainedAidAnother`, honored by `training-rule.js` only
    for an Aid Another check).
  - Ride carries the armor check penalty.
- **Armor check penalty.** The single authority `ACP_AFFECTED_SKILLS` (`armor-usage-resolver.js`) now lists Ride (Table 4-2). The
  progression display list in `skills-mechanics-resolver.js` had drifted (missing Endurance, Initiative, Ride); it now reads the authority.
- **Mechanics Aid Another.** The Aid Another (Skill) combat action only renders a guided card. The registry therefore adds one Mechanics
  virtual use, Aid Another (Mechanics), with the existing rule values: DC 10, standard action, `aidAnother: true`. The ally's +2 and the
  no-Take-10 rule are table-applied and labelled as such.
- **Class access.** The `packs/skills.db` Ride flag now includes Scout, agreeing with Table 4-2 and `packs/classes.db`, and correcting what
  `SkillNormalizer.isClassSkillFor` reported. Jedi Jump and Mechanics disagree between the two packs (first printing vs October 2008
  errata). Which text governs was a rules decision, **SKL-CUT-RD-004**; the owner ruled on 2026-12-09 that the errata governs, and `packs/classes.db` now grants both.
- **Hyperspace Savant (`pilotOfVehicle`).** No character data can verify that the roller is piloting. Under the Hybrid Tabletop Adjudication
  Policy, the Skill Use seam (`SkillUseFilter.rollSkillUseApplication`) asks the player to declare the context with Foundry's own
  `DialogV2.confirm`, only when a substitution is waiting on it (`SkillFeatResolver.getUndeclaredSubstitutionContexts`). A confirmed
  substitution is marked `contextSource: 'player-declared'`, and the GM may overrule. The ratchet-protected roll modifiers dialog is
  unchanged. The vehicle crew router rolls through `rollSkillCheck` directly and its pilot station offers no Use Computer action, so the
  crew path offers no substitution. That stays an interface need for the UI refactor. The pack has no Use Sensors record (gap, P0-056).
- **Unreachable records.** Three pack records sit under the generic `knowledge` skill (Knowledge (common), Knowledge (expert/trained),
  Anticipate Enemy Strategy). No sheet bucket reads it. The per-discipline virtual uses are the live authority, so nothing is lost.
- **`scripts/skills/skill-uses.js` retired.** Nothing imported it. The ledger maps all 68 of its application methods:
  - 49 to pack records;
  - 4 to virtual uses;
  - 13 to recorded gaps;
  - 2 to applications with no verified source (Starship Stealth, Locate Individual).

  None of its literal DCs was used. Its Quick Sabotage and Master Saboteur integration already lives on the live path (`SkillUseFilter`
  and the RollCore check; `class-phase-6f12-saboteur-skill-dispatch`).
- **Recorded, not corrected (needs authored values or is equivalent):**
  - Swim/Tread Water conflates two checks (P0-150);
  - Catch Self When Falling states +20 only (P0-153);
  - Climb Accelerated is "+5 DC" against the printed −5 check penalty, the same outcome (P0-153);
  - Jump Long is a distance formula (P0-147).
- **Gaps (19, not authored):**
  - High Jump and Jump Down;
  - the seven Ride tasks;
  - Know Direction;
  - Fly Casual, Find a Good Score, Booby Trap, Hot Shot and Quick Search;
  - Improvised Communication and Extended Survival;
  - Extreme Conditions (a modifier);
  - Use Sensors / Use Communications.

  Each is listed with its source in the ledger.
- **Tests:** `skill-engine-cutover-stage6-skill-uses` has 11 checks:
  - reconciliation;
  - field rules;
  - no false DCs reach the check;
  - registry parity;
  - template display;
  - Knowledge;
  - Mechanics and Aid Another;
  - ACP;
  - ownership corrections;
  - Hyperspace Savant declared context;
  - ledger currency and Table 4-2 against the runtime definitions.

### Stage 6b (Skill Use parity and Take 10/20 enforcement, owner direction 2026-12-09) — done

The owner directed that the 19 Skill Use gaps be reviewed one by one, that legitimate ones be closed through the existing Skill Use path,
and that published Take 10/20 prohibitions be enforced in the canonical permission authority, not shown only as warnings.

- **Take 10/20 enforcement (`scripts/engine/skills/rules/take-x-rule.js`, the `takeXRule` link of `SkillEnforcementEngine`).** Two sources,
  both mechanical refusals:
  - whole-skill prohibitions in `SKILL_TAKE_X_PROHIBITIONS`, which holds only Acrobatics (Core p.63: no Take 10 or Take 20);
  - per-application prohibitions carried on the Skill Use record (`take10: false` / `take20: false`, read by `skillUseProhibits`).
    "Climb at full speed (accelerated)" refuses Take 20 and "Increase vehicle speed (trained, swift)" refuses Take 10, as printed.

  Refusal codes: `Take10ProhibitedForSkill`, `Take20ProhibitedForSkill`, `Take10ProhibitedForSkillUse`, `Take20ProhibitedForSkillUse`. The
  reconciler copies a source `false` onto the pack record. A Take mode with no published prohibition is unchanged.
- **Seven gaps closed as pack records** (source `data/extraskilluses.json`; the reconciler now creates a pack record for a source entry
  with a `packId` and no record, with the same field shape):
  - High Jump (Jump, Core p.68);
  - Fast Mount or Dismount (Ride, DC 20, Core p.72);
  - Find a Good Score (Gather Information, trained, Scum and Villainy p.19);
  - Hot Shot (Mechanics, trained, Scum and Villainy p.20);
  - Improvised Communication (Persuasion, Force Unleashed Campaign Guide p.31);
  - Use Communications: Hail and Use Communications: Secure (Use Computer, Starships of the Galaxy p.19).

  Each carries its printed DC, or a `dcText` when the DC is variable or opposed, and its action time. None adds a new registry or action;
  all roll through `SkillUseFilter.rollSkillUseApplication` and `rollSkillCheck`.
- **Fourteen gaps stay recorded, each with a reason and exactly one category in the ledger.** Stage 6 listed 19 gap rows, one of them
  "Use Sensors / Use Communications". The seven records closed five rows outright, plus the Communications half of that row, so
  19 - 5 = 14 identities remain:
  - **Executable Skill Use, blocked on source evidence (10).** A value the record needs is not in the verified evidence:
    - Jump Down (action time);
    - the six other Ride tasks (per-task DCs and actions);
    - Know Direction (DC and time);
    - Booby Trap (DC formula);
    - Extended Survival (setup time).
  - **Executable Skill Use, blocked on an engine input (1).** Quick Search is fully verified, but the canonical check has no Skill Use
    check-modifier input for its −10 (protected roll path).
  - **Skill modifier, not a roll (2).** Fly Casual (Pilot substituted for a Deception check) and Extreme Conditions (+5 Climb DC per
    declared condition).
  - **Owned by another domain's workflow (1).** Use Sensors belongs to the vehicle crew/operator workflow.

  None is an existing combat action. Until authored, each is resolved at the table with the printed rule, and none claims automation.
  `skill-engine-skill-use-gap-closure` check 5 pins this reconciliation.
- **Tests:** `skill-engine-take-x-published-prohibitions` (3 checks: the Acrobatics refusal at the gate, record-level refusals limited to
  their own mode and record, and pack prohibitions matching the source) and `skill-engine-skill-use-gap-closure` (3 checks: the seven
  records exist with their citations and no false fixed DCs, the registry normalizes them like every other record, and trained-only use is
  decided by the canonical gate). The ledger currency check in `skill-engine-cutover-stage6-skill-uses` covers the remaining gap list.


### Combat + Skills feat batch 5a (missing-implementation feats, 2026-12-09)

The batch covered 22 of the 24 pending feats that the inventory marked as missing an implementation. Slippery Maneuver (it depends on
Dodge, which is unreviewed) and Metamorph (its runtime values need verifying) move to the next batch. Per-feat findings are in
`data/audits/phase-5c-ratchet/feat-convergence-review.json`.

- **Defect fixed (duplicate handler retired).** Bone Crusher moved a grappled target −2 steps on a Throw or Crush instead of −1:
  - the damage-packet path (`grapple-expanded-runtime-patches.js`) applied one shift;
  - `FeatActionListeners` applied a second on `swse.grappleManeuver`.

  The listener and its now-unused helpers were removed. `tests/feat-bone-crusher-single-application.test.mjs` was failure-first: it failed
  with two shifts before the change.
- **Implemented.** Unstoppable Force's +5 insight to Fortitude and Will now joins `conditionalDefenseBonuses`. The Force executor already
  uses it to compare a Force power against the target's defense. Before this, `ForcePointFeatRules.getUseTheForceDefenseBonus` computed the
  bonus and nothing read it (`tests/feat-unstoppable-force-defense.test.mjs`). It is not registry-certified: Layer B has no contract for
  conditional Force defense bonuses, and the validator is protected.
- **Complete:** Friends in Low Places (COMPLETE_MANUAL; no license or Black Market workflow exists).
- **Engine gaps:**
  - ECG-025, new: Wary Defender, Resolute Stance, Moving Target and Unwavering Resolve;
  - ECG-020: Bone Crusher, Rancor Crush and Pincer, which execute but carry unread pack declarations.
- **Automatable, not implemented:** Assured Attack, Brink of Death, Burst of Speed, Deceptive Drop and Poison Resistance.
- **Source evidence missing (AUD-RQ-FEA-013):** Binary Mind, Darkness Dweller, Lasting Influence, Quick Comeback, Logic Upgrade:
  Self-Defense, Tumble Defense and Wilderness First Aid.
- **Manual, but the Special is not source-verified:** Cybernetic Surgery. It stays PARTIAL until the Special is verified.

### Combat + Skills feat batch 5b (Dodge family, Metamorph, Skill Engine interaction review, 2026-12-09)

- **Defect fixed (Skill Engine interaction).** Four talents announced a −5 Use the Force penalty that never applied: Consular's Vitality,
  Visionary Attack, Visionary Defense and Grenade Defense.
  - They wrote the raw ActiveEffect change `system.skills.useTheForce.bonus`, and no skill reader consumes it. This is pre-existing on
    `main`, where neither the former roll path nor `DerivedCalculator` read the key.
  - Now one EffectIntent builder (`useTheForcePenaltyEffect`) writes a typed penalty, which ModifierEngine collects into the skill ledger.
    Visionary Attack and Visionary Defense are cumulative (−10).
  - `tests/talent-use-the-force-penalty-applies.test.mjs` is failure-first: check 1 reproduces the unread raw change.
- **ECG-026, new:** the remaining writers of unread skill keys are Skilled Advisor (AUD-RQ-SKL-002), Shapeshift and Energy Surge (species
  bonus typing, ECG-003), and Metamorph (AUD-RQ-FEA-014). None is changed until ruled or typed. No reader of the raw keys is added, because
  that would be a parallel bucket.
- **ECG-025 part C, new:** Dodge, Mobility and Slippery Maneuver's two-opponent clause.
  - The predicates exist in `passive-state.js`, but the protected attack-time Reflex never evaluates conditional passive Reflex modifiers.
  - Both pack modifiers are typed `untyped` instead of dodge.
  - The fix needs a Phase 5C amendment.
- **Manual (Slippery Maneuver, Withdraw at full Speed):** no Withdraw movement automation exists. The AoO reaction already asks the table to
  confirm Withdraw exceptions.
- **Ruling needed:** Metamorph (AUD-RQ-FEA-014): does the size change itself apply, or only the listed values? The runtime does both.
- **Generated evidence:** `data/audits/weapon-v2-3gate-field-consumers.json` regenerated. Its evidence-test list now names the batch 5a
  test, which failed `weapon-3gate-ledger` at afe07e670 (stale generated evidence, not a behavior change).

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
| `phase-5c-canonical-production-negative` (classification) | Expected (new evidence files) | TCA-01 added two files under `data/audits/talent-certification/` that the authority classification did not list | Classification regenerated: both `HISTORICAL_AUDIT_EVIDENCE` |
| `talent-feats-ability-authority` (retired module) | Expected (module retired) | Pinned `skill-feat-runtime-patches.js`'s ability helper and imported the module | That file's entry removed (the module was never registered and its helper had no other caller); its absence is asserted in `skill-engine-cutover-stage5-parity` |
| `feat-normalization-hooks-originating-client` (module floor) | Expected (modules retired) | Floor of 44 feat listener modules | Floor 41: four never-registered skill hook modules retired; every remaining module still checked identically |
| `skill-engine-s3-no-raw-skill-total-consumers` (exclusion list) | Expected (module retired) | Excluded the unreachable `skills-reference.js` | Exclusion removed with the file (stricter) |
| `feat-mechanical-matrix-current`, `h1-module-review-current`, `feat-v2-contract-probes`, `skill-engine-r0-caller-census`, public API inventory | Expected (generated evidence) | Step 5b deleted eight modules and corrected four feat records | Regenerated; the public API baseline shrinks (no surface added) |
| `feat-mechanical-matrix-current` (pack-rule count) | Expected (data correction) | Pinned 139 pack feats shipping `abilityMeta.rules` | 140: Imperceptible Liar now carries its read `SKILL_FORCE_POINT_DIE_UPGRADE` rule (its die size sat in an unread `resourceRules` shape) |
| `feat-hook-registration-evidence`, `feat-normalization-diff-report`, `feat-semantic-reconciliation` (F-FEA-003 baseline 93) | Expected (modules retired) | Seven baseline feats (Fast Swimmer, Increased Agility, Keen Scent, Master Tracker, Nature Specialist, Sharp Senses, Sure Climber) differed only from the deleted skill hook modules | The baseline 93 is kept as written. `tests/helpers/feat-normalization-population.mjs` gains `RETIRED_HOOK_RESOLUTIONS` (SKL-CUT-5B) naming the exact seven identities; the check asserts none remains and 93 = population - expansions + retired. Reports regenerated |
| `feat-ecg002-attack-modifier-audit` | Expected (generated evidence) | Hook-module inventory changed | Regenerated |
| `h1-implementation-queue-complete` (package map and sizes) | Expected (modules retired) | `R-RETAIN-SKILLS-REFERENCE` no longer classifies a live file; P06 / P13 / P14 sizes moved with the deletions | Rule removed from the P14 map (its file is now `R-RETIRED-EXECUTED`, P13); sizes recomputed from the ledger (P06 35, P13 54, P14 73; total 475 unchanged) |
| `armor-shield-acp-authority`, `energy-shield-defense-and-activation-authority` (log labels) | Expected (data correction, labels only) | Log text said "the 7 canonical skills"; assertions read `ACP_AFFECTED_SKILLS.length` | Labels say 8 (Ride added per Table 4-2); assertions unchanged |
| `class-phase-6f8-master-saboteur-reroll` (test 5), `class-phase-6f10-quick-sabotage`, `class-phase-6f11-saboteur-convergence` (source pins) | Expected (module retired) | Read the unimported `MechanicsUses.disableDevice` / `handleExplosives` source in `skill-uses.js` | Same contracts asserted on the live dispatcher (`SkillUseFilter.rollSkillUseApplication`) and the RollCore check; behaviour stays covered by `class-phase-6f12-saboteur-skill-dispatch` |
| `skill-uses-ability-authority` (retired module) | Expected (module retired) | Guarded six ability reads inside `skill-uses.js` | Now guards the retirement (file absent, not imported) |
| `skill-engine-s3-no-raw-skill-total-consumers` (exclusion list) | Expected (module retired) | Excluded the unreachable `skill-uses.js` | Exclusion removed with the file (stricter) |
| `skill-engine-r0-caller-census` (stale review decisions, line shifts) | Expected (generated evidence) | Three REVIEWED decisions named `skill-uses.js` sites; sheet line numbers moved | Decisions removed (the tool requires it), census regenerated |
| `h1-module-review-current`, `h1-implementation-queue-complete` (package map and sizes) | Expected (module retired) | `R-HOLD-LEGACY-SKILL-USES` no longer classifies a live file; P02 7→6, P13 54→55 | Entry proposed RETIRE with the ledger as its comparison; rule removed from P02; sizes recomputed from the ledger |
| `talent-feat-pass3a-skill-convergence`, `talent-feat-pass3b-exact-mechanic-convergence` (standalone run) | Not a defect | Fail when run directly because TCA-01 changed `packs/talents.db` | Run against the certified pack view by `tools/run-rolling-tests.mjs` (`CERTIFIED_PACK_VIEW_TESTS`); pass in CI |
| `progression-data-jedi-class-skills` (Jedi list) | Incorrect legacy expectation (owner ruling SKL-CUT-RD-004, 2026-12-09) | Asserted the first-printing Jedi list and "Jedi must not grant Jump, Mechanics"; the owner ruled that the October 2008 errata governs | Jedi `class_skills` in `packs/classes.db` and the core class-skill authority gain Jump and Mechanics; the test now asserts both are granted, and still asserts Stealth, Climb, Persuasion and Swim are not |
| `skill-engine-cutover-stage6-skill-uses` (class access) | Pin of a deferred question, now ruled | Pinned Jump and Mechanics as the only class-access disagreements pending SKL-CUT-RD-004 | Pin now requires no disagreements |
| `phase-5c-ratchet-protected-contracts` and CI step 14 (resolution) | Owner-authorized recertification (2026-12-09) | 18 protected files differ from baseline `325c5ee8f` (15 from this cutover, 3 from `main`); the governance test asserted `exceptions == []`, and its synthetic exception checks replaced the exception list | Certification amendment P5C-RATCHET-AMEND-01: 18 exact-content manifest exceptions with approval and reason; baseline hashes, registrations, patches and 34 goldens unchanged and still verified; the test now validates every exception (approved, justified, exact, not stale, documented) and checks that further edits to excepted files are detected; the synthetic checks append to the real list. Record: `docs/audits/phase-5c-immutable-combat-contract-ratchet.md` |
| `skill-engine-cutover-stage6-skill-uses` (record counts) | Expected (Stage 6b gap closure) | Pinned 138 pack records, 140 source entries and 64 fixed DCs | Seven gap applications became pack records; the pins are now 145, 147 and 65 (Fast Mount or Dismount has the fixed DC 20), each with a message naming the change |
| `skill-engine-take-x-published-prohibitions`, `skill-engine-skill-use-gap-closure` (new) | New coverage | Take 10/20 prohibitions were descriptive only; the gap applications had no records | Added; both pass |
| `combat-skill-feat-inventory` (scope check 2b, new) | New coverage (owner scope direction 2026-12-09) | Every feat with a combat or skill keyword was mandatory | Each deferred feat must be outside both domains or carry a recorded scope review (INCIDENTAL or OTHER_SYSTEM) |
| `skill-engine-b1-contract`, `skill-engine-b1b-interaction`, `skill-engine-b1c-acceptance-criteria` (staged contracts retired) | Expected (owner architecture ruling 2026-12-09) | Unit tests for the never-wired `skill-check-contract.js` and `skill-interaction-contract.js` | Modules deleted. Their assertions map to live-authority tests (stage-a doc K.2a). The SkillEffect schema, ledger and representative-declaration checks are kept. The acceptance coverage map now points criteria 7-8 at the cutover final/immediate-result tests |
| CI step "architecture ratchet" (resolution) | Owner-approved limits (AD-017, 2026-12-09) | `testOnlyRuntimeModules` 181 > 179; `rolls -> skills` 6 > 4; `actor-core -> skills` 5 > 4; aggregate 622 > 621 | Test-only count restored by deleting the two staged modules; the K.2 exception is not applied. Per-pair limits raised only for the three verified authority edges; `skills -> progression` 6→5 and `rolls -> feats` 4→3 lowered to measured; aggregate 622 |
| `skill-engine-skill-use-gap-closure` (check 5, new) | New coverage (owner check 2026-12-09) | Gap count reported inconsistently (12 vs 14) | Pins 19 rows → 7 records → 14 categorized identities |
| `feat-bone-crusher-single-application` (new, failure-first) | Defect: duplicate handler | Bone Crusher shifted the target −2 on one Throw or Crush | `FeatActionListeners._registerBoneCrusher` retired; the damage-packet path is the single authority |
| `weapon-3gate-ledger` (rolling suite at afe07e670) | Expected (generated evidence) | The ledger lists the tests that cite consumer modules; the new `feat-unstoppable-force-defense` test was missing | Regenerated (`tools/audit-weapon-v2-3gate-field-consumers.mjs`); no behavior change |
| `talent-use-the-force-penalty-applies` (new, failure-first) | Defect: unread skill key (pre-existing on main) | Four talents announced a −5 Use the Force penalty that never applied | One EffectIntent builder; ECG-026 records the remaining writers |
| `skill-engine-ecg008-competence-stacking` (new, failure-first; replaces the ECG-008 spec and guard) | Defect: Skill Engine acceptance requirement unmet (ECG-008) | The derived Skill Focus contribution was untyped, so Skill Focus +5 and a team feat +3 summed to +8 | Skill Focus typed competence (Core p.88); highest competence only. Protected change: amendment P5C-RATCHET-AMEND-02 |
| `phase-5c-ratchet-protected-contracts` (approved amendments) | Expected (owner-authorized amendment) | P5C-RATCHET-AMEND-02 added to the approved list; every detection assertion unchanged | Recorded in the ratchet document |

## 4. Completion criteria (owner list)

One calculation authority; one permission authority; one execution path; all intended consumers on it; typed declarations for feats,
talents, species and equipment; Skill Challenges and rerolls on final outcomes; legacy calculators, handlers and adapters removed;
repository data compatible; full regression and GitHub CI green; Foundry v13 runtime verification; and the ten Skill tab / Skill Uses
requirements of section 2 (same Skill tab, same useful Skill Uses, working actions).
