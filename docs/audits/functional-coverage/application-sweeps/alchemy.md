# Alchemy sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only. The test character was given every alchemy talent and 20 Force Points.

## Ways in
| Way in | Result |
|---|---|
| Force tab > Alchemy Workbench, character, player and GM | Opens |
| Talent cards and combat actions | Not tried in this sweep |
| NPC, follower, droid sheets | Their tabs include no Force tab, so no way in was found |

## Every working, player and GM

| Working | Result |
|---|---|
| Force Talisman, Greater Force Talisman | Refused: no certified Force Point rule (FP-RD-003) |
| Dark Side Talisman, Greater, Sith Talisman | Refused the same way |
| Focused and Greater Focused Force Talisman | Locked for this character |
| Create Sith Weapon | Project recorded; never completable (FC-129) |
| Create Sith Amulet, Sith Armor | Locked for this character; not tried |
| Cause Mutation | Project recorded once the approval box is ticked, by player or GM (FC-130) |
| Sith Alchemy Specialist | Locked without a finished Sith item |
| Rapid Alchemy | Records an active working; its effect in play was not traced |
| Sith Weapon Surge | Locked without a Sith weapon |

## Outcome
No working tried ends with an item or bonus that changes play. The refusals are deliberate and follow the project's own rule FP-RD-003: extending the Force Point contract table is an owner decision. The message shown to the player ends with that internal code.

## Not checked
- Why the locked workings are locked, beyond the on-screen state.
- Rapid Alchemy's effect on the next working, and cancelling a project after reload.
- Correction: duplicate projects first seen here were put down to the emulator, whose confirmation windows stay open. That was only part of it. The window also runs one click many times (FC-138).

## Second pass

- **Melee weapon targets** include armor, shields and medpacs (FC-137).
- **One click runs many times**, doubling with every redraw (FC-138).
- **Rapid Alchemy** on a vibroblade leaves the attack unchanged (FC-139).
- **GM approval for Cause Mutation** is not checked by the service either (FC-130).
- **Why workings are locked** (at level 12 with every talent). These are rules restrictions, and the screen names each one:

| Working | Needs |
|---|---|
| Focused, Greater Focused Talisman | An active Force Talisman, which nobody can create today (FP-RD-003) |
| Sith Amulet | 25,000 credits |
| Sith Armor | Battle armor |
| Specialist | A finished Sith object, impossible today (FC-129) |
| Sith Weapon Surge | A finished Sith weapon, impossible today (FC-129) |

Still open: Sith Amulet and Sith Armor with their requirements met; cancelling after a reload.

## Third pass

- **Sith Amulet and Sith Armor** can be started once their requirements are met. Both record a project saved as not completable (FC-129). No credits are taken at that point.

Still open: cancelling after a reload.
