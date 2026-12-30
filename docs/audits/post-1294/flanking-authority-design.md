# Flanking authority: design (docs only, no code changed)

Status: DESIGN. Nothing here is implemented, no protected file was touched, feat and talent work stays paused.
Basis: main `aabc0758` (2026-12-29), owner addendum "Flanking Architecture: Full Mechanical Integration and Attack Pre-Roll Declaration" (2026-12-29).
Evidence rule: sourcebook OCR text is accepted evidence. Page numbers below are copied from the repository's own pack records and are labelled as such; none were invented.

## 1. What is live today (verified in source)

Correction to the earlier hand-off note: the flat +2 that players actually get does not come from `enhanced-combat-system.js`.

| Path | What it does | Status |
|---|---|---|
| `scripts/rolls/roll-config.js` Flanking checkbox -> `computeAttackSituationalContext` | If the box is ticked and the attack is melee, adds a typed `ModifierType.FLANKING` +2 (`highestOnly`). `CombatOptionResolver` decides the checkbox is shown (melee only). `combat-roll-math.resolveAttackBonus` stacks it. | **Live, and the only live flanking path.** Reads no house-rule setting, never looks at the target, has no GM confirmation, records only a "Flanking" ledger row. |
| `scripts/combat/rolls/attacks.js` | For a vehicle gunner attack, still resolves the same situational contributions itself (comment in file), so a ticked Flanking box can reach a vehicle attack. | Live, unwanted for starship combat (see 6). |
| `enhanced-combat-system.js` `_checkFlanking` + `combat-utils.getFlankingBonus(true, ctx)` | Token geometry sets `flankingBonus`; `getFlankingBonus` ignores its second argument. `CombatEngine` forwards only `options.modifiers`; grep finds no reader of `modifiers.flanking`. `_checkFlanking` also reassigns a `const` (`diff`), so it would throw when the angle exceeds pi. | Value is dead; code is broken. |
| `scripts/houserules/houserule-flanking.js` | Token-geometry flanking with variants. Imported only by `houserule-mechanics.js`, which nothing imports. Listens to `preRollAttack`; attacks fire `swse.preRollAttack`. It reads size with a default of `medium`. | Unreachable. |
| `RULES.CANNOT_BE_FLANKED` (`rule-enum`, `rule-definitions`, `rule-types.js` "Queried by: FlankResolver") | Declared. No `FlankResolver` exists and nothing queries the rule. | No consumer. |
| `passive-state.js` `target.is-flanked` | Reads `target.system.derived.isFlanked`; no writer found. | No data. |
| `damage-talent-contributions.js` | Explicitly does not treat flanking as denying Dex (flanking is +2 attack only). | Correct, unrelated to this work. |
| Setting `flankingEnabled` (default false) and `flankingBonus` choices `plusTwo`, `plusThree`, `halfDamageReduction`, `acBonus`; also `flankingRequiresConsciousness`, `flankingLargeCreatures`, `flankingDiagonalCounts` | Consumed only by the unreachable file. | Does nothing today. |

Consequences today: the published +2 works only as a manual tick; a defender that "cannot be flanked" is ignored; the house-rule setting is cosmetic; there are three competing flanking implementations, two of them dead.

## 2. Published flanking inventory

Core rule (Core Rulebook, combat chapter): you flank a target when you make a melee attack and an ally is on the opposite side so the target is directly between you; +2 flanking bonus on that melee attack roll; no flanking bonus on ranged attacks. The conditions quick table says the same. Dwarf Spider Droid and Super Battle Droid diagrams show two flankers each getting +2.

Role: A = attacker, L = assisting ally, D = defender. "Runtime today" is from the pack record's `abilityMeta` or from the code searches above; where I did not trace it I say so. No talent or feat record was changed or evaluated for correctness (work paused).

