# PR #1194 clean feat-only boundary plan (2026-12-10)

**Status:** verified locally; nothing pushed. PR #1194 history is unchanged (no rewrite, no force-push, branch not deleted, PR not merged).

## Findings
- 37 commits are ahead of `origin/main`: 33 feat/governance commits, 2 NPC-audit checkpoints (`771f7ed36`, `0655a93c9`, touching only `docs/audits/npc-reconstruction/checkpoints/...`), and 2 merge commits (`9938a0ff8`, `049e46ff3`) that merged those NPC checkpoints from the remote copy of the assigned branch.
- No feat commit touches any path an NPC commit touches (checked file by file), and no feat file imports from `docs/audits/npc-reconstruction/`. The feat work does not depend on the NPC commits.
- Trial (local scratch worktree, deleted afterwards): the 33 non-merge, non-NPC commits cherry-picked in order onto current `origin/main` with `-x` applied with **no conflicts**. The resulting tree is identical to the PR head tree for every path outside `docs/audits/npc-reconstruction/`.
- The trial branch exists only locally (`local/feat-only-1194-trial`); the container is ephemeral, so the mapping below is recorded here.

## Recommended procedure (needs owner go-ahead because it publishes a new branch)
1. Create `claude/feat-workstream-1-clean` from the current `origin/main`.
2. Cherry-pick, in order with `-x`, the 33 original commits listed below, then any later feat commits.
3. Verify `git diff <clean-head> <PR-head> -- . ':!docs/audits/npc-reconstruction'` is empty, run the rolling suite and validators, push, and open a replacement draft PR that references #1194.
4. Leave #1194 open as the historical record (with the NPC rider the owner authorized) until the owner decides.

