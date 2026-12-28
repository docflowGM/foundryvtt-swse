# EQ-1 bounded species repair (owner-authorized 2026-12-28)

Scope: the 44 pack records classified in `/mnt/project-files/post-1294/eq1/` as "malformed `race`" (first word of a registered multi-word species). Only `system.race` (packs) and the matching `Species` (raw `data/heroic.json`, `data/nonheroic.json`, which `npc-template-data-loader.js` displays) were changed. Nothing else on any record changed (test checks). Before/after: `eq1-species-repair-manifest.json`.

Each corrected actor was matched to its printed stat block header (book, same class levels) in the supplied sourcebook text. Applied: 28 pack records (14 actors; 10 Mon Calamari, 3 Yuuzhan Vong, Kel Dor x2, Sorcerer of Rhand x1; counts per record in the manifest).

Effect (FC-024 canary): resolved 1,464 -> 1,486. The 3 Yuuzhan Vong actors (6 records) now report `NO_VERSION_SELECTED` because Yuuzhan Vong is a multi-publication species (SPECIES-RD-001). The name was corrected; no publication/variant was chosen.

## Deferred, left unchanged (16 records; 8 actors x2 packs, source not located or identity ambiguous)
| Actor | Token now | Reason |
|---|---|---|
| Shimrra Jamaane, Supreme Overlord | Yuuzhan | stat block not found in supplied texts |
| Yuuzhan Vong Shaper, Advance Agent; Praetorite Vong Priest | Yuuzhan | stat blocks not found in supplied texts (only narrative mentions) |
| Tusken Raider Scout | Raiders | stat block not found in supplied texts |
| Gamorrean Basher | and | stat block not found; only the record's own imported header ("Medium Gamorrean Soldier 3") |
| Blackhole (Noble 9 / Apprentice 8) | Sorcerer | stat block not found; Unknown Regions narrative only. The Rebellion Era "Blackhole Stormtrooper" is a different entry |
| Guri | Replica | source header reads "Medium Human replica droid"; whether the species is Replica Droid, Human, or both is an identity question, not guessed |
(Count: Yuuzhan 8 records, Tusken 2, Gamorrean 2, Blackhole 2, Guri 2 = 16; Shimrra is one of the 8 Yuuzhan records.)
Raw `data/` twins of these were also left unchanged.

Unchanged by design: 459 intentionally species-less droid/beast/droid-degree records and the 139 other unresolved records.
