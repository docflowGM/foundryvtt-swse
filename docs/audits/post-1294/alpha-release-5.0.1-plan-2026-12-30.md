# Release 5.0.1 plan (DRAFT, nothing published)
Prepared 2026-12-30 for Doc's decision. No release, tag or system.json change has been made. The version/download change is stored as a patch next to this file (`alpha-release-5.0.1-system-json.patch`, checked with `git apply --check` on main ed434380); it was not opened as its own PR because this thread may only push its own branch. Planning can apply it.

## Does anything migrate world data on first load? (v5.0.0 to main)
I searched all added lines in `scripts/` and `index.js` for migrations and `settings.set` writes. Found one automatic data rewrite:
- `RolloutSettings.migrateRetiredRolloutMode` (WP-05, #1296): on startup a stored `progression-rollout-mode` of `gm-opt-in` or `legacy-fallback` is rewritten to the default. It writes a world setting once, logs `[RolloutSettings] Migrated retired rollout mode`, and skips on error.
Other changes are behavioral, not rewrites: actors are re-prepared with `reset()` instead of `prepareData()` (in memory only, FC-114); hidden house-rule settings keep their saved values; the WP-23 journal and flags are written only when the gate is on (it is off). Nothing I found rewrites actors or items at load. I did not run Foundry, so this is a source search, not proof.
**Consequence for going back:** code rollback alone is safe for load-time data, but play itself writes new data (damage receipts, job and payout records, droid ledgers, recorded size overrides). A clean return to 5.0.0 behavior needs the world backup taken before the first launch. Keep that backup.

## What the release notes must warn a GM about
1. Not live-tested: every repair is offline-verified; none has been demonstrated in Foundry V13.
2. A world that saved **autoRemoveOnRest as on** will now remove temporary effects on rests again (#1375).
3. 76 dead house rules are hidden from the settings screens; their saved values and defaults are kept (#1351). Flanking variants Half DR and +1 AC choices are retired.
4. Reset is disabled/contained, not fixed (FC-143). Do not look for it on real characters.
5. Job payouts can still repeat on the legacy path (FC-063 partial). The WP-23 settlement setting `wp23-settlement-chain` must stay OFF in a live campaign until the PX probes pass.
6. Players still cannot draw, stow or ready weapons themselves, and player requests do not reach the GM (FC-002, FC-025, WP-41 not built). The GM does these.
7. 23 stock droids have no recorded size. They show "Size Unresolved" and size-dependent operations refuse; nothing defaults to Medium. Unsized wielders' two-handed Strength goes to the GM (#1360, #1364).
8. Droid and NPC data changed in the packs (droid sizes, beasts, heroic, nonheroic, npc). Compendium content updates; actors already imported into a world do not change.
9. Retired windows: the old Store and older Shipyard entry points now open the Holopad Store and shipyard route. A macro that opened the old windows by class name may break.
10. Class drag onto a sheet opens Level Up and never grants a level. Second Wind works on the character's own turn in combat only.
11. Flanking is declared, GM-confirmed, and protected defenders are never flanked. Watch Your Back and the expanded resolver (AMEND-45) are not included.
12. Shields (#1347, #1363) and Aid Another attack side (#1362, #1382) are not included unless the final commit list says otherwise.
13. A stored rollout mode of gm-opt-in/legacy-fallback is rewritten to the default on first load.
14. Back up the system and world folders before updating; restore both to go back.

## Exact publish order (nobody is offered an update before the zip exists)
Foundry reads `system.json` on `main` (the manifest URL). The moment a `main` manifest says 5.0.1 with a download link that 404s, every GM sees a broken update. The zip also must contain the 5.0.1 `system.json`, or Foundry will keep offering the update after installing.
1. Planning names the final commit F. Freeze merges until step 7.
2. Create a branch from F with the patch applied (version 5.0.1, download v5.0.1). Do not merge it.
3. From that branch run `npm ci --prefix tools/release && node scripts/build/package-system.js`. Rename the output `swse.zip`. Run `node tools/release/verify-installed-packs.mjs swse.zip`.
4. Regenerate the fingerprint hash table from that exact tree (system.json will differ from the earlier table).
5. Create a GitHub **draft** release `v5.0.1` targeting the branch head, attach `swse.zip`, then publish it. Check that `https://github.com/docflowGM/foundryvtt-swse/releases/download/v5.0.1/swse.zip` downloads and is the verified file (size and SHA-256).
6. Only now merge the branch (system.json bump) into `main`. Foundry will then show the update.
7. Install on the server (self-hosted: replace folder from the zip; hosted: update button or provider upload), hard-refresh, run the fingerprint, record the result.
8. Roll back: restore the backed-up system and world folders. Do not delete the release; if 5.0.1 is bad, publish 5.0.2 rather than editing 5.0.1.
Needs Doc's explicit go-ahead: steps 5 and 6 are public. Releases and tags are outward-facing and hard to retract cleanly.