| Name (source per pack record) | Role | Trigger / effect (paraphrase) | Applies to | Runtime today | Integration point |
|---|---|---|---|---|---|
| Flanking (Core Rulebook) | A | Melee attack, ally opposite: +2 attack | attack roll, melee only | manual checkbox (1) | resolver base contribution |
| Uncanny Dodge II (Core, p.49) | D | You cannot be flanked | all flankers | none (rule has no consumer) | prevention: `CANNOT_BE_FLANKED` |
| Wanderer Scout Surveyor droid (stat block, droids pack) | D | Cannot be flanked | all | text only | same, from the actor |
| Watch-Beast, Defensive Awareness (stat block) | D | Cannot be flanked | all | text only | same |
| Watch Your Back (Clone Wars Campaign Guide, p.26) | D / L | Adjacent to at least one ally: enemies gain no benefit from flanking you or any adjacent allies | benefit negation, covers allies | none | benefit negation (distinct from prevention) |
| Cantina Brawler (Scum and Villainy, p.17) | D | While you are flanked: +2 attack and damage (pack text) | unarmed (see RQ-004) | `ATTACK_OPTION` toggle, `runtime_context` | defender-state read, attack and damage |
| Deployment Tactics (Core, p.221) | L | DC 15 Tactics check; allies +1 competence attack vs flanked opponents (or +1 dodge vs AoO) | attack | `combat_action` | attack contribution gated on target flanked (RQ-001) |
| Channel Aggression (Core, p.213) | A | Hit a flanked opponent (or one denied Dex): spend FP, +1d6/class level damage (max 10d6) | damage | `manual_or_runtime`; code prompts "flanked or no-Dex target" | damage contribution gated on resolved state (RQ-001) |
| Backstabber (Galaxy at War, p.20; needs Sneak Attack) | A | Once per turn when you flank, treat target as flat-footed for one attack | defence | not traced | flat-footed state, once-per-turn (RQ-002) |
| Advantageous Positioning (S&V, p.29; needs Shift) | A | Opponent you are flanking is flat-footed and denied Dex vs you | defence | `manual` | same (RQ-002) |
| Dirty Tactics (S&V, p.14) | L | Once per encounter, standard action: allies' flanking bonus is +4 instead of +2 (ends if LOS lost, per pack) | attack | `manual` | same `FLANKING` type, `highestOnly` gives "instead of" naturally |
| Ranged Flank (S&V, p.27) | A | Within 6 squares with pistol or rifle: act as if in nearest adjacent square for flanking determination; one target at a time, swift action to designate | determination | `manual` | declared "flanking source" (RQ-001) |
| Dedicated Guardian, Team Effort (Galaxy of Intrigue, p.24) | A | Swift action: enemy adjacent to you and to your protected ally is considered flanked | determination | none | declared source (RQ-003) |
| Flanking Fire (S&V, p.28; needs Dual Weapon Mastery I) | D | When flanked by two or more opponents with two pistols: full attack as a standard action | action economy | none | defender-state read; out of scope here |
| Pack Hunter, Togruta (species; Force Unleashed Campaign Guide, Ahsoka stat block) | A | +2 damage on melee attacks vs opponents you flank | damage | not traced | damage contribution gated on resolved state |
| Swift Flank (Jedi Academy Training Manual, lightsaber form power) | A | DC 20+: move, then a lightsaber attack; opponent is considered flanked for that attack if the two spaces flank it | determination | pack record only | granted-flanking source |
| Vo'ren's Second Cadence (Jedi Academy Training Manual, regimen) | D | +1 or +2 Force bonus on lightsaber attacks against creatures that flank you | attack | regimen record only | defender-flanked-by read, not Flanking +2 |
| Squad Superiority (Legacy Era Campaign Guide, p.31) | A | Not flanking: you and two allies adjacent, target flat-footed vs you | defence | none | listed for neighbour awareness only |

Search scope: Core, All Books OCR, talents/species/droids/beasts/npc/regimen/lightsaber-form/special-condition packs, feat registry. The feat registry contains no feat that references flanking (the `lank` matches there are "Point Blank"). Creature stat-block traits are not machine-indexed, so the "cannot be flanked" list is a floor, not a census. I found no published ability that overrides a defender's protection.

## 3. Canonical resolution architecture

