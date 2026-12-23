# Background replacement: what is reconciled and what is not

Investigation of 2026-12-22 (owner direction, after PR #1285). Offline evidence only; nothing here is `FOUNDRY_TESTED`.

**Route.** A finished character changes background by dropping a Background item on the sheet, which runs the single Background step and
`ProgressionFinalizer._compileSingleStepBackgroundSet`. The step needs at least one background, so there is no route that removes a background
and leaves none.

**Cause.** `applyCanonicalBackgroundsToActor` wrote a field only when the new background had a value for it, and Foundry merges object fields on
update. Whatever the new background did not mention stayed.

| State | Before | Now | Proof of ownership |
|---|---|---|---|
| Flat bonuses (Enslaved +2 Grapple) | Kept after any change; `ModifierEngine` still applied it | Withdrawn | Background-only flag |
| Event ability record (Conspiracy) | Kept; nothing reads it at run time | Withdrawn | Background-only flag |
| Occupation +2 on untrained checks | Withdrawn since PR #1285 | Same | Background-only flag |
| Class skills | Withdrawn unless another recorded source grants them | Same, and kept when the character has a class but no recorded source | `system.progression.classSkillSources` |
| Homeworld language | Never saved: the finalizer read a field no record has | Saved at creation and on a change; withdrawn on a change if only the homeworld added it | New flag `backgroundGrantedLanguages` |
| Occupation, homeworld and event labels | Kept after a change of category | Cleared only while the label still names the old background | Previous background ledger |

**Authority.** `BackgroundGrantLedgerBuilder` stays the one source for what a background grants. `ProgressionContentAuthority` now reads homeworld
languages from it, as the Languages step already did. `background-reconciliation.js` holds the pure withdrawal rules.

**Existing characters.** Nothing runs at startup, on render or on level-up. A saved character changes only when a background is applied to it.

## Remaining risks

1. **Characters saved before this change** have no language record. A homeworld language found on one is never removed, because it cannot be told
   apart from a chosen language. Homeworld languages missing from saved characters are not added either, unless the background is applied again.
2. **Training** in a skill that was a class skill only through the old background is kept, by ruling `BG-RQ-003`. During creation the finalizer
   refuses an illegal trained pick instead. That re-check does not cover nonheroic or beast creation, or the consolidated Athletics skill.
3. **Leftovers already saved** by an earlier background change: bonuses and ability records clear on the next change. A label clears only if it names
   the background being replaced, so an older leftover label has to be cleared by hand.
4. **A language added by hand** that the homeworld had already added has one entry, so it leaves with the homeworld.
5. **Ten homeworld languages are not in the languages compendium** (for example Skel, Mustafarian, Ancient Muun). They are saved by name.
6. **Exiled's conditional Skill Focus** is not applied by any background route, so there is nothing to withdraw. It is a missing effect.
