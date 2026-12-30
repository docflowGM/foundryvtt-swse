# 5.0.1 release smoke test (one page, run in a disposable world)
For Doc. Run on the candidate build in a **new disposable world** with the system, one GM account, Foundry V13. Open the browser console first (F12 > Console, keep it open) and clear it. About 15 minutes. Nothing here has been run by me; I cannot start Foundry. Early use: the ed434380 candidate zip. Repeat on the final build.

Candidate zip: `/mnt/project-files/post-1294/alpha-audit/foundryvtt-swse-5.0.0-main-ed434380.zip` (install steps: `alpha-install-and-fingerprint-2026-12-30.md`).

If any step fails: **do not publish.** Copy the failing step number, the full red console text, a screenshot, and the output of the fingerprint snippet.

| # | Do | Pass looks like | Copy if it fails |
|---|---|---|---|
| 0 | Run the fingerprint snippet from the install document. | Five hashes match the table for the commit you installed. | The table output. |
| 1 | Create the world, launch it as GM. Watch the console while it loads. | Loads to the canvas or sidebar. No line containing `Initialization DEGRADED`. No red errors that mention `swse`, `foundryvtt-swse`, a template, or "Failed to load". | The first 10 red lines. |
| 2 | Console: `game.packs.get('foundryvtt-swse.feats')?.index.size` then `game.packs.get('foundryvtt-swse.droids')?.index.size` then `[...game.packs].filter(p=>p.collection.startsWith('foundryvtt-swse.')).length`. Open Compendiums sidebar, open Feats, Species, Weapons. | Feats and droids give numbers above 0. The count is 68. The three compendiums list entries and open one entry. | The three console values. |
| 3 | Create one Character, one NPC, one Droid, one Vehicle (Actors tab > Create Actor, each type). Open each sheet and click every tab. | All four sheets open. Every tab shows content, none blank. No red console errors. | Actor type, tab name, console text. |
| 4 | Drag one stock droid from the Droids compendium into the world and open it. | Opens. Note whether it shows a size or "Size Unresolved". Both are acceptable; a crash is not. | Droid name, console text. |
| 5 | Give the Character a weapon from the Weapons compendium. Place a token for it and one for the NPC on a scene (or select tokens). Select the Character token, target the NPC, use the weapon's Attack button on the sheet. | An attack roll card appears in chat with a total and a hit or miss against the NPC. No red errors. | Chat card screenshot, console text. |
| 6 | On that chat card press **Apply Damage** once. Note the NPC's HP. Press it a second time. | HP drops once. The second press does not reduce HP again (it refuses or does nothing). | HP before, after first click, after second click, console text. |
| 7 | Open the Character sheet and start Level Up (the Level Up button on the sheet, or the Character Creation entry from the actor directory on a fresh character). | The progression window opens with steps listed (not "No progression steps available"). Close it without finishing; character level unchanged. | Console text, the window text. |
| 8 | Open the Holopad Store from the character sheet (Holopad/Store button). Browse one category. Do not buy. | The Holopad Store opens and lists items. No old standalone store window appears. | Which button, console text. |
| 9 | Check the console once more, and the WP-23 setting: `game.settings.get('foundryvtt-swse','wp23-settlement-chain')`. | No new red errors. The setting prints `false`. | Console text. |

Pass = steps 1 to 9 all pass. Publish only after Doc reports the pass for the final build.
Mark each result "tested by Doc, build <commit>". Offline checks stay OFFLINE_VERIFIED. Only this table makes a smoke result live evidence, and only for the steps it covers.

## What I could check without Foundry (static package check)
On the ed434380 zip: all 1 esmodule, 133 stylesheets, language files and 68 compendium directories named in `system.json` exist; no two paths differ only by letter case; 7,586 JavaScript import specifiers resolve to real files with exact case (the 9 that do not are inside comments and are the same as in v5.0.0); 718 template path strings checked, 12 do not exist (all candidate paths in `partials-auto.js` or comments, same count as v5.0.0); 140 stylesheet `url()`/`@import` targets all exist. I will re-run it on the final zip (scripts: `/mnt/project-files/post-1294/alpha-audit/zip-static-check.py` and `zip-css-check.py`, run with `python3 -I script <unzipped folder>`).
**What this cannot prove:** that Foundry loads or evaluates any file (syntax and top-level errors), that a LevelDB pack opens in Foundry, that computed or dynamic import paths and Handlebars partial names resolve, that hooks and settings register in order, that no V13 API changed behavior, or that any gameplay works. It only removes the commonest startup breakage: a missing or wrongly cased file. The smoke test above is the actual gate.
