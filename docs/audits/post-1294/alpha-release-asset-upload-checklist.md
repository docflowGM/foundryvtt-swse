# Release asset upload checklist (for 5.0.1 repair and 5.0.2)
Cause of the 5.0.1 mistake: the public `swse.zip` (113,433,786 bytes, SHA-256 ce4cd958...) is a source zip of the repository: the official verifier (`tools/release/verify-installed-packs.mjs`) reports every compiled pack MISSING. The correct asset is the output of `node scripts/build/package-system.js` (85,544,065 bytes for 5.0.1).

## Rules
1. The only valid asset is a zip that was written by `scripts/build/package-system.js` and then passed `node tools/release/verify-installed-packs.mjs <zip>` with exit code 0.
2. Never use GitHub's "Source code (zip)" or a zip made by hand.
3. The name must be exactly `swse.zip` (system.json `download` points to `releases/download/v<version>/swse.zip`).

## Copyable steps (GitHub web UI, replacing a wrong asset)
1. Open https://github.com/docflowGM/foundryvtt-swse/releases/tag/v5.0.1 and choose Edit (pencil).
2. In Assets, delete the existing `swse.zip` (the 113 MB one).
3. Drag in `swse-5.0.1-from-473f8bc6.zip` from the project folder (`/mnt/project-files/post-1294/alpha-audit/`). It uploads under its own name: **rename the local file to `swse.zip` first**, or the download URL will not match.
4. Wait until the upload finishes, then Update release.
5. Check: the asset list shows `swse.zip`, size 85,544,065 bytes.
6. Tell Claude; Claude downloads `https://github.com/docflowGM/foundryvtt-swse/releases/download/v5.0.1/swse.zip` and compares SHA-256 to `1d1259a46a8dd67f509bd9099e7c419b212f1f72d440271ed0ef1499e8449412` and re-runs the pack verifier.
For 5.0.2 the same steps apply with the zip built from the final 5.0.2 commit; its SHA-256 and size will be posted in advance.

## Before the next publish
Run the verifier on the file you are about to attach and on the file the public URL serves after upload. Exit code 0 on both.
