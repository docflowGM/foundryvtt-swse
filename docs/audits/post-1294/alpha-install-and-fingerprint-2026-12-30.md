# Installing a given main commit for the alpha game, and proving what is installed
Date 2026-12-30. Read-only investigation; no gameplay code changed. Build tested: main **ed434380** (hashes below are for that commit and must be regenerated for the final commit).

## What I found
1. **The manifest serves the old zip.** `system.json` `download` is `.../releases/download/v5.0.0/swse.zip`. That asset was published 2026-12-23 and is built from tag v5.0.0 (b5067ef6, 2026-12-22). Main is **625 commits ahead**: every post-1294 repair (all 54 offline-resolved rows) is missing from it. Installing or "updating" through Foundry's manifest URL therefore gives the stale build.
2. **Foundry will not offer an update.** `system.json` `version` is 5.0.0 on the tag and on main, so the version-compare finds nothing newer. The `manifest` URL tracks `main`, so only the manifest text is current, never the code.
3. **A plain git checkout is not runnable** (repo `docs/INSTALL_AND_UPDATE.md`): `system.json` declares 68 LevelDB compendiums but git holds only `packs/*.db` sources. Without compiling them, packs such as feats are missing and startup says `Initialization DEGRADED`.
4. **A code-only overlay is not enough.** Between v5.0.0 and main, `packs/beasts.db`, `droids.db`, `heroic.db`, `nonheroic.db`, `npc.db` and `system.json` (a new stylesheet) changed. The droid sizes (171 of 194 stock droids) and NPC data live in those packs. The full package is needed.
5. **The packager works on main.** I ran `npm ci --prefix tools/release` and `node scripts/build/package-system.js` on ed434380: 68 packs, 6,290 documents verified, zip verified, 85.5 MB. The zip has `system.json` at its root, as Foundry needs. Copy: `/mnt/project-files/post-1294/alpha-audit/foundryvtt-swse-5.0.0-main-ed434380.zip`. I did not publish a GitHub release (outward-facing; Doc's call) and have not installed it in Foundry.

## Install steps (self-hosted, Foundry closed)
1. Close Foundry (LevelDB stores are locked while it runs).
2. Back up **both** `<FoundryData>/Data/systems/foundryvtt-swse` and `<FoundryData>/Data/worlds/<world>` (copy the folders; keep the dated copies).
3. Replace the system folder with the zip contents: delete or rename the old `foundryvtt-swse` folder, create it again, unzip the build into it so `system.json` sits directly inside it.
4. Start Foundry, open the world, hard-refresh each browser (Ctrl+Shift+R) so cached scripts and styles reload.
5. Run the fingerprint check below. Console must not show `Initialization DEGRADED`.
6. Roll back: close Foundry, restore the two backed-up folders, restart.
Alternative (git on the server): `git fetch origin && git checkout <commit>`, then with Foundry closed `npm ci --prefix tools/release && node tools/release/build-packs.mjs --out . && node tools/release/verify-installed-packs.mjs .`. Repeat the build after every checkout.

## Hosted servers
I could not verify how a hosted provider accepts a custom build, and I will not guess. The requirement is the same: the provider must let you replace `Data/systems/foundryvtt-swse` with the contents of the zip (file manager, SFTP or a custom manifest/download URL). If it only installs from the manifest URL, you get the stale v5.0.0 zip and the plan is: test only what the v5.0.0 build contains, which is none of the post-1294 repairs. A custom download URL needs a published release asset, which needs Doc's approval (see below).

## Making Foundry offer the build as an update (needs Doc's decision)
Publish the verified zip as a new GitHub release (e.g. v5.0.1) and bump `version` and `download` in `system.json` (an unprotected PR for the planning thread). Then manifest installs and Update buttons would deliver main. I have not done any of this.

## Fingerprint (no code change)
Shipped files are byte-identical to the repo, so SHA-256 of marker files identifies the build. Run in the GM browser console; compare the first 16 hex characters with the table.
```js
const base='/systems/foundryvtt-swse/';
const h=async p=>{const b=await (await fetch(base+p,{cache:'no-store'})).arrayBuffer();
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16)};
const files=['system.json','index.js','scripts/domain/droids/droid-size-rules.js','scripts/engine/combat/starship/enhanced-pilot.js','scripts/engine/store/settlement/foundry-adapters.js'];
console.table(Object.fromEntries(await Promise.all(files.map(async f=>[f,await h(f).catch(e=>'MISSING '+e.message)]))));
```
Expected for main ed434380:
| File | SHA-256 (first 16) |
|---|---|
| system.json | 3d39f4e9373fd114 |
| index.js | b17d09b7c6861713 |
| scripts/domain/droids/droid-size-rules.js | 29906c77c6d3eeb9 |
| scripts/engine/combat/starship/enhanced-pilot.js | d289bdde49dd82a4 |
| scripts/engine/store/settlement/foundry-adapters.js | 856524967d3abbcb |
A mismatch on a file means that file differs from this commit (older or newer). `MISSING` means the install predates the file. The earlier T0 checks in the alpha report remain a fallback. If a P0 repair merges after ed434380, these hashes change and I will regenerate the table from the final commit and rebuild the zip.

## Smallest build stamp (proposal, not created)
Hashing needs no PR. If Doc wants a human-readable stamp, the smallest unprotected change is one JSON file inside an included directory (the packager ships only `PACKAGE_INCLUDE`; repo root files and `docs/`/`tools/` do not ship), listing the PR numbers and parent commit it includes, read with `fetch`. It can only name the commit before itself, so the hash table is the stronger proof. I did not open this PR.