One shared contract, no new engine. Home: `CombatOptionResolver` already owns the Aim/Charge/Flanking context toggles, `ModifierEngine` types and stacks (`FLANKING`, `highestOnly`), `combat-roll-math.resolveAttackBonus` does the single stacking pass, `PassiveAdapter` is where `CANNOT_BE_FLANKED` is queried. The addition is one pure function:

`resolveFlankingState({ attacker, defender, weapon, attackType, declaration, mode })` -> `{ state, source, protection, contributions: { attack[], damage[] }, ledger[], reasons[] }`

- `mode: 'preview'` never persists and never rolls; `mode: 'resolve'` is called by the attack engine at roll time. The dialog calls preview and renders the result; it never adds numbers itself.
- `state`: `NOT_DECLARED`, `AWAITING_GM_UNAVAILABLE`, `INELIGIBLE` (reason: ranged, wrong domain, ...), `DECLARED_PENDING_GM`, `CONFIRMED`, `PREVENTED` (cannot be flanked), `BENEFIT_NEGATED`, `UNEVALUABLE` (a protection that cannot yet be read; fails closed to GM).
- `source`: `verified` (only if an optional token suggestion is later accepted), `player-declared`, `gm-confirmed`, `granted` (Swift Flank, Team Effort, Ranged Flank).
- `protection` keeps the four situations in the owner's section 5 as separate values; there is no single immunity flag.

Order of resolution inside `resolve`, mapped to the owner's 11 steps: (1-2) identify attacker, defender and the per-attack declaration; (3) gather attacker, ally and defender rules from actor abilities via the existing passive/ability readers; (4) apply the published requirement (melee, character domain); (5) evaluate prevention then negation; (6) if a tactical fact is unverified, set `DECLARED_PENDING_GM`; (7) fix the final state; (8-9) emit attack contributions as typed modifiers into the existing single stacking pass; (10) emit damage contributions into the damage pipeline; (11) write the state and contributions to the attack ledger, attack provenance and chat card. Protection is evaluated before any bonus is built, so ordering cannot leak a bonus.

Attack and damage stay separate: attack contributions are typed modifiers; damage contributions are separate objects, each carrying the originating rule id. The resolved state is stored once in attack provenance (`attack-provenance.js`) and the damage roll reads that snapshot, so the damage roll never re-derives flanking and different entry points cannot double-apply it.

Pre-roll dialog (section in the existing attack dialog, replacing the bare checkbox): a "Flanking" control that captures intent per attack; a status line showing `CONFIRMED`, `Awaiting GM`, or `Not eligible: <reason>`; a read-only list of rule contributions the preview found (for example "Dirty Tactics: +4 instead of +2", "Defender: Uncanny Dodge II, cannot be flanked"); and a "why not" line when a benefit is withheld. Final numbers appear only in the attack breakdown and chat card produced by the engine.

House-rule setting: the published +2 melee flanking is always on. `flankingEnabled` and the variant settings gate only optional variants (see Q-FLANK-3). Disabling the setting never removes published flanking.

Tokenless play: the declaration is the input; the GM-confirmation path is the existing GM-adjudication workflow used by other declared-context mechanics (to be confirmed in sequence step 0; GM authority checks use the authenticated `game.user`). A GM confirmation cannot override a prevention; only a published rule or an explicitly authorized house-rule override can (none found published).

Per attack: the declaration is read from the individual attack, not carried across a full attack or multi-target sequence.

## 4. Owner rulings on the design questions (2026-12-29, recorded 2026-12-30)

- FLANK-1: declared-only. No token geometry. Published positioning requirements are established by player declaration and GM adjudication, not ignored. (Resolves the conflict with the 2026-12-15 spatial invariant: the invariant stands; the declaration is the input.)
- FLANK-2: an unverified declaration needs GM confirmation before it contributes a bonus. A player may withdraw the declaration and attack normally. With no connected GM or no authenticated confirmation path there is no +2, and an ordinary non-flanking attack is never blocked. No unauthenticated shortcut around WP-41.
- FLANK-3: retire the Half Damage Reduction and +1 AC Penalty choices from the active UI, keep saved values; published +2 melee flanking is independent of the optional setting. Pre-roll dialog previews, the attack engine decides.
- Do not unpause general feat/talent implementation.

