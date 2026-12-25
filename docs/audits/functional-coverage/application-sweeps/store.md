# Store sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only.

## One real purchase per category, from each actor's Home store

| Actor | User | Weapons | Armor | Equipment | Droids | Vehicles |
|---|---|---|---|---|---|---|
| Character | player | delivered, 15 cr | delivered, 300 cr | delivered, 5 cr | fails (FC-027, FC-037) | no checkout (FC-041) |
| Droid | player | delivered | delivered | delivered | not tried | not tried |
| Follower | player | delivered | delivered | delivered | not tried | not tried |
| NPC | GM | delivered | delivered | delivered | droid actor created, 550 cr | not tried |
| Second character | GM | delivered | not tried | not tried | droid actor created, 550 cr | not tried |

Each delivered item was checked as present on the actor with the right credits taken. Whether it then works in play depends on other findings; weapons cannot be drawn by players (FC-002).

## Follower Gear tab (your report)

| Screen | 1 item | 3 items | 6 items |
|---|---|---|---|
| 1920 x 1080 | reachable | reachable | reachable |
| 1366 x 768 | reachable | reachable | **off screen** |

The older window opens 600 wide and 9,342 tall with no scrollbar. Its Proceed to Checkout button sits at 515, 698 and 973 pixels down with 1, 3 and 6 items. This is FC-073. The follower's Home store does not use this window and completes. A Foundry check is still needed.

## Other routes (from phases 1 to 3)
- Selling: the request never reaches the GM for a player (FC-025, FC-039).
- GM store screen: crashes after the first transaction (FC-038, FC-064).
- Store with no actor: checkout refuses (FC-049). Vehicle ammunition: the older window, recorded owner only (FC-042).
- Character creation: the Visit Store step is no longer shown.
- A failed transaction is not fully restored on a local host (FC-070); a lost connection leaves sales half done (FC-106).

## Not checked
- Every item in each category, used or restricted goods, discounts and stock limits (FC-101 covers limited stock).
- Buying vehicles from an actor other than a character.
- Buying from a second client at the same moment beyond phase 3.

## Second pass

- **Two clients, one cart, at the same moment:** charged and delivered once; the second is refused.
- **Custom droid, by the player:** the request is refused on the player's client, so the GM never sees it (FC-025).
- **Custom droid, by the GM:** quoted at 200, approved, charged once, created and owned by the player. The builder screen itself was not completed; the request was sent directly.

Still open: used and restricted goods, discounts, one actor paying for another. No restricted goods were found on the first screen.

## Third pass

- **GM markup works:** at 50% a 15 credit club is shown and charged at 23.
- **A grenade launcher** was bought by a player without any approval step. Whether it should need one depends on the store policy, which was not examined.

Still open: used goods, the approval policy by legality, discounts, one actor paying for another.

## Fourth pass

- **Discount and category markup work:** 15 credits becomes 12 at 20% off, and 30 at +100% on weapons.
- **Approval:** an item the GM marked as needing approval is added with a note, then the player's checkout fails and the GM gets no request (FC-025). The 5,000 credit threshold applies only after a separate world setting is switched on.
- **Used goods** exist only for vehicles, which cannot be bought (FC-041).
- **One actor paying for another:** no control for it was found; the open sheet's actor always pays.
