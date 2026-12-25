# Allies, followers, minions, factions and bases

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only. Four areas, kept separate.

## Followers
| Activity | Player | GM |
|---|---|---|
| Manage (open the sheet) | works | works |
| Dismiss, then Rehire | works | works |
| Create | stops at creating the actor (FC-027) | works |
| Equip and buy | Home store works (see Store); Gear tab store can lose checkout (FC-073) | works |
| Assign an existing NPC | not offered | dead (FC-131) |

## Minions
| Activity | Player | GM |
|---|---|---|
| Create (Attract Minion talent) | form opens; Create does nothing and says nothing (FC-027) | actor created |
| Sync, advancement, combat | not tried | not tried |

## Factions
| Activity | Player and GM |
|---|---|
| Add record | works |
| Save notes | works |
| Save name | lost (FC-132) |
| Remove | works |
| Jobs and payouts (GM Datapad) | FC-062, FC-063, FC-097 from phase 3 |

## Bases and organizations
Records only: name, type, location, notes and accommodation tick boxes. No cost, upgrade or mechanical benefit was found. Names cannot be saved (FC-132). The GM's organization record showed no Remove button.

## Not checked
- Beasts, the Intel and Contacts tabs' actions (no controls appeared for this fixture).
- Reputation changes, organization standing.
- Minion and follower level-up.

## Second pass

No new runs. The GM's Intel screen opens with its wizard and filters.

Still open: minion advancement and combat, reputation, ownership changes, Intel and Contacts from the player's side.

## Third pass

- **Minions:** the player who owns one can open it. After the owner went from level 5 to 9, Sync took the minion from 3 to 7 and raised its hit points. Dismiss moves it to Previously Hired. A new minion has no weapon, only an unarmed attack.
- **Faction jobs:** the status buttons do nothing (FC-140). Run directly from Claimed to Paid, the character's standing rises by 5, the faction's own score stays at 0, and an error stops the rest (FC-062). Completing twice does not add twice.

Still open: Intel and Contacts from the player's side; changing who owns a follower; minion combat in a fight.

## Fourth pass

- **Jobs with visible buttons only:** Submit, Approve and Distribute Credits work. A second press on Distribute pays again (FC-063). The manual status buttons fail (FC-140). With a faction, Approve gives the character +5 standing, then errors, and the faction stays at 0 (FC-062). Payment still works after that.
- **Contacts:** a known contact shows on the player's tab, with no buttons.
- **Followers in a fight:** an unarmed attack rolls normally.
- **Changing a follower's owner:** no Unassign or transfer button is shown for a normal follower.

Not settled: Intel released by the test did not appear in the player's locker. The test called the service directly, so this may be its own mistake; phase 3 did open Intel released through the screen.

## Fifth pass

- **Intel:** settled. Written in the GM's wizard and released to the party, it reaches the player: the locker counts 1. The card is not drawn because of FC-026; with that lifted it shows, with Pin, Reviewed, Notes and Archive. The earlier test was mistaken.
