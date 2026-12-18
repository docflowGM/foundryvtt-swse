# Proposed Phase 5C amendment — attacks consume the defender's declared cover / prone

**Status:** SUPERSEDED BY DRAFT AMENDMENT P5C-RATCHET-AMEND-21. See the certification record for the corrected implementation and owner-review gate. The original proposed patch is retained as historical evidence.

## Verified gap
`scripts/combat/rolls/attacks.js` (`getTargetDefense`, `resolveTargetContext`) never reads the defender's declared `combatStatus`
(cover / prone). Only Command Cover, `existingCoverBonus`/`targetContext.coverBonus` and contextual bonuses are applied. The Combat tab
therefore can show Reflex 22 (Improved Cover) while an incoming attack is resolved against 12. The only consumer of the flag outside the
sheet is the grapple system (which *sets* prone).

## Proposed change (see `combat-declared-status-attack-consumption.patch`)
- New `declaredTargetStatusFor(target, options, ctx)` delegating to `CombatStatusResolver.resolveTargetDefense` (no new calculator).
- `getTargetDefense` / `resolveTargetContext`: cover = `max(commandCover, ordinaryCover, declaredCover)` (cover never stacks); prone applied once
  (+5 vs ranged / −5 vs melee from the real weapon/attack type); cover suppression still zeroes cover but not prone.
- `rollAttack`: Total Cover blocks an ordinary attack **before any cost is spent**, unless `overrideTotalCover` / `gmOverrideTotalCover` / a
  cover-suppressing context.
- Fighting Defensively / Full Defense are intentionally NOT read from the flag: their Reflex bonus already reaches derived Reflex via the active
  effect (`reflexDodgeBonus`), so reading the flag again would double-apply. (Open question: the Combat-tab chips add +2/+5 on top of base for
  these modes — verify whether base already includes the effect before relying on that figure.)
- Two pinned source-pattern assertions in `tests/class-command-cover.test.mjs` change intentionally (import list; suppression early-return now keeps prone).

## To adopt
Owner records an amendment (P5C-RATCHET-AMEND-xx), applies the patch, updates the manifest hash, and un-skips `tests/combat-declared-status-attack-resolution.test.mjs` (it auto-activates once `declaredTargetStatusFor` is exported).
