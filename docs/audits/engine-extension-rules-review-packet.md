# Engine Extension Workstream: Rules-Review Packet and Feat-Pack Defect Inventory (DRAFT)

> **Carried from PR #1202 (superseded) on 2026-12-15; text below is unchanged apart from this banner.** Status updates since the packet was written: AUD-RQ-EEW-001 (Informer prerequisites) is resolved by owner adjudication F05-RQ-001 in `swse-rules-decisions-pending.md`; defect D1 (Starship Tactics) was corrected by `26ba201c0` (TCA-04); AUD-RQ-EEW-002 to 006 remain `DEFERRED_RULES_REVIEW`. Section B row statuses were not re-audited in this carry-over.


- **Status:** DRAFT for owner review. Evidence only. **No rulings are made or recommended here.** Nothing is implemented from these items.
- **Authorization:** owner message of 2026-12-11 (section 5). Companion to `engine-contract-extension-proposal.md`.
- **Register:** each item below is also appended to `swse-rules-decisions-pending.md` as `AUD-RQ-EEW-001..006`, status `DEFERRED_RULES_REVIEW`. The prefix
  `EEW` (engine extension workstream) was chosen so these IDs cannot collide with the IDs the #1201 swarm is still allocating (`AUD-RQ-FEA-019`,
  `AUD-RQ-TAL-001/002` are already in use there).
- **Source method:** quotations are from the project TXT sourcebooks (`/mnt/project-files/*_djvu.txt`), which are OCR. They are verbatim except for OCR line breaks
  and obvious OCR noise. **Printed page numbers come from the repository's certified records** (`data/canonical/feats.json`, `talents.json`, the feat
  content authority audit); the TXT files carry no reliable page markers, so a page marked "not confirmed" must be checked against the PDF.
- **Certification status of every item:** SOURCE_VERIFIED (text only, OCR) / DEFERRED_RULES_REVIEW. Nothing is MECHANIC_SPECIFIED.

## A. Rules questions

### AUD-RQ-EEW-001 Informer: which prerequisites does the feat have?
- **Feature / identity:** Informer, feat, canonical id `f313d17068d1cdea`.
- **Source:** The Force Unleashed Campaign Guide, entry printed p.33 (per the repository audit); the feat summary table (Table 2-1: Feats) is on an earlier
  page, **page not confirmed in the TXT**.
- **Exact certified text, feat table row:** "Informer Trained in the Perception skill, Skill Focus (Perception)".
- **Exact certified text, feat entry:** "INFORMER ... Prerequisite: Trained in the Perception skill. Benefit: You can use your Perception modifier instead of
  your Gather Information modifier when making Gather Information checks. You are considered trained in the Gather Information skill for the purpose of using
  this feat. If you are entitled to a Gather Information check reroll, you can reroll your Perception check instead (subject to the same circumstances and
  limitations). Additionally, when you have favorable conditions for your Gather Information check (such as from operating on your home planet), you reduce by
  half the time it takes to make a Gather Information check."
- **Repository state:** the shipped pack record and the certified summary say "Trained in Perception". The feat content authority audit already classifies the
  record `SOURCE_INTERNAL_CONFLICT`.
- **Confirmed:** both printed places require training in Perception. They disagree on whether Skill Focus (Perception) is also required.
- **Unresolved:** which of the two printed prerequisite statements governs.
- **Options (both are source-supported):** (a) the entry governs: Trained in Perception only. (b) the table governs: Trained in Perception and Skill Focus (Perception).
- **Recommended ruling:** none.
- **Implementation implications:** an eligibility change only, in the canonical prerequisite record and index. It affects who can select Informer in
  progression. (A second feat in the same table, Rapport, has the same kind of table/entry conflict and is already recorded as `SOURCE_INTERNAL_CONFLICT`.)
  Informer's mechanical benefit is separately blocked on the Skill Engine carrier (EXT-1) and a reroll-substitution reader.
- **Genuine ambiguity or only a discrepancy?** A discrepancy inside one book; no interpretive ambiguity in either statement.

