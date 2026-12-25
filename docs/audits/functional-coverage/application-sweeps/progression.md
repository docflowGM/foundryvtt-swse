# Progression sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only. A script clicked through each wizard; where it could not work a control, the control was clicked by hand in a follow up run.

## Character creation

| Type | User | Outcome |
|---|---|---|
| Heroic | player | Completes: level 1 Jedi with feats, talent, lightsaber, 32 hit points, trained skills |
| Droid | player | Stops at Droid Systems, "Unresolved component quote" (FC-051) |
| NPC | GM | Every step accepts, then Finish refuses: actor type mismatch, nothing saved (FC-052) |
| Follower | GM completes; player cannot create the actor (FC-027) | from phase 3 and the Allies sweep |

## Level-up

| Type | User | Outcome |
|---|---|---|
| Heroic, 5 to 6 | player | Completes: Jedi 6, hit points 50 to 58, talent and feat added |
| Droid, 3 to 4 | player | Completes: ability increases applied, a new class added, hit points 18 to 22 |
| NPC | GM | Cannot start: both choices in the window do nothing (FC-072) |
| Follower | player and GM | Completes from Allies: recalculated from the owner's level (5 to 8), no choices |

The follower's hit points went from 20 to 18 on recalculation. The 20 was set by the test, so this is not reported.

## Multiclass and prestige

| Transition | Outcome |
|---|---|
| Jedi 5 to Jedi 5 / Soldier 1 | Completes: class, two feats and a talent added |
| Droid Scout 3 to Scout 3 / Noble 1 | Completes |
| Jedi 7 to Jedi 7 / Jedi Knight 1 | Completes |

## Using what was gained
Presence on the actor was checked, not use in play. Known limits apply: a new lightsaber cannot be drawn by a player (FC-002), and several talents and implants do nothing (lower priority for now, per the owner).

## Related earlier findings
FC-072, FC-080 (Near-Human), FC-096 (level-up draft lost), FC-099 (targeted step launches freeze the sheet), FC-100, FC-102, FC-106.

## Not checked
- A second level in a prestige class.
- Cancel, resume and duplicate grants in this sweep (phase 3 results stand).
- Prerequisite refusals: illegal choices were not attempted.
- Followers with choices at level-up, NPC statblock advancement, droid multiclass into prestige.

## Second pass

- **Second prestige level:** Jedi 7 / Jedi Knight 1 to Jedi Knight 2 completes.
- **Unmet requirements:** prestige classes the character does not qualify for are hidden, or shown locked with the reason, and cannot be chosen.
- **A new character in use:** a fresh Jedi rolls a skill. Its lightsaber cannot attack yet (FC-002).

Still open: illegal feat and talent picks; using each new grant.

## Third pass

- **Class levels count in play:** adding Soldier, Jedi Knight or Noble changes defenses, attack and all skills as expected from level and the better class bonus.
- **Feats:** all 353 were added and compared for doubled rules. Two give double (FC-141).
- **Improved Defenses and Martial Arts I** change defenses. Toughness changed no hit points when added on its own; level-up was not used for that check.

Still open: illegal feat and talent picks; talents compared the same way.

## Fourth pass

- **Talents:** all 1,187 were added and compared; none doubles. Force Boon's doubling reaches real play: 14 Force Points instead of 11 after the next level (FC-141).

## Fifth pass

- **Illegal feats:** level-up does not list a feat the character cannot take; Triple Attack could not be found by searching.
- **Illegal talents:** they are listed with the missing requirement and a disabled button.
- **Doubled feats:** Improved Damage Threshold and Force Boon chosen in level-up are stored with their rule twice (FC-141).

Still open: those two feats chosen in character creation.