Consequence found while writing the amendment: `VERIFIED_IDENTITY_MECHANISMS` in the equipment request transport is empty and nothing installs it, so no authenticated player-to-GM confirmation route exists today. Until WP-41 supplies one, a player's declaration yields no +2 (state `AWAITING_GM_UNAVAILABLE`, shown in the dialog); a declaration made by an authenticated GM user (`game.user.isGM`, never a caller-supplied flag) counts as `gm-confirmed`. The GM-self-confirm part is my engineering reading of "authenticated confirmation", not a stated ruling; it is listed in the amendment for Doc's review.

## 5. Protected-file inventory (per `protected-combat-contracts.json` globs)

Protected, amendment required: `scripts/rolls/roll-config.js` (dialog section, preview); `scripts/engine/combat/combat-option-resolver.js` (resolver home); `scripts/engine/combat/combat-roll-math.js` (consume resolved contributions); `scripts/combat/rolls/attacks.js` and `enhanced-rolls.js`, `scripts/engine/combat/full-attack-executor.js`, `combat-executor.js` (per-attack declaration, domain gate); `scripts/engine/combat/CombatRules.js` (setting readers); `scripts/combat/utils/combat-utils.js` and `scripts/combat/systems/enhanced-combat-system.js` (retire dead flat path and broken geometry); `scripts/engine/abilities/passive/**` (`CANNOT_BE_FLANKED` consumer, `target.is-flanked`); `scripts/engine/combat/damage-talent-contributions.js` (damage contributions); `attack-provenance` (state snapshot). `ModifierTypes.js` should need no change.
Not protected: `scripts/houserules/**` (settings, retire the unreachable flanking file), `scripts/engine/execution/rules/**`, GM house-rule surface services, docs and tests.
Proposed amendment id: next free, assigned by the owner (ids up to 35 are taken; `TBD-FLANK` meanwhile). The `phase-5c-ratchet-baseline-update` label stays under owner direction.

## 6. Failing-first test plan (production paths, real registry records)

Records used: real `packs/talents.db` entries (Uncanny Dodge II, Watch Your Back, Dirty Tactics, Cantina Brawler, Channel Aggression, Backstabber, Advantageous Positioning, Ranged Flank, Dedicated Guardian), the Wanderer Scout Surveyor and Watch-Beast records, and the Togruta species record.

1. Ordinary melee flanking: declared, +2 `FLANKING` typed, ledger row names its rule. (Passes today; locks behaviour.)
2. Declared but unverified: state `DECLARED_PENDING_GM`, no bonus until confirmed. (Fails today.)
3. Tokenless GM-confirmed: bonus applied, ledger source `gm-confirmed`. (Fails today.)
4. Attack-side talents: Dirty Tactics gives +4 not +2+4; Deployment Tactics competence stacks per existing typed rules. (Fails today.)
5. Damage-side: Pack Hunter and Channel Aggression read the resolved snapshot; an attack-only effect does not change damage and vice versa. (Fails today.)
6. Defender prevention: Uncanny Dodge II, Wanderer droid, Watch-Beast each yield `PREVENTED`, no bonus, reason shown. (Fails today: bonus is granted.)
7. Benefit negation: Watch Your Back yields `BENEFIT_NEGATED` and is reported separately from prevention. (Fails today.)
8. Exceptions: none published; test asserts no registry record grants an override and a GM confirmation does not defeat prevention. (Fails today.)
9. Ineligible: ranged attack, vehicle or starship domain yield `INELIGIBLE`. (Vehicle fails today.)
10. Unresolved droid size: variant size check reports `UNEVALUABLE`, never defaults to medium. (Fails today in the dead file; also covers PR 1343 behaviour.)
11. Full attack with two targets: each attack resolves its own state.
12. No double application across entry points and across attack and damage rolls.
13. House rule enabled and disabled: published +2 present in both; variants only when enabled.
14. Every attack entry point: character sheet, owned weapon, combat tab, token HUD, hotbar, full attack. Step 0 produces the real entry-point census; I have only traced `combat-action-bar` -> `SWSECombat.rollAttack` and the roll-config modal so far.
15. Displayed final state in preview equals the engine's resolved state.

