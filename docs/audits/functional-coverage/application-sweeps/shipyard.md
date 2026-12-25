# Shipyard sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only.

Two ship origins were tested separately. Published ships were built the way the release build packs them, with the publication stamp; the raw files in the repository lack it, and a ship copied from them is treated as not published.

## Ways in

| Way in | Result |
|---|---|
| Ship sheet > Customize | The bay is drawn inside the sheet; its buttons do not respond (FC-066) |
| Published ship in that bay | Refused with `VEHICLE_CUSTOMIZATION_CANONICAL_REQUIRES_INSTALLATION_SERVICE` (FC-031) |
| Ship sheet's own systems panel | Refuses every system (FC-079, phase 3) |
| Installation service, run directly | The only route that installed anything on a published ship; there is no screen for it |

## Origin 1: published compendium vehicles (one per compendium)

| Vehicle | Installable of 187 |
|---|---|
| ARC-170 Starfighter | 25 |
| Corellian YT-1300 | 26 |
| Imperial I Star Destroyer | 25 |
| AT-AT walker | 25 |
| Golan VIII station | 25 |
| Aratech 74-Z speeder bike | 0 |

The commonest refusals are stated limits, not defects: 86 entries have no implemented effect, 19 shield and 11 hyperdrive replacements await a ruling, 13 are uncertified, and speeders have no published cost modifier. Airspeeders, tracked, wheeled, hybrid and ground armor compendiums were not sampled.

## Origin 2: ship created through the Store

| Step | Result |
|---|---|
| Store > Vehicles > Create Custom Ship | Opens the design form |
| Submit | Needs the Starship Designer feat, as intended |
| GM approves and funds, then completes | Ship created, 20,000 credits charged, player owns it |
| New ship | Speed 0 (FC-127); sheet shows Reflex 12 while the calculated value is 1 (FC-078) |
| Installation service | Refuses all 70 entries tried: not a published ship |
| Older Shipyard path, run directly | 6 of 10 systems; no screen reaches it (FC-066) |

The design form's Submit button could not be pressed faithfully in the emulator, so the submission was sent to the service directly. The GM's approve and complete steps were also run directly.

## Downstream
No route tried ends with a player clicking through an installation and seeing a ship statistic change. Systems installed by the older path change nothing (FC-126). The installation service's effects were checked in phase 3: sheet Reflex rose, attackers still used the lower value (FC-078).

## Not checked
- Crew stations and weapons after a modification.
- Cancel, retry and reload for the design route.
- A ship the GM creates from the Actor directory.

## Second pass

- **Removing a system on the older path** never works. On a localhost address two tries refunded the full price while the armor stayed (FC-135).
- **The newer service** has an uninstall. The test did not find the right record, so it is not settled.

Still open: that uninstall; crew and weapons after an installation; the five compendiums not sampled. No screen can complete an installation, so a full on-screen run is not possible today.

## Third pass

- **The newer service's uninstall works:** each system comes off once, a second try is refused, the fitted cannon leaves the ship. It pays no refund. Same result at a localhost and a network address.
- **The remaining vehicle compendiums**, one vehicle each. The first four were stopped by a time limit, so their totals can only be higher:

| Vehicle | Installable | Entries tried of 187 |
|---|---|---|
| LAAT/i (airspeeder) | 20 | 143 |
| Basilisk War Droid (hybrid) | 20 | 145 |
| AAT-1 (ground armor) | 20 | 150 |
| Persuader-class (tracked) | 20 | 154 |
| Wheel Bike (wheeled) | 0, no published cost for its size | 187 |

- **Firing an added weapon** needs both ships on a map (FC-142).

Still open: firing with both ships on a map; other crew stations after an installation.

## Fourth pass

Fire Weapon, player and GM for an added weapon, GM for a published one:

| Situation | Added weapon | Published weapon |
|---|---|---|
| No target | Refused | Refused |
| Target, no map | Refused: arc | Refused: distance |
| Map, target ahead | Fires | Fires |
| Map, target behind | Refused, correct for a forward mount | Fires |

Every refusal is followed by a message that the weapon was fired (FC-142).
