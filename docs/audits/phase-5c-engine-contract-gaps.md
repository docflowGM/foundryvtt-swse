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
