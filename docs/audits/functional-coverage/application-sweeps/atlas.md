# Atlas sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only.

## Ways in
| Way in | Result |
|---|---|
| Home tile | Never shown, for player or GM (FC-010) |
| Any other button or command | None found |
| Opened directly by the test | Draws for player and GM |

## Behind the missing way in
Set up: the GM recorded a known place with one public and one hidden fact, and a second, hidden place.

| Check | Result |
|---|---|
| Player sees the known place | yes |
| Player sees the hidden place | no |
| GM notes or hidden fact text on the player's screen | none |
| Pin, Reviewed, Attempt | do nothing (FC-133) |

So the data reaches the screen correctly and hidden material stays off it, but no player can open it, and its buttons would not work if they could.

## Not checked
- The GM's side of locations (GM Datapad) beyond the service calls used here.
- Filters, search, links to jobs, intel and factions.
- Whether a player could read hidden records outside the screen; Foundry world settings are readable by clients in general.

## Second pass

- **Only one known place is listed** when there are two. With FC-026 lifted in the test copy both appear, so that defect is the cause.
- **Search** does not narrow the list (FC-133).
- **GM side:** the Locations screen opens with its wizard, library import and filters.

Still open: authoring through the wizard, links to jobs, intel and factions.

## Fifth pass

- **Location wizard:** the GM can create a location, reveal it, make it the party's active place and hide it again. All of it is saved. A parent that does not exist is refused. Create Job and Create Intel prepare a draft.
- **Players** still have no way to open the Atlas (FC-010).