### AUD-RQ-EEW-002 Starship Tactics: scope of the "[gunner] maneuvers only" restriction
- **Feature / identity:** Starship Tactics, feat, `376d805d1b73f7e6` (Starships of the Galaxy p.20); Gunnery Specialist, feat, `70962165bed8e5ed`
  (Clone Wars Campaign Guide p.31).
- **Exact text, Starship Tactics (SotG p.20):** "Prerequisites: Vehicular Combat, trained in the Pilot skill. Benefit: You add to your starship maneuver suite a
  number of starship maneuvers equal to 1 + your Wisdom modifier (minimum of one). You can add the same maneuver more than once. Special: You can take this feat
  more than once. Each time you take this feat, you add to your starship maneuver suite a number of new maneuvers equal to 1 + your Wisdom modifier (minimum of
  one). If your Wisdom modifier permanently increases, you immediately gain a number of starship maneuvers equal to the number of Starship Tactics feats you have taken."
- **Exact text, Gunnery Specialist Special (CWCG p.31):** "Taking this feat satisfies the prerequisites for the Starship Tactics feat (page 20 of Starships of the
  Galaxy); however, unless you are trained in the Pilot skill and have the Vehicular Combat feat, you may only take [gunner] maneuvers when you select starship
  maneuvers for Starship Tactics."
- **Exact text, gunner descriptor (SotG Chapter 2, page not confirmed):** "A maneuver that has the [gunner] descriptor does not require you to be the pilot of
  the ship in order to activate the maneuver. Any gunner maneuvers may be activated either by the pilot (using pilot-controlled weapons) or by a character
  serving as a gunner aboard a starship or airspeeder." Chapter 2 "Learning New Maneuvers" repeats that a character gains maneuvers when taking the feat again
  or when the Wisdom modifier increases.
- **Confirmed:** a Gunnery Specialist who lacks Pilot training or Vehicular Combat may take Starship Tactics and, "when you select starship maneuvers for
  Starship Tactics", may choose only [gunner] maneuvers.
- **Unresolved:** (a) whether the restriction also covers maneuvers gained *without a selection event for the feat*, that is, the automatic gain when the Wisdom
  modifier permanently increases; (b) whether the restriction is evaluated once per taking of the feat (so later gaining Pilot training and Vehicular Combat lifts it
  only for future copies) or continuously for the character; (c) how it interacts with a character who later satisfies the normal prerequisites.
- **Options:** the text supports (a) the restriction follows the literal phrase "when you select starship maneuvers for Starship Tactics" and so does not reach
  Wisdom-increase gains, and (b) the restriction is a property of the character's qualification and applies to every maneuver gained through the feat. Neither
  is stated.
- **Recommended ruling:** none.
- **Implementation implications:** `StarshipManeuversEngine` and `starship-maneuver-hooks.js` (Wisdom-increase auto-grant, `handleAbilityIncrease`) currently
  apply no gunner restriction. The progression picker for the feat would need a restricted candidate pool. Blocked until ruled: the restriction only. The base
  feat (1 + Wisdom, repeatable, Wisdom lifecycle) is not blocked.
- **Not a rules ambiguity (separate, see defect D1):** the shipped Starship Tactics record contains the Gunnery Specialist Special as if it were part of the
  Starships of the Galaxy text, and omits the Wisdom-increase sentence.

### AUD-RQ-EEW-003 Tactical Genius: round versus turn timing, and which attacks count
- **Feature / identity:** Tactical Genius, feat, `da8e272f5dae09b9`, Starships of the Galaxy p.21.
- **Exact text:** "Prerequisites: Starship Tactics, Vehicular Combat, trained in the Pilot skill. Benefit: You regain all spent starship maneuvers at the end of any
  round in which you roll a natural 20 on an attack roll. Normal: Only a natural 20 rolled on a Pilot check to activate a starship maneuver restores all
  starship maneuvers."
