# Feat species, trait, size and droid prerequisites (2026-12-22)

Report: a Twi'lek Scoundrel without Rage or Shapeshift was offered Dreadful Rage and Metamorph.

## Cause
Both feats have the right prerequisite text, but their `prerequisitesStructured` holds only part of it (Dreadful Rage: BAB +1; Metamorph:
Constitution 13 and trained Deception). The generator of `data/generated/canonical-prerequisite-index.json` compared ability scores, BAB, feats,
talents and trained skills, never species, traits or droid chassis, so it certified both as `COMPILED`. `PrerequisiteChecker` evaluates a `COMPILED`
entry from its structure and does not read the text, so the species clause was never tested anywhere: list, card, suggestions or finalization.

The generator now refuses `COMPILED` to any structure that leaves out a clause of its own text. The runtime then evaluates the full text.

## Records that were missing a clause
| Feat | Clause that was not enforced |
|---|---|
| Dreadful Rage | Rage species trait |
| Metamorph | Shapeshift species trait |
| Logic Upgrade: Tactician | Droid (the separate droid gate already blocked it) |
| Careful Shot | Point-Blank Shot |
| Critical Strike | Weapon Focus |

Talents with the same gap: Visionary Attack, Visionary Defense, Psychometry, Visions (Farseeing), Move Massive Object (Move Object), Suppress Force
(Mind Trick), Extended Critical Range (rifles) (proficiency).

## Other defects in the same 41 feats
| Feats | Defect | Now |
|---|---|---|
| Ion Shielding | both alternatives were unread text, so the ability scores were not tested; and droids were always refused because of the cyborg's Constitution clause | each alternative is tested |
| Shield Surge | a droid did not need Mechanics | needed by both |
| Tool Frenzy, Slammer | minimum size ignored | enforced |
| Powerful Charge | size and BAB +1 ignored | enforced |

The other species, trait and droid feats already had working predicates.

## Ownership
`actorHasSpeciesTrait` reads the entitlement written when a species is applied (`speciesTraitIds`, `speciesTraits`).
- Empty, revoked or suppressed records do not count. An inactive trait does.
- A species being chosen in the draft replaces the actor's previous one, for traits, named species and size.
- A trait granted by the GM counts, as does the RageEngine unlock when the species did not write it.
- An actor older than these records is read from its canonical species record.

Finalization blocks on a missing species, trait or droid chassis even if the feat document cannot be loaded.

## Not changed
- Elder's Knowledge: its two "Skill Focus (Knowledge (...))" alternatives are not parsed, so it has no enforced prerequisite.
- Riflemaster, Sport Hunter ("Proficient with weapon used"), Dreadful Countenance ("Member of The Sith") and Unleashed (Destiny, GM approval) stay
  advisory for the table.
- `prerequisitesStructured` in the feat records is still incomplete; it is no longer trusted where it is.
- Characters who already took one of these feats are not changed.
