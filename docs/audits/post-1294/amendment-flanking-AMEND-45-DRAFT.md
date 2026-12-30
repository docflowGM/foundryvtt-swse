# P5C-RATCHET-AMEND-45 (DRAFT, not applied): flanking resolver, Watch Your Back negation, replacement support

Status: APPROVED TO BUILD by the project owner on 2026-12-30 (four protected files, below), implementation held until the shield (AMEND-39) and Aid Another (AMEND-35/44) PRs merge; final review before the label or merge is still required. **No protected file has been changed.** Owner conditions of 2026-12-30 20:04Z are folded in below (unsized droids, holder selection, state separation, extra tests). Base: main after PRs 1352 (cannot be flanked) and 1353 (declaration slice 1). Rulings: `docs/audits/swse-rules-decisions-pending.md`, entry FLANK-RULINGS-2026-12-30. Design background: `flanking-authority-design.md` sections 1 to 5.

## 1. Scope (owner's six items)

1. Shared flanking resolver behaviour.
2. Pre-roll declaration and preview integration.
3. Watch Your Back's narrow benefit negation.
4. Generic flanking-bonus replacement capability.
5. Defender protection and source provenance.
6. Regression tests for every approved interaction.

Owner approval of 2026-12-30 20:04Z adds: (a) a GM-declared flank may involve an unsized droid when the determination needs no size-dependent calculation, (b) Watch Your Back holders come only from current encounter participants, (c) the four states are independent. Do not add other protected files without a new approval.

Out of scope and unchanged: activating Dirty Tactics, Team Effort, Swift Flank, Cantina Brawler, Ranged Flank, Backstabber, Advantageous Positioning, Channel Aggression and every other talent; any token geometry; the player-to-GM confirmation route (WP-41); starship flanking; damage-side flanking effects.

## 2. Behaviour after this amendment

**Resolver** (`CombatOptionResolver.resolveFlankingState`, pure, called by the dialog for the preview and by the engine for the decision). Order, unchanged from 1353 and extended:
1. not declared; 2. ineligible (ranged, vehicle); 3. defender prevention (`CANNOT_BE_FLANKED`) -> `PREVENTED`; 4. defender-side benefit negation (Watch Your Back) -> `BENEFIT_NEGATED`, or `UNEVALUABLE` when a Watch Your Back holder exists for this defender and the GM has not answered the adjacency question; 5. confirmation (authenticated GM -> `CONFIRMED`, source `gm-confirmed`; player -> `AWAITING_GM_UNAVAILABLE`, source `player-declared`).
Prevention is checked before negation and both before confirmation and before any replacement, so no source can reach the bonus around a protection. The result also carries `tacticalFlankDeclared` (true whenever a flank was declared, even when prevented or negated) so a later rule that triggers on a flank can read the tactical fact separately from the permission to benefit.

**Unsized droids.** Declared tactical flanking is accepted from an authenticated GM without reading size, because the declared path calculates no geometry. A GM's confirmation is not a size override: it never writes or reads a size, never assumes Medium, and never enables another size-dependent mechanic. If a published eligibility requirement genuinely needs size (a controlled `sizeDependent` input; none exists in production today), the resolver returns `UNEVALUABLE` with the reason "size unresolved" when `isActorSizeUnresolved` is true for the attacker, defender or assisting ally. The result records attacker, defender, assisting ally if named, declaration authority, whether positioning was GM-confirmed, `establishedWithoutSizeCalculation`, and any `unresolvedSizeRequirements`.