## 7. Smallest viable sequence

0. Read-only entry-point census and a test that fails if an attack path bypasses the resolver.
1. One protected amendment: resolver, `CANNOT_BE_FLANKED` and negation consumption, published +2 moved into the resolver, ledger and snapshot, setting semantics, vehicle domain gate, dialog preview.
2. Declaration confirmation workflow (GM path), after owner decides Q-FLANK-2.
3. Damage-side contributions and attack-side talent contributions (Pack Hunter, Dirty Tactics, Cantina Brawler, Channel Aggression), only where the rule is not deferred; each deferred rule stays unactivated.
4. Entry points converge on the resolver.
5. Retire the dead paths (`getFlankingBonus` flat, broken geometry, unreachable house-rule file) after owner approval of the cleanup.

Not implemented by this design: any geometry, any talent record change, any feat/talent activation, any starship flanking.

## 8. Questions

Design questions Q-FLANK-1..3 are answered in section 4. The protected scope is in `amendment-flanking-DRAFT.md`.
Rules (registered `DEFERRED_RULES_REVIEW` in `swse-rules-decisions-pending.md`): FLANK-RQ-001 to FLANK-RQ-004.


## 5. Phase A census against the owner's flanking handoff (2026-12-30, read-only)

Scope: the handoff `SWSE_Flanking_Rules_Sourcebook_Audit_and_Claude_Handoff_2026-12-30.md` (19 rules FL-01..FL-19, adjacent rules in its section 4, 32 tests F-01..F-32). Checked against the book OCR text in `reference/sourcebooks/`, the packs, and main `ed434380` (PRs 1352 and 1353 are merged). No code changed. "Source" below means what I could read in the OCR text or in the pack record; Scum and Villainy is not readable in the OCR (no "flank" hit at all), so FL-04..FL-08 rest on the pack record plus the handoff's own PDF verification, which I have not re-verified.

### 5.1 Where the handoff and the repository text differ (reported, not resolved)

1. **Channel Aggression (FL-11).** Core text and the pack record say "1d6 per class level (maximum 10d6)". The handoff says "Force Adept class level, not total character level". The printed words do not say which class. Registered as FLANK-RQ-005.
2. **Cantina Brawler (FL-05).** The handoff says unarmed attack and damage, verified from the PDF (p.17). The pack benefit text omits "unarmed"; `talent-prerequisite-authority.js` and the runtime option say unarmed. This is FLANK-RQ-004, now with a second reading of the source. It needs Doc to say whether the handoff's PDF reading settles it.
3. **Team Effort / Swift Flank versus "cannot be flanked" (handoff 7.5).** The handoff says they cannot pierce cannot-be-flanked "unless their rules explicitly say so", and notes no override was found. That is a reading of silence, and it is FLANK-RQ-003(b), still open. The handoff does not mark it as an owner ruling.
4. **Watch Your Back (FL-03).** The printed words are "enemies gain no benefit from flanking you or any adjacent allies" (Clone Wars Campaign Guide). The +2 is plainly such a benefit, so negating the +2 looks source-established. What it does to talent effects that need a flank (FLANK-RQ-002) stays open. The earlier register entry held both back together, so this needs Doc's confirmation before I implement the +2 part alone.
5. **Strength in Numbers name collision.** The pack record "Strength in Numbers" is the Clone Wars Campaign Guide talent (+2 DR within 10 squares of an ally). The handoff cites the Galaxy at War option (+2 damage per adjacent ally), which in the pack is part of "Sly Combatant" (also in `Black Sun Agent` stat blocks). Neither is a flanking rule.
6. **Togruta Pack Hunter source.** The handoff cites the Force Unleashed Campaign Guide. The pack species record cites "Clone Wars", and the trait is stored only as a string, not a rule. The same wording is in both books' OCR text.
7. **Swarm (feat).** The record's metadata says "implemented as an explicit CombatOptionResolver rule", but no code in `scripts/` implements it and the numeric modifier is disabled. The record's own text is +1 circumstance per adjacent ally. The metadata claim is false today.

