# PR #1254 — live Foundry acceptance checklist (owner-run)

Run on **Foundry v13** (primary target); repeat the starred (★) checks on **v14**. Use **Yarek** (Twi'lek Scoundrel 1, Military background) unless noted.

Record each result as PASS / FAIL with a screenshot or console line. When something fails, classify it as **gameplay**, **UI**, **source data** or **environment**.

**Nothing here has been run yet.** Automated tests do not establish any of these results.

## A. Store and identities (highest risk)
1. ★ Console (GM): run the snippet in `docs/audits/store-compendium-identity-investigation-2026-12-22.md` §4.
   - Expected if the root cause is confirmed: `_id` is null/undefined for `weapons-simple` entries, and `isValidId('weapon-war-sword') === false`.
   - Record the result. It decides whether the id migration is needed.
2. ★ Open the Store from the sheet.
   - It opens with no exception or blank screen.
   - The health view lists any unavailable sources by name, with counts.
3. Buy one item from a source reported healthy.
   - Credits drop by the listed price exactly once.
   - The item is on the actor.
   - One ledger entry is written.
4. Try an item from a source reported unreliable.
   - It cannot be bought, with a clear message.
   - No credits move.

## B. Character sheet numbers (Yarek)
5. Ride: total **+4**; breakdown Dex +2, Misc **+2** (Military background, untrained only). Train Ride, then Misc **0** and the total includes training.
6. Fortitude: total **15**; breakdown 10 + level 1 + Con 2, Misc **+2** (Twi'lek, Great Fortitude). Not written into the editable Misc field.
7. Wisdom: base 11, Misc **−2** (species), effective **9**.
8. ★ Click each of the six ability checks.
   - A pre-roll dialog opens in that ability's colour.
   - Cancel → no roll and no chat message.
   - Roll with +2 situational → the total includes it.
9. Abilities tab: **Knack** sits under a **Fortune** tree card (Scoundrel talent tree).
10. Damage Threshold and Speed tooltips: every listed term adds up to the shown total.

## C. Resources and Dark Side
11. Dark Side: boxes **0–9** (Wisdom 9), green → yellow/orange → dark red. Score 0 is visibly distinct from 1.
    - As a player, a click changes the score only if you own the actor.
    - As GM, it always works.
    - Raise Wisdom to 10 → boxes become 0–10.
12. ★ HP gauge.
    - Take 8 damage → segments deplete from the right; colours run red → green by health.
    - Heal 8 → restored.
    - Numeric readout matches.
13. Temp HP: set Temp 5 → a separate cyan shield shows +5.
    - Take 3 damage → shield +2, HP unchanged.
    - Take 4 more → shield gone, HP −2.
14. Force Points gauge: spend 1 → one cell dims and the value drops by 1; +1 restores it. No duplicate HP/FP readouts in the header.
15. With reduced motion on (OS setting), gauge animations are suppressed.

## D. Movement and encumbrance (SPD-RD-001..004)
16. Equip medium armor (e.g. Battle Armor) on a Speed 6 actor → Speed **4**; the tooltip names the armor.
17. Add a heavy load (Str 12: carry ≥ 36 kg).
    - Speed stays **4**: armor and load apply once.
    - The tooltip shows the load as "does not stack".
    - The seven skills (Acrobatics, Climb, Endurance, Initiative, Jump, Stealth, Swim) show **−10**.
    - Reflex keeps its Dex bonus.
18. Add Juggernaut (with armor proficiency) and remove the load → Speed **6**. Re-add the load → Speed **4**.
19. Carry over 72 kg (overloaded).
    - The sheet states 1 square per round as a full-round action.
    - No Run.
    - Reflex loses its Dex bonus.
    - Over 144 kg reads "exceeds carrying capacity".
20. Celegian or Toydarian ("Fly 6 (hover)") with a heavy load → both Fly and Hover show blocked. Unloaded → both available.
21. A species with no printed land speed (if available) with medium armor → its modes are reduced (e.g. "Fly 4 sq (from 6)"); no walk speed appears.

## E. Character creation (fresh Scoundrel)
22. Feat step: Available Only is the default.
    - Echani Training is not available without Martial Arts I.
    - Prerequisites read "Trained in Stealth", not a raw id.
23. Feat suggestions after choosing Scoundrel with Dex 14 / Cha 18: suggestions reflect that build, not just Military Training fallbacks.
    - Change Cha to 10 → suggestions change.
24. Talent step: talent suggestions are non-empty for Scoundrel. List view expands a talent's dependent chain; locked talents can't be selected.
25. Summary.
    - Knowledge reads "Knowledge".
    - Choose Portrait → preview; cancelling creation leaves the actor portrait unchanged; finalizing applies it.
    - Readiness badge, footer and Confirm agree; a blank name does not block.
26. ★ Finalize with starting credits.
    - Credits are awarded exactly once.
    - No "Credit adjustment already in progress" warning.
    - Reopen the sheet: no second award and no settlement warning.
