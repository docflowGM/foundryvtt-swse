# Threats of the Galaxy - Non-droid NPC source census and selected-field closeout

Date: 2026-11-30. Primary authority: scanned *SAGA EDITION - Threats of the Galaxy.pdf*, SHA256 `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`.

## Result

| Measure | Previous checkpoint | Closeout |
|---|---:|---:|
| Threats known non-droid NPCs | 90 | **98** |
| Threats checked selected statblock fields | 71 | **98** |
| Threats selected-field checks pending | 19 | **0** |
| All-books active non-droid NPCs | 550 | **558** |
| All-books selected-field PDF verified | 374 | **401** |
| All-books pending selected-field checks | 176 | **157** |
| Excluded droid NPCs | 154 | **154** |

## Nineteen newly completed printed-field checks

The previous review queue contained 20 false flags, but Lumiya was already source-verified (printed p84). The other **19** were newly checked against scanned printed statblocks. All 19 retained their staged CL, class splits, defenses, HP, damage threshold, BAB and abilities after visual comparison.

| Printed page | NPC |
|---:|---|
| 83 | Fallen Jedi Sith Lord |
| 85 | Darth Bane |
| 86 | Slicer |
| 87 | Zakarisz Ghent |
| 88 | Smuggler |
| 89 | Talon Karrde |
| 90 | Soldier |
| 91 | SpecForce Heavy Weapons Specialist |
| 92 | Soldier Commander |
| 93 | Clone Commander CC-2224 “Cody” |
| 94 | Elite Soldier |
| 95 | SpecForce Elite Soldier |
| 97 | Bothan Spy |
| 99 | Swoop Gang Member |
| 100 | Technician |
| 101 | Trader |
| 102 | Elite Warrior |
| 103 | Mandalorian Supercommando |
| 127 | Varactyl Handler |

## Source-data corrections and consistency

- **Lumiya, Dark Lady of the Sith**: Printed Constitution **12**, but OCR-stage evidence held **42**; synchronized that numerical field to existing printed proof. Also corrected stale `printedMechanicsChecked=false` queue flag. **Not** counted as newly printed verified.
- **Jango Fett**: Restored printed damage threshold **33** from prior certified tranche into staged evidence (previously null).
- **Prior tranche coherence**: Normalized the 12 older print-verified NPCs into the current `selectedPrintFields` and reconciliation structures without claiming they were newly checked.

## Eight omitted class-bearing NPCs promoted to active source catalog

| Printed page | New NPC | CL | Printed class levels | Category |
|---:|---|---:|---|---|
| 21 | Bureaucrat | 1 | Nonheroic 3 | nonheroic |
| 29 | The Reborn | 2 | Nonheroic 6 | nonheroic |
| 30 | Dark Jedi Master | 17 | Jedi 9 / Jedi Knight 5 / Jedi Master 3 | heroic |
| 44 | Jedi Duelist | 13 | Jedi 7 / Jedi Knight 6 | heroic |
| 55 | Mercenary Scout | 3 | Nonheroic 3 / Scout 2 | heroic |
| 82 | Sith Lord | 18 | Noble 7 / Sith Apprentice 8 / Sith Lord 4 | heroic |
| 96 | Spy | 7 | Scoundrel 2 / Scout 5 | heroic |
| 98 | Swoop Gang Leader | 7 | Scoundrel 7 | heroic |

These eight had been omitted from the 550-record OCR-stage source candidate population. Their identity, class composition, challenge levels, and 12 selected numerical fields are now recorded with PDF page and SHA provenance. They have **no inferred canonical UUIDs**, and no falsely certified feats, talent lists, Force powers, equipment, attacks or imports.

## Remaining work and certification boundary

- **Threats of the Galaxy selected-field source verification and known chapter-character index reconciliation: complete (98/98).**
- **Threats full NPC mechanical transcription and certification: NOT complete**. Item identity crosswalk, all feat/talent/Force/equipment/attack instances, runtime imports and combat contract validation remain untested/uncertified.
- **Other books selected-field checks remain**: Legacy Era 73, Force Unleashed 36, Clone Wars 48 (**157 total**).
- **Droids excluded**: 154 unchanged. Beasts and starship/vehicle statblocks are not NPCs. A book-wide assertion beyond the known printed character table of contents and the printed Handler statblock is not made for miscellaneous chapter sidebars.
- **Unresolved KOTOR**: Republic Army Recon Commando printed Untrained 3 / Scout 7 kept import-blocked.
- **Repo / Foundry modifications**: none. This is a local working package only.
