# Character Sheet sweep

Browser emulator running the real modules. **Nothing here is verified in Foundry.** Audit only.

## Controls pressed

A script pressed one of each visible kind of control on every tab. Anything with no visible effect was then pressed again with a real mouse click, or chosen as a real dropdown value.

| Actor | User | Tabs | Result |
|---|---|---|---|
| Character | player | 8 | No new dead control |
| Droid (player owned) | player | 8 | No new dead control |
| Droid (GM only) | GM | first 4 | No new dead control |
| Follower, minion | player | 6 | No new dead control |
| NPC, nonheroic NPC | GM | 6 | No new dead control |
| NPC owned by a player | player | first 3 | No new dead control |

The first pass flagged Level Up, Store, Settings, rolls, the Force card flip and the skill dropdowns. All of them respond to a real click or selection, so none is reported. Still dead: Talents > Custom Tree without a selected token (FC-074).

The sweep presses one control per kind of action, not every row. It does not cover drag and drop or right click menus.

## Typed fields

| Actor | User | Saved and shown again | Exceptions |
|---|---|---|---|
| Follower | player | all but two | Name box blank (FC-128); credits refused with a message |
| NPC | GM | all but one | Name box blank (FC-128) |
| NPC owned by a player | player | all but two | Name box blank (FC-128); credits refused with a message |

Character, droid and ship fields were covered in phase 3 (FC-107, FC-110, FC-111, FC-113).

## Earlier findings that apply here
FC-002 and FC-024 (weapons cannot be drawn), FC-026 (content dropped from the sheet), FC-095 (simultaneous changes), FC-107 (Biography), FC-112 (regimens), FC-114 (effects doubled after reload).

## Not checked
- A player who does not own the actor.
- Companion or delegated control beyond normal ownership.
- Several requests for a missing file (404) appeared when opening some panels; which file was not identified.

## Second pass

- **A user who may look but not edit:** on Overview, Gear and Combat every attempted change was refused and the actor stayed the same. They still see Add XP and Add Credits boxes, can open Level Up, and can post skill rolls to chat as that character.
- **Species abilities** open a weapon attack instead (FC-136).

Still open: drag and drop between sheets, delegated control, every row instead of one per kind. The code adds no right click menus to the sheet.

## Fourth pass

- **Reset** deletes every item and then fails, for characters and droids (FC-143).

## Fifth pass

- **Dragging things onto the sheet:** compendium weapons and feats are added; a feat with unmet requirements is added with a note. A class gives a level at once (FC-145). An owned item is copied, not moved (FC-146).
- **Right-click menus:** the code adds none to the sheet.