- **Related base rule (SotG Chapter 2 "Regaining Starship Maneuvers", page not confirmed):** "If you roll a natural 20 on a Pilot check to activate a starship
  maneuver (but not for any other uses of the Pilot skill), you regain all spent starship maneuvers at the end of your turn."
- **Confirmed:** the feat's printed trigger is a natural 20 on "an attack roll" and its printed timing is "the end of any round". The base rule's timing is
  "the end of your turn". The feat does not say it replaces the base rule; its Normal line says the base trigger is Pilot-check only.
- **Unresolved:** this audit finds the feat's own words explicit, so the question is whether the owner confirms the literal reading, which has two
  consequences the text does not discuss: (a) end of *round* means after every combatant has acted, later than the base rule's end of the user's turn; (b)
  "an attack roll" is unqualified, so it is not limited to starship-scale or Pilot-based attacks and not limited to attacks made by the feat's holder's own vehicle
  weapons. Whether the base Pilot-check trigger still also works for the holder is implied by "Normal" but not stated.
- **Options (source-supported):** (a) literal: end of the round, any attack roll; (b) none other is supported by the text. The base rule's "end of your turn"
  is a different feature, not an alternative reading of this one.
- **Recommended ruling:** none.
- **Implementation implications:** no consumer exists for this feat (only its prerequisite entry). `SuiteInstanceRecovery` recovers maneuvers on a GM-confirmed rest
  or a natural 20 Pilot activation. A round-end trigger needs either a combat round-boundary hook or a declared table action. Under the hybrid policy a
  declared recovery is acceptable; the open point is only whether to automate round-end.

### AUD-RQ-EEW-004 Vehicle Systems Expertise: what happens after a failed DC 30 attempt?
- **Feature / identity:** Vehicle Systems Expertise, feat, `d7736c072de9b86c`, Legacy Era Campaign Guide p.37.
- **Exact text:** "Prerequisites: Tech Specialist, trained in the Mechanics skill. Benefit: You may use the Recharge Shields or Reroute Power vehicle combat actions
  by spending two swift actions. Also, once per encounter, you may attempt to use either of these actions as a single swift action by making a DC 30 Mechanics
  check. Normal: Recharging shields or rerouting power normally requires you to spend three swift actions."
- **Related base text (Core Rulebook: skill-section Recharge Shields entry and the vehicle combat actions list; printed p.172 per the repository catalog, page not independently confirmed):** Recharge Shields: "you can spend three swift actions on the
  same turn or on consecutive turns to make a DC 20 Mechanics check to recharge the vehicle's shields. If successful, you restore 5 points to its shield rating,
  up to its normal maximum." Reroute Power (Core vehicle combat actions, "Engineer Only; 3 swift actions"): "By spending three swift actions during the same turn or on consecutive turns, you can make a DC 20 Mechanics check to move your vehicle +1 step on the condition track." (The older Core skill-section entry "Regulate Power" says "you can spend three swift actions to make a DC 20 Mechanics check to regulate its power"; the name correspondence between the two is not verified here.)
- **Confirmed:** two swift actions replace three; once per encounter a one-swift attempt is allowed at DC 30 Mechanics. The base action's own DC 20 Mechanics check
  is not restated for the two-swift use.
- **Unresolved:** (a) if the DC 30 check fails, is the once-per-encounter attempt spent; (b) does a failed one-swift attempt still cost the one swift action
  and does it produce the base action's effect; (c) after a failure, may the character complete the action by spending further swift actions
  in the same turn or on consecutive turns (that is, is a failed attempt a "partial" of the normal action); (d) whether the DC 20 check still applies on the two-swift use.
