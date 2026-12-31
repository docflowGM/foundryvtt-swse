# Publishing 5.0.2 (click steps; nothing here has been run)
Prerequisite: planning has pushed branch `release-5.0.2` (name may differ) = final commit F plus the system.json bump (`alpha-release-5.0.2-system-json.patch`: version 5.0.2, download .../v5.0.2/swse.zip) and has NOT merged it. Doc has smoke-tested the build of F. Use the Actions workflow only; do not upload a zip by hand and do not use "Source code (zip)".
Let BR = the branch name and SHA = its head commit (shown on the branch page).

1. **Create the release.** GitHub repo > Releases > Draft a new release. Choose a tag: type `v5.0.2` > "Create new tag: v5.0.2 on publish". Target: BR (not main). Title `SWSE 5.0.2`. Paste notes (copy 5.0.1's notes and update the P0 list). Do not attach files. Publish release. (Foundry does not see it yet: main's manifest still says 5.0.1.)
2. **Run the workflow.** Actions > "Package release zip (manual)" > Run workflow. Use workflow from: main. tag = `v5.0.2`. source_ref = SHA (the full commit id of BR). attach = ticked. replace_existing = **not** ticked. Run.
3. **Wait for green.** The run page summary shows "Verified swse.zip" with its size and SHA-256, the source commit (must equal SHA), and "Public download SHA-256 ... (built ...)" with equal values. Any red step: stop, do nothing else, tell Claude.
4. **Tell Claude** "5.0.2 workflow green". Claude downloads the public URL, compares SHA-256, runs the pack check. 
5. **Merge the bump.** Only after step 4, merge BR into main with a merge commit (planning or Doc). Main's manifest now says 5.0.2 and the download exists.
6. **Update Foundry.** Close the world, back up `Data/systems/foundryvtt-swse` and the world folder, then Setup > Game Systems > Star Wars Saga Edition > Update (it should show 5.0.2). Reload with Ctrl+Shift+R. Run the fingerprint check; hashes for the final commit are posted by Claude.
7. **Rollback.** Restore the two backed-up folders. 5.0.1 and 5.0.0 releases stay available; never edit a published release, publish 5.0.3 instead.

If the workflow fails at the version check, system.json on BR does not say 5.0.2 or its download does not point at v5.0.2/swse.zip.
