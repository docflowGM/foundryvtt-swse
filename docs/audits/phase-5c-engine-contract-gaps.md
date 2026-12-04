# Phase 5C — Engine contract gaps (append-only register)

Owner directive (2026-12-04, immutable V2 combat contract ratchet §7): when a published feat needs behavior an existing V2 contract cannot
express, the feat workstream documents the gap and **stops that mechanic** until the owner approves the smallest extension to the owning
domain (coordinated with the general architectural workstream). No sentinels, hidden flags, invented predicates or arbitrary constants.
Status of every open entry: `ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED`. Resolutions are appended below the original entry, never
overwritten. Rules questions stay in `swse-rules-decisions-pending.md`; this register is for engine-contract capability only.

## ECG-002 — Point-Blank Shot: typed attack contribution has no sanctioned reader (registered 2026-12-04)
- **Feat / source:** Point-Blank Shot, Core Rulebook (feat entry): +1 attack and +1 damage with ranged attacks against targets within point-blank range.
- **Owning contract:** roll-path modifier reader `collectModifierRollBonuses` (`combat-option-resolver.js`, protected).
- **What the contract can express:** a roll-path attack modifier (`attack` / `attack.bonus`) is applied only when it carries the predicate
  `attack.weapon-matches-selected-choice` (Weapon Focus shape). PBS's attack modifier is not a selected-choice bonus, so the reader skips it. The
  only other reader, the PASSIVE/STATE attack loop in `resolveAttackBonus`, is retired (requires `allowLegacyStateAttackBonus`, set by no shipped
  feat); reviving it is forbidden by ratchet §6.6. Adding the selected-choice predicate would be an invented predicate.
- **Current execution:** the attack +1 is applied once, by the name-keyed `ScopedCombatFeatResolver` branch (feat-side). Result is correct; the
  representation is not typed. The damage +1 is typed and applied by the pool (M1B-1).
- **Smallest proposed extension (for approval, not implemented):** let `collectModifierRollBonuses` read roll-path attack modifiers whose predicates
  are all evaluated by `modifierAppliesToWeaponRoll` (not only the selected-choice shape), emitting them as typed `attackContributions`, after which
  the PBS name-keyed attack fallback is gated exactly like its damage branch. Risk: 102 shipped attack modifiers lack the selected-choice predicate
  (validator report); each would start applying, so this needs a per-feat duplicate-application audit first.
- **Status:** `ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED`. PBS attack stays name-keyed until then; PBS is not certified for attack.

## ECG-001 — Power Attack: attack-option slider bounded by base attack bonus (registered 2026-12-04)
- **Feat / source:** Power Attack, Saga Edition Core Rulebook p.87 (OCR in `reference/sourcebooks`; printed-page confirmation owed). Approved
  ruling (M1 spec §0): the penalty you choose may not exceed your base attack bonus; two-handed scaling, duration and the no-bonus-damage-versus-
  objects/vehicles clause are kept.
- **Owning contract:** `CombatOptionResolver` `ATTACK_OPTION` slider (`combat-option-resolver.js` `hydrateOption`), a protected file.
- **What the contract can express:** a slider maximum is `min(BAB, Number(max ?? maximum ?? 5))`, and when no `max` is declared the resolver
  default `DEFAULT_ATTACK_OPTIONS.powerAttack.max = 5` is merged in. A finite `max` is therefore always a fixed cap.
- **Why no feat-side projection is faithful:** "up to BAB" with no fixed cap needs either (a) a non-numeric `max` (for example `"BAB"`), which
  only works because `Number("BAB")` is `NaN` and the resolver falls back to BAB on a non-finite value — an undocumented sentinel, rejected
  by the ratchet validator; (b) an arbitrary large constant (`99`, as the orphan hook uses), forbidden; or (c) `max: 20` as the highest BAB,
  which is a rules assumption about level caps that the feat workstream may not make. Removing `max` from the pack row does not help: the
  resolver default of 5 is merged in.
- **Existing consumers checked:** `core-attack-option-runtime-patches.js` applies the two-handed and object/vehicle clauses as middleware (baseline
  debt, frozen); it does not touch the slider bound. No other reader understands a BAB bound (`maxBound` is read by nothing).
- **Smallest proposed extension (for approval, not implemented):** in `hydrateOption`, accept a declared numeric-free bound
  `maxBound: "baseAttackBonus"` (sole allowed value) meaning `max = BAB`, and drop the published value 5 from `DEFAULT_ATTACK_OPTIONS.powerAttack`
  so the cap comes only from the feat declaration. Melee Defense keeps its declared `max: 5` (≤ BAB). Regression tests: BAB 12 → 12; BAB 3 → 3;
  Melee Defense BAB 12 → 5; unknown `maxBound` value rejected; no slider anywhere gains an implicit 5. Compatibility: Power Blast (`max 99`) is
  unaffected; the change touches one protected function and one default, so it needs a ratchet baseline update by the general workstream.
- **Executable evidence:** `tests/feat-m1b-power-attack-contract-gap.test.mjs` runs the real resolver: shipped record BAB 12 → 5; no declared max → 5;
  `max: "BAB"` → 12 only via the NaN fallback; `max: 99` → 12; `maxBound` ignored → 5. Layer B rejects the sentinel and `maxBound`.
- **Current behavior (unchanged):** BAB 12 character is offered a slider capped at 5. **Status:** `ENGINE_CONTRACT_GAP — OWNER_APPROVAL_REQUIRED`.