## Mapping (original commit -> trial commit; trial SHAs are not durable, the `-x` trailer in each trial commit names the original)
| Original | Trial | Subject |
|---|---|---|
| `21e7bdd39` | `27e0cf249` | Feat workstream 1 (skills) — skill reroll family: Conditioning trained gate, Nikto Surviva |
| `752156b12` | `451d4fd7c` | Skill rerolls: only allowlisted circumstances are player-declarable; negative tests |
| `d75fef80f` | `d077c5e6c` | Feat workstream 1 (skills): team-feat Aid Another input (ECG-011), rules register, standin |
| `4d99cbb03` | `9bf58e02c` | Feat workstream 1 (skills): team-feat secondary clauses — Wary Sentries Take 10 verified,  |
| `fe1aef8ae` | `62bdbf3df` | Verify Skill Focus through DerivedCalculator; record team-feat movement-clause designation |
| `fded63571` | `c539316f3` | Correct Feat of Strength declaration to the printed rule; test Quick Skill and Feat of Str |
| `9af258c2a` | `936ee9bb2` | Verify keep-better reroll upgrade feats across feat and talent providers |
| `1b12108d8` | `4828d1bec` | Powerful Rage: +4 on plain Strength checks via the shared modifier path; Focused Rage note |
| `a87737416` | `382ce2413` | Certify five skill-use feats as manual resolution (Droidcraft, Surgical Expertise, Experie |
| `edb07760e` | `0eb4f4686` | Certify five more feats as manual resolution from the certified canonical record; correct  |
| `04715a757` | `e89765fb5` | Channel Rage: +5 Will Defense reaches DefenseCalculator through the shared passive-modifie |
| `73521acae` | `3054e5fd6` | Instinctive Defense: +2 defenses now use expiring EffectIntent effects (until start of nex |
| `d34590908` | `73d211f3e` | Channel Rage: activation requires the feat, posts its own chat card, and ends with the enc |
| `ebb23f0f2` | `8a1bc2051` | Informer and Cut the Red Tape: Gather Information substitution now covers every Gather Inf |
| `7badc792a` | `1c53ca5cf` | Certify Elder's Knowledge as manual resolution (printed Unknown Regions p.24 text, no fals |
| `abf568c85` | `22d5bb4d2` | Force Point die-upgrade skill feats: end-to-end test, review entries, ECG-027 certificatio |
| `3369d41ba` | `923ef87bb` | Certify Recall (once-per-day keep-better Knowledge reroll) through the skill.reroll contra |
| `2e1a74c48` | `952630d16` | Skill reroll outcome upgrades (Flawless Pilot, Forest Stalker, Hunter's Instincts, Perfect |
| `0951112e1` | `96bec3863` | Master of Disguise: correct description to the certified shape (forged documents, -2 rush  |
| `956544469` | `602d5aefe` | Best-of-two-abilities defense feats (Force of Personality, Predictive Defense, Resilient S |
| `a41415d55` | `c1adf322c` | Bothan Will: correct to +2 circumstance STATE modifier; Warrior Heritage verified; ECG-025 |
| `34def7c15` | `4ff73ee92` | Inborn Resilience: fix subtype so the feat applies; test all six reallocation options |
| `47691b2bb` | `12ed98e3e` | Armor Proficiency (Light/Medium/Heavy): verify through the real armor path; register ECG-0 |
| `264fc36c7` | `8864e3fd5` | Shake It Off: verify cost and step offline; register AUD-RQ-FEA-015 |
| `5fc9cba43` | `236615d52` | Quick Draw: verify the shipped record end to end; register ECG-030 |
| `a3e01dcf3` | `a4071fc1a` | Double Attack / Triple Attack: verify the planner from the shipped records; register ECG-0 |
| `8f82f913d` | `96d0903ce` | Instinctive Attack: register ECG-032 (reroll is a separate Force Point spend with no Force |
| `8b9c6b4ff` | `9cb91b6cc` | Certify Shrewd Bargainer, Survivor of Ryloth, Unwavering Focus as manual resolution |
| `2a25e0e82` | `c60f116ef` | Draft validator amendment proposal 01 (documentation only; nothing applied) |
| `dba045b84` | `c16d7ba50` | Amendment proposal 01: correct A4 (Aid Another feats have no movement clauses), split supe |
| `37be5589a` | `2a3c85fe0` | Double/Triple Attack: correct stale action-card text (Triple BAB conflict PRQ-SRC-002 left |
| `469ac33d1` | `7236ec47b` | Certify eight table-resolved combat feats as manual resolution; register ECG-033 and AUD-R |
| `7ab646e63` | `4270f8f12` | Track bonus-HP feats (Pitiless Warrior, Fortifying Recovery, Vehicular Surge) against ECG- |


## Refresh (2026-12-10) — against the PR #1194 head `9dbdb5b17`

PR #1194 has 42 commits ahead of `origin/main`: 36 feat/governance commits, 2 NPC commits (`771f7ed36`, `0655a93c9`) and 2 merge commits that merged those NPC checkpoints. `claude/feat-workstream-1-clean` re-applies the 36 feat/governance commits with `cherry-pick -x` on top of the separately governed Amendment 01 branch (`claude/amendment-01-a1-a2-validator`, one governance commit), then regenerates the derived matrix and adds the certification commit. **Parity:** against PR #1194's head, excluding `docs/audits/npc-reconstruction/`, the only differences are the amendment (validator, its two tests, the amendment record), the seven registry entries, the review reconciliation and regenerated inventories. No NPC file is on the clean branch. PR #1194 is untouched.

| Original (PR #1194) | Clean branch | Subject |
|---|---|---|
| `21e7bdd39` | `a67080913` | Feat workstream 1 (skills) — skill reroll family: Conditioning trained gate, Nikto Surviva |
| `752156b12` | `22ece4a0d` | Skill rerolls: only allowlisted circumstances are player-declarable; negative tests |
| `d75fef80f` | `32bd7bdeb` | Feat workstream 1 (skills): team-feat Aid Another input (ECG-011), rules register, standin |
| `4d99cbb03` | `193a9f072` | Feat workstream 1 (skills): team-feat secondary clauses — Wary Sentries Take 10 verified,  |
| `fe1aef8ae` | `a93ddfbbb` | Verify Skill Focus through DerivedCalculator; record team-feat movement-clause designation |
| `fded63571` | `d115cc123` | Correct Feat of Strength declaration to the printed rule; test Quick Skill and Feat of Str |
| `9af258c2a` | `d58dc19ef` | Verify keep-better reroll upgrade feats across feat and talent providers |
| `1b12108d8` | `27409c025` | Powerful Rage: +4 on plain Strength checks via the shared modifier path; Focused Rage note |
| `a87737416` | `cad7d9616` | Certify five skill-use feats as manual resolution (Droidcraft, Surgical Expertise, Experie |
| `edb07760e` | `a3f28d95e` | Certify five more feats as manual resolution from the certified canonical record; correct  |
| `04715a757` | `496c6ccb6` | Channel Rage: +5 Will Defense reaches DefenseCalculator through the shared passive-modifie |
| `73521acae` | `e39ff28b2` | Instinctive Defense: +2 defenses now use expiring EffectIntent effects (until start of nex |
| `d34590908` | `d4a19727e` | Channel Rage: activation requires the feat, posts its own chat card, and ends with the enc |
| `ebb23f0f2` | `987ada18f` | Informer and Cut the Red Tape: Gather Information substitution now covers every Gather Inf |
| `7badc792a` | `759c4873e` | Certify Elder's Knowledge as manual resolution (printed Unknown Regions p.24 text, no fals |
| `abf568c85` | `52cc6ce31` | Force Point die-upgrade skill feats: end-to-end test, review entries, ECG-027 certificatio |
| `3369d41ba` | `23354c401` | Certify Recall (once-per-day keep-better Knowledge reroll) through the skill.reroll contra |
| `2e1a74c48` | `eb9110cd8` | Skill reroll outcome upgrades (Flawless Pilot, Forest Stalker, Hunter's Instincts, Perfect |
| `0951112e1` | `fd9f21035` | Master of Disguise: correct description to the certified shape (forged documents, -2 rush  |
| `956544469` | `930bddeab` | Best-of-two-abilities defense feats (Force of Personality, Predictive Defense, Resilient S |
| `a41415d55` | `cf4398e5a` | Bothan Will: correct to +2 circumstance STATE modifier; Warrior Heritage verified; ECG-025 |
| `34def7c15` | `2ae35af9d` | Inborn Resilience: fix subtype so the feat applies; test all six reallocation options |
| `47691b2bb` | `48793bd0f` | Armor Proficiency (Light/Medium/Heavy): verify through the real armor path; register ECG-0 |
| `264fc36c7` | `b1a07c27b` | Shake It Off: verify cost and step offline; register AUD-RQ-FEA-015 |
| `5fc9cba43` | `ece31543b` | Quick Draw: verify the shipped record end to end; register ECG-030 |
| `a3e01dcf3` | `8b1a8f33a` | Double Attack / Triple Attack: verify the planner from the shipped records; register ECG-0 |
| `8f82f913d` | `4bd03e04c` | Instinctive Attack: register ECG-032 (reroll is a separate Force Point spend with no Force |
| `8b9c6b4ff` | `989d6cb77` | Certify Shrewd Bargainer, Survivor of Ryloth, Unwavering Focus as manual resolution |
| `2a25e0e82` | `f4dad1a54` | Draft validator amendment proposal 01 (documentation only; nothing applied) |
| `dba045b84` | `c6ffecbd0` | Amendment proposal 01: correct A4 (Aid Another feats have no movement clauses), split supe |
| `37be5589a` | `a75a8b5a1` | Double/Triple Attack: correct stale action-card text (Triple BAB conflict PRQ-SRC-002 left |
| `469ac33d1` | `0a2f45bad` | Certify eight table-resolved combat feats as manual resolution; register ECG-033 and AUD-R |
| `7ab646e63` | `e5a040107` | Track bonus-HP feats (Pitiless Warrior, Fortifying Recovery, Vehicular Surge) against ECG- |
| `33d85d4f1` | `c52679016` | Add mechanical effect-family matrix, dependency roadmap, freshness test and PR boundary pl |
| `b07be98d3` | `297e78321` | Prepare Amendment 01 A1-A3 (not applied); ECG-029 correction and ECG-033 trace records; re |
| `9dbdb5b17` | `106ede722` | Channel Rage: record runtime evidence, ECG-025 validator gap and inert RAGE_ALTERNATE_MODE |