### 5.2 Coverage manifest

Labels follow the handoff: SOURCE_VERIFIED, RUNTIME_VERIFIED, TEXT_ONLY, DECLARED_ONLY, UNRESOLVED_SOURCE, DEFERRED_IMPLEMENTATION. RUNTIME_VERIFIED here means a production consumer exists in code on main and is covered by offline tests; none of it is FOUNDRY_TESTED.

| ID | Rule | Source check | Pack record | Runtime on main | Phase |
|---|---|---|---|---|---|
| FL-01 | Core +2 melee flanking | SOURCE_VERIFIED (OCR, Core "Flanking", index p.159) | n/a | RUNTIME_VERIFIED: 1353, GM-confirmed only | done |
| FL-02 | Uncanny Dodge II | SOURCE_VERIFIED (OCR; pack p.49) | talents.db, rule `CANNOT_BE_FLANKED` | RUNTIME_VERIFIED: 1352 | done |
| FL-17 | Wanderer Scout Surveyor droid | SOURCE_VERIFIED in pack (Unknown Regions) | droids.db `publishedRules` | RUNTIME_VERIFIED: 1352 | done |
| FL-18 | Watch-Beast | same (Galaxy at War) | beasts.db and npc.db `publishedRules` | RUNTIME_VERIFIED: 1352 | done |
| FL-19 | Durge | pack | npc.db and heroic.db `publishedRules` | RUNTIME_VERIFIED: 1352 | done |
| FL-03 | Watch Your Back | SOURCE_VERIFIED (OCR) | talents.db, no rule, `modifiers: []` | TEXT_ONLY | B (+2 part) after confirmation, rest C |
| FL-04 | Dirty Tactics | pack text matches handoff; OCR unreadable | talents.db, manual/gm_player_managed | DECLARED_ONLY (manual) | B or C: see question 3 |
| FL-05 | Cantina Brawler | UNRESOLVED_SOURCE (RQ-004) | talents.db, ATTACK_OPTION toggle `cantinaBrawlerFlanked`, requiresUnarmed, +2/+2 | toggle option discoverable through CombatOptionResolver; flanked state is a player toggle, not read from the resolver; not probed | C |
| FL-06 | Ranged Flank | pack text matches handoff | talents.db, manual | DECLARED_ONLY (manual) | C |
| FL-07 | Flanking Fire | pack text matches handoff | talents.db, `abilityMeta` null | TEXT_ONLY | C |
| FL-08 | Advantageous Positioning | pack text matches handoff | talents.db, manual | DECLARED_ONLY (manual) | C |
| FL-09 | Backstabber | SOURCE_VERIFIED (OCR) | talents.db, `abilityMeta` null | TEXT_ONLY | C |
| FL-10 | Deployment Tactics | SOURCE_VERIFIED (OCR) | talents.db, manual "social_commander_runtime_context" | DECLARED_ONLY (manual) | C |
| FL-11 | Channel Aggression | SOURCE_VERIFIED text; class-level scope RQ-005 | talents.db, combat action `channel-aggression` | action card exists (`sith-talent-actions.js`), asks "flanked or no-Dex target" by player choice | C |
| FL-12/13 | Togruta Pack Hunter (Ahsoka example) | SOURCE_VERIFIED (OCR) | species.db: trait string only | TEXT_ONLY, no consumer | C |
| FL-14 | Dedicated Guardian / Team Effort | SOURCE_VERIFIED (OCR) | talents.db "Dedicated Guardian" holds all actions; no separate Team Effort record | TEXT_ONLY | C |
| FL-15 | Swift Flank | SOURCE_VERIFIED (OCR) | lightsaberformpowers.db, FORCE_POWER, no rule | TEXT_ONLY for the flank part | C |
| FL-16 | Vo'ren's Second Cadence | SOURCE_VERIFIED (OCR) | forceregimens.db, no `abilityMeta` | TEXT_ONLY | C |

