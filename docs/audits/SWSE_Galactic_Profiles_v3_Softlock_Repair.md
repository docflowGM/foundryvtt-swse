# Galactic Profiles v3 — Apply soft-lock repair (P0)

Branch `claude/galactic-profile-softlock-repair`. Evidence level: **offline Node only. FOUNDRY_TESTED: 0 of 41.**

## Root cause (verified in source)
`compileProfile()` returned `ok:false` for *any* unresolved authored value, and the review step set `canApply = compiled.ok`.
Choices a player can legally make later (ability-score basis GP-RD-009, a feat/talent V2 will not grant as written, an
unknown skill label, a Force power, a background, a gear item) were therefore treated like genuinely unsupported data, so
Apply was disabled with a generic "currently unavailable" message. Normal failures were never logged (no exception thrown).

## New contract
`compileProfile` now returns `verdict`:

| verdict | meaning | `ok` | Apply |
|---|---|---|---|
| `ready` | everything authored was established through V2 | true | enabled |
| `needsChoices` | valid but incomplete: withheld choices are in `pending[]` and owned by an existing V2 step | true | enabled (verified portion only) |
| `unsupported` | contradiction / missing authority (`blocked[]`) | false | disabled, with a specific reason |

Fatal (stay `blocked[]`): unknown/mismatched subtype, unresolvable class or species, open ruling blocks (beasts),
feat/talent over-entitlement, droid construction failure, any other authored unresolved code.
Recoverable (`pending[]`): `ATTRIBUTE_BASIS_UNRESOLVED`→Attributes, `FEAT_*`→General Feat (nonheroic: starting feats),
`TALENT_*`→Class Talent, `SKILL_*`→Skills, `FORCE_POWER_UNRESOLVED`→Force Powers, `BACKGROUND_UNRESOLVED`→Background,
`ITEM_*`→left out (nothing to complete).

A withheld choice is never granted, never substituted and never guessed; its step is left unlocked and the gap is persisted
in `draftSelections.profileApplication.pending`. The ability array is **not** committed when the basis is unresolved: the
player generates base scores in the ordinary Attributes step and V2 applies species modifiers once. `locks` never include a
step whose choice was withheld. Apply is still explicit, atomic and idempotent (the digest now includes the pending set).

## Data decisions
No authored score arrays were re-labelled. Only `soldier_brawler` has explicit authored evidence (already `base`). The
Duros pair (`scoundrel_knuckledragger` vs `scoundrel_brigand`) conflict, so both stay unresolved and take the player path;
GP-RD-009 remains the owner-authored basis question. GP-RD-005/014/015/016/017 remain open rulings; their profiles now
route those picks to the player instead of blocking.
`noble_duelist` "Weapon Focus (Light Melee)": Weapon Focus's V2 options are derived from the actor's weapon proficiencies
(`weapon_focus`, `prerequisiteDerived`); "Light Melee" is not a V2 weapon group, so this is an unavailable option (GP-RD-015),
not an identity bug. It is withheld and the player picks a legal feat/option. Nothing was mapped by guess.

## Outcome (generated: `SWSE_Galactic_Profiles_v3_Certification_Matrix.md`)
Previously applicable offline: 17 of 41 (24 blocked). Now: 39 of 41 (16 ready, 23 need player choices). Unsupported: `beast-wolf`,
`beast-bear` (GP-RD-001/010: no sourced Wolf/Bear species or beast creation path). All 23 heroic profiles are applicable.

## Diagnostics
`galactic-profile-diagnostics.js`: structured events (`compile.start|ready|needsChoices|unsupported`, `identity.unresolved`,
`apply.attempt|refused|accepted`, `persist.failed`, `navigate`, `eligibility.failed`) with `profileId`, `code`, `path`,
clipped `detail` and a correlation id; verdicts de-duplicated per digest, bounded at 128 keys; debug/info follow SWSE debug
mode; no actor/character names, scores or credits are logged.

## Manual Foundry v13 verification (not yet run)
For each of `jedi_guardian`, `noble_diplomat`, `noble_duelist` (GM, then an authorised player owner):
1. New character → Galactic Profile → choose the profile → Review: Apply is enabled, a blue "Some choices are left for you" panel lists the gaps.
2. Back and Close do not apply it (no draft class). Apply → lands on Attributes (scores NOT pre-filled).
3. Generate legal scores; confirm the species modifier appears once in the summary. Complete the remaining steps (General Feat; Force Training/powers for the Jedi).
4. Finalize. Check the actor: one class item at level 1, each feat/talent once, credits = authored final balance, no Force powers without Force Training.
5. Re-open the session (reload) before finalizing: the application and pending list persist. Switch profile: previous profile-owned picks are replaced, your edits kept.
6. Enable SWSE debug mode and confirm one `compile.needsChoices` line per profile, not one per render.