- **Options:** the certified text supports none of (a)-(d) beyond the quoted sentences; no source-supported alternatives are identified.
- **Recommended ruling:** none.
- **Implementation implications:** the two-swift cost can be resolved from the declaration alone. The once-per-encounter DC 30 option can be offered through
  `EncounterUseTracker`, but whether to mark it used on a failure is the open point; the safe implementation is to not enforce the limit and leave the ruling to
  the table until decided. Related feats with the same cost shape: Mon Calamari Shipwright (Rebellion CG p.34: two swift actions to move a vehicle +1 step on the
  condition track, automatic success to reroute power) and Droid Shield Mastery (Scavenger's Guide p.22: automatic success, two swift actions). Neither has a
  failure branch.

### AUD-RQ-EEW-005 Never Surrender: DC basis and what counts as "the first time" (discovered during the audit)
- **Feature / identity:** Never Surrender, feat, `8a86aa95c54f6dad`, Galaxy at War p.24.
- **Exact text:** "Prerequisites: Trained in Endurance. Effect: The first time you would be reduced to 0 Hit Points in an encounter, you can make an Endurance check
  as a Reaction, with a DC equal to the number of points of damage being dealt to you. If your check succeeds, you are instead reduced to 1 Hit Point."
- **Confirmed:** reaction; Endurance check; success leaves 1 HP instead of 0; limited to the first such occurrence in an encounter.
- **Unresolved:** (a) "the number of points of damage being dealt to you": the raw incoming damage, or the damage that actually reaches Hit Points after shield
  rating, damage reduction and temporary hit points; (b) whether a declined or failed attempt uses up "the first time", so a later 0-HP occurrence in the same
  encounter is or is not eligible; (c) whether the damage threshold and condition track consequences of the original hit are still applied when HP stays at 1
  (the text speaks only of HP); (d) which creature types and states the reaction can be used in, for example while flat-footed or unable to react.
- **Options:** none established by the certified text alone.
- **Recommended ruling:** none.
- **Implementation implications:** blocks the pre-0-HP interception design (EXT-3) from being finalized, specifically the DC basis and the recomputation rule.
  Nothing is implemented; the feat's `ENDURANCE_CHECK_AVOID_ZERO_HP` action rule has no reader and the record does not claim automation.

### AUD-RQ-EEW-006 Deflection bonus: stacking semantics are not verifiable from the project TXT (discovered during the audit)
- **Feature:** the general stacking rule cited as Core Rulebook p.241 "Stacking Bonuses", applied to deflection bonuses (Lightsaber Defense, Jar'Kai, Makashi,
  Vigilance, Shield Gauntlet Defense, Wan-Shen Defense) and to Flood of Fire ("all dodge or deflection bonuses").
- **Evidence:** `ModifierTypes.js` and AUD-RQ-SKL-004 cite the rule; the latter states "the repository records the citation, not the text". The project TXT
  contains the heading ("STACKING BONUSES") and the page index entry (241) but not the paragraph.
- **Confirmed:** the printed talents say "deflection bonus" and give values (for example Lightsaber Defense: +1 deflection bonus, which increases by +1 each
  additional time the talent is taken, maximum +3). The repository's code comment in `ModifierTypes.js` (not the printed
  text) paraphrases Core p.241 as: named or descriptor bonuses do not stack with themselves unless a rule says otherwise, while untyped, circumstance and dodge
  bonuses stack by default. That paraphrase is itself unverified against the page.
