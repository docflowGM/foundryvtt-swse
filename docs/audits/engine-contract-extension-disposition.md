# Engine Contract Extension: disposition of PR #1202 (docs only)

- **Status:** DISPOSITION LEDGER for owner confirmation. No runtime, data, manifest or governance file changes. Offline only.
- **Authority:** owner review of 2026-12-15 (section 6): "split the remaining useful material, then close #1202 as superseded. Do not merge it wholesale." Closing #1202 waits for the owner's confirmation of this ledger.
- **Base:** `main` at 10a00fde3 (the #1201 merge), reconciled 2026-12-15; the first version was cut at 356040407 (merge of #1216, after #1212, #1214 and #1215).
- **Source:** PR #1202, branch `claude/project-thread-0fys08`, head 2cec563f9, eight files, no PR comments. This ledger covers every file, every numbered proposal, every owner-decision request and every register entry in it.

## 1. File-level disposition

| #1202 file | Disposition | Where it went |
|---|---|---|
| `docs/audits/engine-contract-extension-proposal.md` (EXT-1 to EXT-6 audit) | Split | EXT-1 to EXT-5 sections and the owner-decision list carried to `engine-extension-open-designs.md`; EXT-6 landed (see section 2); the sequence section is superseded by section 4 below |
| `docs/audits/engine-extension-implementation-plans.md` | Split | EXT-1, EXT-2, EXT-4 plans carried to `engine-extension-open-designs.md`; the source-data-correction section is done (Starship Tactics and Make a Break for It, `26ba201c0`, TCA-04) |
| `docs/audits/engine-extension-proposals-wave3.md` (EXT-7 to EXT-10) | Superseded | EXT-7, EXT-8 and EXT-9 landed with their own audits; the EXT-10 section is replaced by `ext-10-persistent-conditions-design.md` (the earlier revision document already declared it superseded) |
| `docs/audits/engine-contract-extension-ext10-revision.md` | Carried | `ext-10-persistent-conditions-design.md`, reconciled against current `main` (section 9 of that file) |
| `docs/audits/engine-extension-rules-review-packet.md` | Carried verbatim | `engine-extension-rules-review-packet.md`, with a status banner |
| `docs/audits/swse-rules-decisions-pending.md` (+60 lines) | Carried | `AUD-RQ-EEW-001..006` appended verbatim to the register on `main` (they were never merged), plus a cross-reference note |
| `tests/contract-gap-specs/eew-06-nested-prerequisites.spec.mjs` | Superseded | EXT-6 landed with `tests/prerequisite-nested-groups.test.mjs` and `tests/prerequisite-nested-compiled-records.test.mjs` on `main` |
| `tests/contract-gap-specs/ext10-persistent-conditions.spec.mjs` | Carried | same path on this branch (outside the rolling suite; path in its header updated) |

## 2. Per-proposal disposition

| ID | Proposal | Disposition | Evidence on `main` or location |
|---|---|---|---|
| EXT-6 | Nested prerequisite evaluation | **Landed (superseded)** | #1203 (merge 6b7f9568c), #1206 (merge 8a771f9ad); `docs/audits/ext-6-nested-prerequisite-evaluation.md`; the evaluator defect that the spec proved is covered by the two nested-prerequisite tests above |
| EXT-7 | Second Wind post-success rider interface | **Landed (superseded)** | #1208 (merge 0a48c912e), AMEND-08; `docs/audits/ext-7-second-wind-rider-audit.md`; tests `ext7-*` |
| EXT-8 | Force Point and weapon context on attack results | **Landed (superseded)** | #1210 (merge a5e49e3c4, AMEND-09), #1214 (merge c7e9ab280, AMEND-12), #1215 (merge fac64f43c, AMEND-13); `docs/audits/ext-8-attack-mode-audit.md`; tests `ext8*` |
| EXT-9 | Single bonus-HP pool (ECG-033) | **Landed (superseded)** | #1207 (merge 7faa819dd, AMEND-10), #1212 (merge 6ffb28d7c); `docs/audits/ext-9-bonus-hp-pool-audit.md`; tests `ext9*` |
| EXT-10 | Persistent Condition Track representation | **Open, carried** | `ext-10-persistent-conditions-design.md` and the carried failing spec; implementation held, owner approval of the record shape and migration protocol still required |
| EXT-1 | Skill Training reader (check-scoped considered trained) | **Open, carried** | `engine-extension-open-designs.md`; design approved, implementation pending contract review; F05-RQ-004 (no general trained-skill unlock) now constrains scope |
| EXT-2 | Pilot-sourced vehicle defense carrier | **Open, carried** | same file; Option A approved in principle |
| EXT-3 | Pre-0-HP reaction interception | **Open, carried, held** | same file; blocked on AUD-RQ-EEW-005 |
| EXT-4 | Swift-action tracking | **Open, carried** | same file; Option 0 approved in principle; cross-turn question open |
| EXT-5 | Force and deflection bonus typing | **Open, carried, held** | same file; blocked on AUD-RQ-EEW-006 (printed Core p.241 paragraph); must coordinate with the ECG-003 amendment because both touch `ModifierTypes.js` and manifest exceptions |

## 3. Decisions and evidence

**Register entries.** `AUD-RQ-EEW-001..006` existed only on #1202. They are now appended verbatim to `swse-rules-decisions-pending.md`.

| ID | Subject | Status after transfer |
|---|---|---|
| AUD-RQ-EEW-001 | Informer prerequisites | `DEFERRED_RULES_REVIEW` as originally registered; the same conflict was resolved by owner adjudication F05-RQ-001 (feat entry governs). Cross-referenced; the owner may close it formally |
| AUD-RQ-EEW-002 | Starship Tactics gunner-maneuver scope | Open |
| AUD-RQ-EEW-003 | Tactical Genius timing and attack scope | Open |
| AUD-RQ-EEW-004 | Vehicle Systems Expertise failed DC 30 attempt | Open |
| AUD-RQ-EEW-005 | Never Surrender DC basis and "first time" | Open; gates EXT-3 |
| AUD-RQ-EEW-006 | Deflection bonus stacking (Core p.241 text unavailable) | Open; gates EXT-5 |
| AUD-RQ-EEW-007 | Equal-total keep-better rerolls | Already on `main`, resolved 2026-12-14 (not part of #1202) |

**Owner decision requests from #1202 and how each stands:**

| Request | Status |
|---|---|
| Approve or reject EXT-1..EXT-6 designs | EXT-6 landed; EXT-1 approved; EXT-2 Option A and EXT-4 Option 0 approved in principle; EXT-3 and EXT-5 deferred |
| EXT-7: pre-commit modifiers stay on the declarative reader | Resolved by implementation (#1208 keeps `SecondWindRules` for pre-commit values) |
| EXT-9: `hp.temp` is the single bonus-HP pool, remove two dead or harmful paths | Resolved by implementation (#1207, #1212) |
| EXT-10: closed `removal.kind` set | Superseded: the owner dropped the four-value set; the carried design uses an open requirement catalogue |
| Amendment ids for EXT-7..10 | Used: AMEND-08 (EXT-7), 09 (EXT-8), 10 (EXT-9, and the file exception for EXT-7), 12 (EXT-8b), 13 (EXT-8c). The id provisionally reserved for EXT-10 (AMEND-11) was used by #1213, so EXT-10 has no id. Other drafts already hold provisional ids (AMEND-15 for the A3 armor-proficiency draft, 16 for the species-bonus Part A draft, 17 for the ECG-003 Part B draft), so no number is claimed here: **the owner assigns the final id for EXT-10 when it is authorized** |
| EXT-1 redundant `_unlockGrants.skills.training` ledger: delete or keep | Open |
| Reroll-substitution reader as a separate Skill Engine proposal | Open |
| EXT-4 cross-turn swift enforcement wanted? | Open |

**Defect inventory and source corrections.** The feat-pack defect inventory (packet section B) is carried unchanged. D1 (Starship Tactics) and the Make a Break for It card were corrected by `26ba201c0` (TCA-04); the other rows were not re-audited in this carry-over and stay open until checked.

**Generated pointers.** The generated feat matrices and convergence ledgers on `main` carry `nextAction` references to EXT-2, EXT-3 and EXT-4; those designs now live in `engine-extension-open-designs.md`. The generated files are not edited here.

**Known limitation recorded by the owner on 2026-12-15 (not from #1202):** legacy reroll handlers still read cost, outcome and formula from client button data; a bounded trust-boundary audit is a separate follow-up and is not part of any carried design.

## 4. Order of work for what remains open

1. Owner confirms this ledger; #1202 is then closed as superseded (not merged).
2. EXT-10: owner reviews the record shape and migration protocol; the implementation PR needs its own protected amendment and failure-first tests (the carried spec).
3. EXT-1, EXT-2, EXT-4: re-verify each design against current `main` (the carried text is dated 2026-12-11), then implement as separate PRs only when authorized.
4. EXT-3 and EXT-5: wait for the rulings and printed-page checks named above.
5. Do not implement more than one protected amendment at a time, to keep manifest exceptions from colliding.

Status vocabulary for everything here: OFFLINE_VERIFIED / LIVE_TEST_PENDING; no live Foundry testing is claimed.

## 5. Standing invariant applied to the carried designs (owner, 2026-12-15)
Spatial rules (adjacency, distance, range, line of sight, cover, positioning) are acknowledged in text but never coded; the player or GM adjudicates them and the engine implements only the effects. Any declared-context interface carries declarations, not computed geometry. Checked against the carried material (EXT-1 to EXT-5, EXT-10): none of the designs computes geometry; their inputs are skill state, vehicle crew positions as data (which crew station holds which actor, not map position), Condition Track state, action economy and bonus typing. Any future implementation derived from them must keep to this rule, and a spatial printed requirement appearing in an EXT-10 removal record stays a declared or manual requirement.