Adjacent rules (handoff section 4), all outside this resolver: Swarm (TEXT_ONLY, false metadata, see 5.1), Cunning Attack (metadata only), Squad Superiority (TEXT_ONLY), Coordinated Attack / Coordinated Barrage / Aid Another (wave thread, AMEND-35 and AMEND-44), Sneak Attack (`damage-talent-contributions.js` deliberately does not treat flanking as sufficient, which matches handoff F-17).

### 5.3 Flanking code paths and attack entry points on main

Live: `resolveFlankingState` in `combat-option-resolver.js`, called by `combat-roll-math.js` `resolveAttackBonus` (engine) and by `roll-config.js` (preview). Every character attack ends in `resolveAttackBonus`:
- Sheet/owned-weapon/hotbar/chat-bridge/action-economy: `SWSERoll.rollAttack` (`enhanced-rolls.js`), which delegates to `attacks.js` `rollAttack` and opens the dialog through `roll-config.js`.
- Full attack: `full-attack-executor.js` and `rollFullAttack` call `attacks.js` `rollAttack` per attack.
- Combat tab / feature handlers: `combat-feature-handlers.js`, `grapple-feat-actions.js`, `force-adept-talent-actions.js`, `reaction-registry.js` each call `rollAttack`; `combat-executor.js` goes through `CombatEngine.rollAttack`, which also delegates to `rollAttack`.
- Tooltips and `combat-utils.js` call `resolveAttackBonus` for display only.
- Vehicle gunner attacks: `vehicle-attack-math.js` reuses the gunner baseline and 1353 filters the flanking contribution out in `attacks.js`.

Not live, per earlier traces: `houserule-flanking.js` (imported only by an unimported hub), `enhanced-combat-system.js` token flanking (only caller `combat-action-bar.js`, imported by nothing; inert, test-pinned), `CombatRules.flankingEnabled`/`getFlankingBonus` (house-rule readers, see below), `passive-state.js` `target.is-flanked` (reads `derived.isFlanked`, which nothing writes).

Overlap with open wave PRs: 1362/1382 (Aid Another, AMEND-35/44) edit `attacks.js` and `combat-roll-math.js`; 1363 (AMEND-39) edits `attacks.js`, `CombatEngine.js`, `combat-stat-rules.js`; 1347 and 1381 edit `CombatEngine.js` and the damage files. A Phase B flanking amendment touches `combat-option-resolver.js`, `combat-roll-math.js`, `roll-config.js` and `attacks.js`, so it should be built after 1363 and 1382 merge, or rebased on them; the hot spot is the situational-contribution block in `combat-roll-math.js`.

### 5.4 What 1352 and 1353 already satisfy of the handoff's Phase B minimum (F-01..F-09, F-26..F-32)

Covered offline: F-01, F-02, F-03, F-04, F-05, F-06, F-26 (and the ledger part of F-29 for vehicles). Not covered: F-07 (Watch Your Back, `BENEFIT_NEGATED` state), F-08/F-09 (Dirty Tactics replacement), F-27 (unresolved droid size inside flanking; the resolver has no size check, so the size-dependent refusal is not wired), F-28 (multi-target in one full attack: the resolver is per attack, so likely true, but there is no test), F-29 (per-entry-point test), F-30 (re-resolve after a state change between preview and click), F-31 (rollback of a conditional rider), F-32 (house-rule off/on). The house-rule setting `flankingEnabled` has no effect on the live path today; whether to keep or retire it was decided in the earlier rulings.

### 5.5 Proposed Phase B (not started; needs Doc's approval)

Smallest protected amendment, id **P5C-RATCHET-AMEND-45** (no AMEND-45 or higher in main or in open PR titles as of now): add the `BENEFIT_NEGATED` state with a declared "defender adjacent to an ally" fact for the +2 only, wire the attack-ledger and chat card to the resolved state, add the replacement mechanism (`highestOnly` row type) so a later +4 replaces +2 without code in the resolver, and add the failing-first tests F-07, F-27, F-28, F-29, F-30, F-32. Dirty Tactics itself, and everything in the Phase C column, stay behind the feat and talent pause.