**Four independent facts** returned by the resolver (the owner's separation): `tacticalFlank` (declared and confirmed), `canBeFlanked` (defender protection), `benefitNegated` (an ability negates the benefit), and `permittedModifiers` (the contributions actually allowed). A negated bonus is not "cannot be flanked", and a later flanking-triggered talent reads these separately.

**Engine** (`resolveAttackBonus`). The dialog still sends a FLANKING-typed declaration marker, but the engine now **discards its numeric value** and builds the contributions from the resolver result: the published Core +2 (melee only), plus any verified replacement source. Both are typed FLANKING, which stacks highestOnly, so a +4 replacement yields +4 in total, never +6, and the +2 row stays in the ledger as suppressed. Withheld contributions stay in the ledger with the reason. `flags.flanking` returns state, source, basis, prevention, negation, replacement and the rule ids involved.

**Provenance.** The resolved flanking object is written once into the attack provenance and read by the damage roll and chat card; nothing recomputes it later.

**Dialog.** The player-visible Flanking checkbox is unchanged. The preview text states one of: not declared, cannot be flanked, benefit negated by Watch Your Back, GM must answer the adjacency question, awaiting GM confirmation, GM-confirmed. The dialog shows no number of its own for the final bonus; the breakdown already comes from the engine.

**GM-only control (new).** Visible only to an authenticated GM, and only when at least one candidate carries Watch Your Back: "Watch Your Back protection for this attack": *not answered / none / protected by <holder>*. Candidates come from **current encounter participants only** (owner ruling): (1) combatants of the active combat, (2) actors represented by tokens on the active scene, (3) participants the GM declares for tokenless combat by dropping or pasting an actor UUID into the control. The world actor collection is never enumerated. Candidates are deduplicated (a linked actor appears once however many tokens it has; an unlinked token uses its own synthetic actor and token identity, never the base actor). Candidate selection is a pure helper outside the protected tree (`scripts/ui/combat/flanking-protection-candidates.js`); the resolver re-verifies that the named holder carries the rule snapshot entry and that the user is a GM. Players never receive the control or the candidate list, and a player's value is ignored, so hidden GM actors are not exposed. The GM's answer applies to that one attack and is not remembered.

**Replacement.** The resolver accepts a list of verified replacement sources (`{sourceId, sourceName, value}`) and the engine adds them as FLANKING contributions. In production nothing supplies this list yet, because the only published replacement (Dirty Tactics) stays deferred; tests use explicit controlled fixtures.

**Granted flank bases.** `basis` is reserved as provenance ('ordinary' today). Per the owner's ruling a considered-flanked basis (Team Effort, Swift Flank) is evaluated only after prevention; tests prove that with fixtures, and no production code sets a basis.

## 3. Protected files (exact)

Protected, changed:
1. `scripts/engine/combat/combat-option-resolver.js` (states, negation, replacement list, `tacticalFlankDeclared`, holder verification).
2. `scripts/engine/combat/combat-roll-math.js` (engine builds the FLANKING contributions from the resolver, ledger rows, `flags.flanking`).
3. `scripts/rolls/roll-config.js` (preview text for the new states, GM-only Watch Your Back control, pass the GM answer through as an attack option).
4. `scripts/combat/rolls/attacks.js` (write the resolved flanking object into the attack provenance; confirm the GM answer reaches `resolveAttackBonus`).

Protected, reviewed and not expected to change: `scripts/combat/rolls/enhanced-rolls.js`, `scripts/engine/combat/full-attack-executor.js` (each attack in a full attack already resolves through `rollAttack`; the test in section 5 proves per-attack resolution).

Not protected: `scripts/ui/combat/flanking-protection-candidates.js` (new), `scripts/engine/execution/rules/rule-enum.js` and `rule-definitions.js` (new rule `NEGATE_ENEMY_FLANKING_BENEFITS`), `scripts/engine/attack-provenance/attack-provenance.js` (new `flanking` field, provenance version unchanged or bumped, see open item 5), `packs/talents.db` (Watch Your Back record gains `abilityMeta.rules: [{type: 'NEGATE_ENEMY_FLANKING_BENEFITS'}]`; the talent pause exception covers exactly this rule and nothing else on the record).

Governance files: four manifest exceptions chained from AMEND-37, ratchet doc section for AMEND-45, `P5C-RATCHET-AMEND-45` in the approved-amendments list of `tests/phase-5c-ratchet-protected-contracts.test.mjs`, regenerated h1 review and architecture snapshot, stock droid certification (only if droid records change; they do not).

Overlap: open wave PRs 1362 and 1382 (Aid Another) and 1363 (AMEND-39) edit `attacks.js` and `combat-roll-math.js`. Build after they merge, or rebase on them.

## 4. What players and GMs will notice

- Players: nothing new to operate. A flank declared against a Watch Your Back protected defender shows "benefit negated" in the dialog, and the attack still proceeds without the +2.
- GMs: a flank declared by the GM gets the +2 unless the defender is protected; against a defender with Watch Your Back protection, the dialog asks one extra question and the +2 is withheld until it is answered.
- Chat card and ledger: new withheld reasons (negated, adjacency not answered), and the resolved flanking state with its source.
- Nobody else sees a change. Other talents are not activated.

## 5. Failing-first test inventory

Marked F = fails on current main, R = regression that already passes and must keep passing. Handoff ids in brackets. All use production paths and real pack records where one exists; replacement and granted-basis cases use explicit fixtures.

Watch Your Back
1. F: defender carries WYB, GM answers "protected by defender": +2 withheld, state `BENEFIT_NEGATED`, ledger row "withheld: ...Watch Your Back", `prevented` false [F-07].
2. F: defender has no talent, GM names an adjacent ally who carries WYB: +2 withheld, source id names the holder [F-07].
3. F: defender carries WYB, GM has not answered: +2 withheld, state `UNEVALUABLE`, attack still proceeds, reason says the GM must answer.
4. F: defender carries WYB, GM answers "none": +2 applies.
5. F: GM names an actor that does not carry the rule: the value is ignored (no protection recorded) [crafted-payload guard].
6. F: a non-GM user's WYB answer is ignored; a player's flank is still `AWAITING_GM_UNAVAILABLE` and gets no +2.
7. F: defender with both `CANNOT_BE_FLANKED` and WYB: state `PREVENTED` (prevention wins); with only WYB: `BENEFIT_NEGATED`; `tacticalFlankDeclared` stays true in both [F-26].
8. F: the GM answer is per attack: two attacks in one full attack with different answers resolve differently [F-28, per-attack].
9. F: the real Watch Your Back pack record, loaded through the ability coordinator, produces the rule in the actor's rule snapshot (like the 1352 coordinator test).

Replacement and engine authority
10. F: a controlled +4 replacement source on a confirmed melee flank totals +4, not +6; the +2 appears as suppressed [F-08].
11. F: the same replacement is 0 when negated, 0 when the defender cannot be flanked, 0 when only player-declared, 0 on a ranged attack [F-02, F-08, F-26].
12. F: a declaration marker carrying a numeric value other than the published one (for example 10) still yields +2: the engine ignores the dialog's number.
13. F: controlled `basis` 'team-effort' and 'swift-flank' fixtures against `CANNOT_BE_FLANKED` yield `PREVENTED` (owner interpretation).

Preview, provenance, entry points
14. F: preview text for each state (prevented, negated, adjacency unanswered, awaiting GM, confirmed) matches the engine's state for the same inputs [F-30].
15. F: the GM-only control is rendered for a GM only, only when a holder exists, and lists only actors that carry the rule.
16. F: the attack message provenance carries the resolved flanking object, and the damage roll and chat card read it without recomputing.
17. F: each real entry point (sheet via SWSERoll, owned weapon, Combat tab handler, action economy binding, full attack, reaction attack) produces exactly one flanking row and no double stacking [F-29].
18. F: a full attack against targets A (protected) and B (not): only B gets +2 [F-28].
19. F: state changed between preview and click: the engine result follows the current state, not the preview [F-30].

Regressions that must keep passing
20. R: 1352 stock creatures and Uncanny Dodge II (`flanking-prevention-published-creatures`) [F-05, F-06].
21. R: 1353 declaration and confirmation cases (`flanking-declaration-confirmation`) [F-01 to F-04].
22. R: ranged and vehicle attacks never get +2; legacy token path inert [F-02, F-29].
23. R: ordinary flank never enables Sneak Attack or Cunning Attack [F-17].
24. R: house-rule `flankingEnabled` off and on leaves the published +2 unchanged; saved legacy half-damage-reduction and AC-penalty values have no effect [F-32].

Owner-required additions (2026-12-30 20:04Z), all failing-first except 31:
25. F: GM-confirmed flank with an unresolved-size droid (attacker or defender) where no size calculation is needed: `CONFIRMED`, +2, `establishedWithoutSizeCalculation` true.
26. F: a controlled `sizeDependent` requirement with an unresolved-size droid: `UNEVALUABLE`, no +2, reason names the unresolved size; the attack proceeds.
27. F: the GM declaration leaves the droid's recorded size untouched (no write, no read-through to Medium).
28. F: Uncanny Dodge II (real record) defeats a GM-confirmed flank: `PREVENTED`.
29. F: a Watch Your Back holder who is a current-combat participant is offered and protects the defender.
30. F: a world actor with Watch Your Back who is not a participant never appears as a candidate (no world-actor enumeration); tokenless GM-declared participant by UUID does appear.
31. R then F: candidate dedupe: two tokens of one linked actor appear once; an unlinked token appears under its synthetic identity, distinct from its base actor.
32. F: candidate list and control are produced for a GM user only; a player user gets none and a crafted player value is ignored.
33. F: unconfirmed Watch Your Back adjudication withholds the +2 and the card says "pending", never "applied".
34. F: no automatic Dirty Tactics: an actor owning the real Dirty Tactics record with a confirmed flank still gets +2, and no replacement source is registered from the record.
35. F: no duplicate modifier between the dialog's marker and the engine's contributions (one FLANKING row applied, one ledger row for the +2).
36. F: the four facts (`tacticalFlank`, `canBeFlanked`, `benefitNegated`, `permittedModifiers`) are returned independently for prevented, negated and ordinary cases.

Not covered by this amendment, kept on the list: F-10 to F-16, F-18 to F-23, F-25 (talent and power activations, paused).

## 6. Open items

1. **Size.** Resolved by the owner on 2026-12-30: declared flanking may proceed for an unsized droid; size-dependent requirements return unresolved. No question remains, except that no production flanking requirement is size-dependent today, so the unresolved path is exercised only by a fixture.
2. **Holder list.** Resolved by the owner: current encounter participants only, with GM-declared tokenless participants.
3. **Unanswered adjacency.** Withholding the +2 and prompting the GM is the conservative default; assuming "not adjacent" would award a bonus without a confirmed fact. Say if you want a different default.
4. **What "adjacent allies" means.** The printed words protect the holder and "any adjacent allies". The draft makes the GM name the holder and does no adjacency check. Whether the allies are adjacent to the holder or to each other is the GM's call at the table.
5. **Provenance field.** Adding the flanking object to attack provenance changes a stored message shape; I would not bump the provenance version if older messages are simply read without the field.
6. **Cantina Brawler pack text** is corrected through the separate data change you named, not here.