- **Unresolved:** whether, and how, deflection bonuses stack with each other (Lightsaber Defense plus Vigilance, for example), and with the form modifiers that
  "increase" the deflection bonus (Makashi, Jar'Kai: increases within one source, not a second bonus).
- **Options:** none can be offered without the printed paragraph.
- **Recommended ruling:** none. **Needed:** the printed text of Core Rulebook p.241 from the PDF.
- **Implementation implications:** blocks adding `ModifierType.DEFLECTION` and its stacking rule (EXT-5). The existing `FORCE` type is not affected.

## B. Feat-pack and record defect inventory

Classification key: **SC** canonical source correction (the record's content or provenance disagrees with the certified source); **RG** runtime contract gap
(a real missing capability, see the proposal); **AC** absent consumer (the declaration is fine; no code reads it); **IM** incomplete metadata; **ST** stale
or redundant carrier. "Verified" means checked directly against the repository in this audit. "Reported" means taken from the #1201 summary or its evidence tests
and not re-verified.

| ID | Record | Defect | Class | Evidence | Status |
|----|--------|--------|-------|----------|--------|
| D1 | Starship Tactics (feat) | Pack description carries the Clone Wars Gunnery Specialist Special as if it were part of the Starships of the Galaxy text, and omits the permanent-Wisdom-increase sentence. Provenance says p.30; certified p.20. | SC (page and Wisdom sentence are unambiguous; where the Gunnery clause lives waits on AUD-RQ-EEW-002) | `docs/audits/feat-content-canonical-authority.md` ("Starship Tactics": DESCRIPTION_ERROR, PAGE_ERROR); pack record read directly | Verified |
| D2 | Informer (feat) | Table and entry disagree on prerequisites. | SC, pending ruling | AUD-RQ-EEW-001; `feat-content-canonical-authority.md` | Verified |
| D3 | Make a Break for It (talent, Scum and Villainy p.16) | Combat-action card has `actionType: "move"`, the printed text says swift action. | SC (data; no interpretation needed, the text is explicit) | `packs/talents.db` card read directly; certified description: "as a swift action" | Verified |
| D4 | Heuristic Mastery (talent, Scavenger's Guide p.29) | Reroll declared under `abilityMeta.rerolls`; the Skill Engine reads only `skillRerolls`. The untrained-only reroll also has no "untrained" gate in `skillRerolls` (only `requiresTrained`). | IM plus partial RG (renaming the key alone would be wrong) | pack record read directly; Skill Engine `getSkillRerollOptions` | Verified (reader side per #1201 F05) |
| D5 | Skill Training (feat) | Grant is written to `_unlockGrants.skills.training`, which nothing reads; progression already writes the trained flag. | ST | `unlock-adapter.js`, `progression-finalizer.js`; #1201 F03 evidence test | Verified |
| D6 | Never Surrender (feat) | `ENDURANCE_CHECK_AVOID_ZERO_HP` action rule has no reader. | AC (behind RG, EXT-3) | grep of `scripts/` | Verified |
| D7 | A Few Maneuvers, Outrun, Juke, Master Defender | Vehicle-defense declarations are metadata only; no vehicle reader. | RG (EXT-2), stale "metadata" modifiers already disabled | pack records, `vehicle-derived-builder.js` | Verified |
| D8 | Dark Preservation (talent, Legacy Era CG, per handoff p.55) | Present in `packs/talents.db`; absent from the certified canonical talent list (`data/canonical/talents.json`). Another audit calls it `SOURCE_VERIFIED_SPECIAL_TREE`. | Identity question, not asserted as a defect | name search of both files | Observation; owner or talent workstream to decide |
| D9 | Canonical prerequisite index | 196 feats and 288 talents UNRESOLVED, 7 feats and 1 talent TEXT_STRUCTURE_CONFLICT, 3 feats and 16 talents SOURCE_REVIEW_REQUIRED (PRQ-SRC-001..005). | SC plus RG (EXT-6 covers only the nesting part) | `data/generated/canonical-prerequisite-index.json` counts | Verified (counts) |
| D10 | Droid Focus (feat, Scavenger's Guide p.22) | Defense rider has no attacker-keyed reader. | AC/RG, overlaps ECG-025 part D | #1201 F05 evidence | Reported |
| D11 | Exotic Weapon Proficiency (feat) | Carrier still legacy-only. | ST | #1201 F03 evidence | Reported |
| D12 | Improvised Weapon Mastery (feat) | Extra-damage-dice rider relabelled manual in #1201. | SC/IM, already corrected there | #1201 F03 | Reported, handled in #1201 |

Items D1 and D3 are the clearest candidates for append-only canonical amendments, because the correct text is not in dispute; D2 and the Gunnery clause in D1
wait on rulings. Corrections to the shipped pack must go through the existing canonical-amendment and pack-build path, not by hand. This workstream has not
changed any pack.

## C. What this packet does not do

- It makes no ruling and prefers no option.
- It does not treat any OCR text as final; page numbers marked "not confirmed" and the Core p.241 paragraph need the printed PDF.
- It does not change `data/canonical/**`, `packs/**`, or any engine.
