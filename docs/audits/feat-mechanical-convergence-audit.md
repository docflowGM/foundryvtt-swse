# Phase 5C Mechanical Convergence — F-FEA-003 forensic audit and architecture proposal

Status: **INVESTIGATION ONLY. Nothing here changes a feat, a pack, a hook or a rule; PR #1190 is unmerged.** Evidence levels: `SOURCE_VERIFIED` (printed text in `reference/sourcebooks`, OCR; PDF is final authority), `CODE_VERIFIED` (read in the code), `OFFLINE_TESTED` (real modules on shim documents, pinned in `tests/feat-mechanical-authority-trace.test.mjs`), `SUSPECTED`, `FOUNDRY_TEST_REQUIRED`.
Evidence-only tooling: the matrix/tool/test are audit artifacts (`HISTORICAL_AUDIT_EVIDENCE`); a test asserts nothing under `scripts/`, the generators or `index.js` reads them, and every disposition is marked `PROPOSED`.
Companion artifacts: `feat-mechanical-matrix.md` / `data/audits/architecture-census/implementation/feat-mechanical-matrix.json` (all 353 feats + all 44 hook modules; regenerate with `node tools/architecture-census/feat-mechanical-matrix.mjs --write`; guarded by `tests/feat-mechanical-matrix-current.test.mjs`).

## 1. Executive explanation

1. **Identity is single-authority; mechanics are not.** `data/canonical/feats.json` (schema 5C.1, 353 identities) is the one source the generator reads (`tools/build-feat-production.mjs`). But line 51 of that generator builds every pack record's `system` from `production.legacySystemCapture` (351 of 353 records), so every mechanical field — `abilityMeta.rules`, `modifiers`, `resourceRules`, `actionRules`, … — is **pre-cutover data carried forward verbatim**. Only 9 records are structurally certified (`PHASE0_CERTIFIED`); 344 are `PENDING_PHASE_1C`. (CODE_VERIFIED)
2. **`abilityMeta.rules` is only one of ~20 mechanical carriers.** 341 of 353 pack feats carry a non-inert mechanical carrier (rules 127, modifiers 14 non-inert of 282 declared — the rest are disabled `metadata` placeholders, resourceRules 33, actionRules 30, skillUseRules 23, skillCheckBonuses 21, reactionRules 15, teamworkRules 13, riderRules 9, …). The earlier 93/115/12 audit only saw `rules`. (CODE_VERIFIED)
3. **The earlier hook-vs-pack diff overstated the live divergence a second time.** It withheld the pack rules before firing hooks. In production a hook runs on an embedded copy that **already has** the pack rules, and most hooks guard on "does this feat already have my rule?". Production-faithful simulation (pack rules intact, the 18 registered hook modules fired in registration order; `feat-mechanical-matrix.mjs`): of 127 pack-rule feats, **104 are untouched by hooks**, **23 get hook-appended rules** (5 duplicate a pack rule key; 18 append different rule types), and **23 more feats have no pack rules and receive rules only from a hook**. So live pack/hook disagreement is at most these 46 feats, not 93 (or 40). (OFFLINE_TESTED)
4. **Real player-facing defects exist, and they are few and specific** (§5): Extra Rage grants +2 uses per selection instead of +1 (double-carried rule, summed by `RageEngine`); Power Attack's slider is capped at 5 although the printed cap is BAB; Targeted Area's +5 is applied to the whole damage roll (all targets) while a second per-target path exists but is currently unreachable. Melee Defense, Improved Charge, Rapid Shot/Strike, Burst Fire, Martial Arts II match the print in production.
5. **Much of the apparent "conflict" is dormant code.** 26 of the 44 hook modules never register; their rules never run. 45 feats carry `skillUseRules`/`teamworkRules`/`riderRules` that **no file in the repository reads** (not even hooks or templates) — data without a reader.

**Population reconciliation (127 vs 126).** The pack holds 127 feats with non-empty `abilityMeta.rules`. A first draft of the matrix keyed pack records by display name; two canonical identities share the name *Staggering Attack* (a certified same-name pair), so one pack record collapsed and the count read 126. The matrix now keys by canonical id (`pack._id` == `production.id`); `tests/feat-mechanical-matrix-current.test.mjs` pins 353 identities each present exactly once, 353 pack records, and 127 pack-rule feats. The 127 matches the original diff report.

## 2. Mechanics authority map (CODE_VERIFIED)

| Stage | Producer | Notes |
| --- | --- | --- |
| Published rule | books | Final authority (owner policy). |
| Canonical identity + certified content | `data/canonical/feats.json` | `canonicalRulesShape` is certified text-shape, **not executable**. |
| Mechanical payload | `identities[].production.legacySystemCapture` | Historical; includes the wrong Power Attack `max: 5`. |
| Generated pack + companions | `tools/build-feat-production.mjs` → `packs/feats.db`, `data/feat-*.json` | Deterministic; faithful copy of the capture. |
| Acquisition → embedded item | chargen/level-up `FeatEngine._grantFeatItem` (`system: featDoc.system`), compendium drop, template importer (compendium doc or description-only placeholder), **NPC statblock importer (`_createFeatItem`: description + choiceMeta only, `playModeReference: true`)** | Four materialization shapes (§3). |
| createItem normalization | 18 registered hook modules (`register-feat-runtime.js`, only if `userId === game.user.id`) | Append/stamp; guard-dependent. |
| Execution | `CombatOptionResolver` (reads `abilityMeta.rules`, dedupes ATTACK_OPTION by option id, first rule wins), `RageEngine`, `ModifierEngine` (modifiers), `DamagePacketRules`, skill/meta-resource/force resolvers | The only legitimate interpreters. |

Competing authorities: pack `rules` vs hook `rules` for 46 feats (§1.3); `DEFAULT_ATTACK_OPTIONS` in the resolver vs pack rule (Power Attack/Melee Defense `max`); damage-packet Targeted Area vs resolver `damageModifier`.

## 3. Acquisition parity (OFFLINE_TESTED / CODE_VERIFIED)

| Path | Embedded `system` | Registered hooks fire | Result |
| --- | --- | --- | --- |
| Chargen / level-up (`FeatEngine._grantFeatItem`, `ActorEngine.createEmbeddedDocuments`) | full pack `system` | yes (acting user) | pack rules + guarded hook appends |
| Compendium drag/drop (`drop-handler`) | full pack `system` | yes | same |
| Template importer | compendium doc, else description-only placeholder | yes | placeholder feats carry only hook-supplied rules |
| NPC statblock importer | description + choiceMeta (+ `sourceAuthority: 'statblock'`, `playModeReference`) | yes | **no pack rules**; a hook-covered feat gets hook rules, others none. Two actors with the same feat can carry different mechanics. The statblock-authority flag suggests this is intentional (statblock numbers already include feat effects) — SUSPECTED, owner/design confirmation needed. |
| GM grant | embedded copy of compendium doc | yes | as chargen |

Hooks only fire for the creating client (`userId === game.user.id`) and only when `item.actor` exists, so world/compendium items and other-client creation are not normalized. Repeated hook execution is guarded for the modules inspected (existing-rule checks); not proven for all 18 (FOUNDRY_TEST_REQUIRED for create-race timing).

## 4. Registered vs unregistered normalizer disposition
See the generated table in `feat-mechanical-matrix.md` (all 44 modules, registered flag, feats affected with the pack as shipped, proposed disposition). Summary: 18 registered (11 change rules for at least one feat → MERGE/MIGRATE into the canonical definition, then retire; the rest stamp no rules in the harness → REVIEW their non-rule stamps first); 26 orphans (24 would change rules for ≥1 feat → HOLD, recover unique mechanics only through owner-approved IMPLEMENT/MIGRATE, never register as-is; 2 stamp nothing → RETIRE candidates after parity review). **No module is to be deleted or activated now.**

## 5. Verified case studies

| Feat | Print (book, printed page) | Pack | Hook | Runtime today | Verdict / evidence |
| --- | --- | --- | --- | --- | --- |
| **Power Attack** | Core p.87: number may not exceed BAB; two-handed doubles; no bonus vs objects/vehicles | `max: 5` | `max: 99` (core-attack-option; skipped when pack rule exists) | resolver slider `min(BAB, ruleMax=5)` → capped at 5 | `SOURCE_VERIFIED` + `OFFLINE_TESTED` defect: cap 5 contradicts print. Fix = align to BAB; two-handed doubling / object exclusion must be re-verified as part of the same change. Owner approval to implement. |
| **Melee Defense** | Core p.86: penalty up to −5, same number as dodge, not above BAB | `max: 5` | `max: 99` | hook skipped (pack rule present) → 5 | Pack is correct; the hook's 99 is **dormant and wrong**. `OFFLINE_TESTED`. |
| **Improved Charge** | Core p.85: charge without straight line, change direction, other charge rules apply | non-straight / direction change | (hook claims suppressing a Reflex penalty; not in print) | pack rule only | Pack matches print; hook content has no printed support and does not run. `SOURCE_VERIFIED`. |
| **Controlled Rage** | Force Unleashed p.33: free action to enter; rage ends 1 round after you declare it finished (Normal: swift to begin, can't end at will) | `activation: free, canEndAtWill: true` | `activation: swift` | `RageEngine.getRageActionMode` returns first matching rule → pack (free); hook rule dormant duplicate; `canEndAtWill` is a flag/text only | Activation is consistent with print. Whether `canEndAtWill: true` models "ends 1 round after declaring" is a **rules question** → `AUD-RQ-FEA-004` (`DEFERRED_RULES_REVIEW`). |
| **Extra Rage** | Core p.85 (certified shape): one additional daily use per selection | one `RAGE_USES_BONUS +1` | same rule again, appended | `RageEngine.getRageUsesPerDay` sums all matching rules → base 1 + 2 = **3** (print: 2) | `CODE_VERIFIED` + `OFFLINE_TESTED` duplicate-application defect (hook guard checks `source`, pack rule has none). No rules question; owner approval to dedupe. |
| **Dreadful Rage** | Core p.84: +5 instead of +2 | override rule | same type appended | engine uses `max()` | Duplicate carried but harmless today. |
| **Targeted Area** | Unknown Regions (OCR under feat heading; page to confirm): select one target hit; that target takes +5 before Evasion | `ATTACK_OPTION targetedArea, damageModifier: 5` | adds second ATTACK_OPTION with `damageMutation` (+5 packet-level) | resolver dedupes by id (pack first) → +5 added to the **damage roll total for every target**; `DamagePacketRules.applyTargetedAreaPreEvasion` would add another +5 to the selected target, but **nothing in scripts/ or templates/ supplies the selected-target id**, so that path never fires today | Not double-applied **today**; wrong for non-selected targets (print: one target); latent double application if a producer is added without removing the roll-level +5. Offline demo: roll 25 + packet 5 = 30 when both fire. `FOUNDRY_TEST_REQUIRED` for the live workflow. |
| **Rapid Shot / Rapid Strike / Burst Fire** | Core: −2 / +1 die; −2 / +1 die; −5 / +2 dice (autofire) | match | orphan or skipped | pack rule only | Print-consistent. Stacking (`nonStackingWith`) and ammo behavior `FOUNDRY_TEST_REQUIRED`. |
| **Martial Arts I–III** | Core Rulebook (feat entries; page not extracted): die step per feat; MA II adds +1 dodge to Reflex Defense (stacks with MA I) | `UNARMED_DAMAGE_STEP` + `modifiers` dodge | orphan (`martial-arts`, `unarmed-style`) | pack only | Print-consistent for MA II; duplicate-step hazard exists only if the orphan hook is ever registered. |
| **Weapon Finesse, Autofire Assault/Sweep, Careful Shot** | not source-verified in this pass | pack rule | orphan/skipped | pack only | Listed as 5C-M1 work; no defect claimed. |

(Printed page for Targeted Area was not extracted from the OCR page markers; the OCR shows the text under the Unknown Regions feat list. `SOURCE_VERIFIED` for the text, page to be confirmed against the PDF.)

## 6. Answers to the explicit questions
- *Is the canonical corpus a single source of runtime mechanics?* No — single source of identity and generated pack output; mechanics are a verbatim legacy capture (§1.1).
- *Live vs intention vs ignored fields:* consumed by literal readers: rules (resolver/engines), modifiers, resourceRules, actionRules, reactionRules, skillCheckBonuses, skillRerolls, conditionalDefenseBonuses (Force). **Read by nothing:** `skillUseRules` (23 feats), `teamworkRules` (13), `riderRules` (9) — 41 distinct rule-type literals also lack a literal consumer (matrix `typesWithoutLiteralConsumer`; static scan, generic dispatch unproven).
- *Order/marker/path dependence:* yes — marker/guard presence, registration order (first registered rule wins in the resolver and RageEngine), creating-client-only, and the importer path (§3).
- *Replace, append or bypass?* Append (never replace); skip when the guard matches. Same effect can be applied twice (Extra Rage).
- *59 different-type cases:* the earlier classifier's index alignment inflates them; in production only the 46 feats in §1.3 can differ at all. Remaining semantic alignment per family is 5C-M1.

## 7. Recommended single-authority contract (smallest evolution)
Keep `data/canonical/feats.json` and the deterministic generator. Add, per identity, `mechanics: { status: 'CERTIFIED' | 'MANUAL' | 'PENDING', declarations: [{ id: '<canonicalId>:<n>', owner: <domain engine id>, carrier: 'rules'|'modifiers'|'resourceRules'|…, body: {…today's rule/modifier object…}, source: {book, page}, certification }] }`, populated first by **lifting the existing `legacySystemCapture` carriers verbatim** (encoding-only, zero behavior change), then corrected feat-by-feat under owner approval. The generator projects declarations into `system.abilityMeta.*` exactly as today (so every consumer is unchanged). Normalization hooks stop supplying rules: the single remaining `createItem` responsibility is none (the compendium document already carries everything); statblock/placeholder items resolve their `mechanics` from the canonical registry at materialization instead of via hook tables.
Gates (all offline CI): (a) pack carriers == projected declarations (drift test); (b) every declaration `type`/carrier must map to a registered consumer (fail on unconsumed types; explicit `MANUAL`/`advisory` status otherwise); (c) no duplicate (type,id) per feat; (d) ratchet: no `createItem` hook may write `abilityMeta.rules`; (e) the matrix currency test.

## 8. Roadmap
| Phase | Work | Needs approval? |
| --- | --- | --- |
| 5C-M0 (done here) | 353-feat matrix, 44-module matrix, production-faithful simulation, characterization pins | no |
| 5C-M1 | Source-verify the 46 live-differing feats (§1.3 list below) and the Priority families; produce `SOURCE_VERIFIED` / `DEFERRED_RULES_REVIEW` per feat | publishes rulings only |
| 5C-M2 | Add `mechanics` to the canonical schema; lift legacy carriers verbatim; generator projection; drift/consumer gates | schema approval |
| 5C-M3 | Materialization via canonical registry for statblock/placeholder paths | owner confirmation on statblock intent |
| 5C-M4 | Engine consumers: Power Attack cap, Extra Rage dedupe, Targeted Area target-selection producer + remove roll-level +5 | per-fix approval |
| 5C-M5 | Retire hook modules after parity (18 registered first; 26 orphans last/never registered) | after M2–M4 |
| 5C-M6 | Foundry acceptance (create-race, permissions, roll workflow) | live testing authorization |

**Live pack/hook differing set (46):** same-key duplicates — Controlled Rage, Dreadful Rage, Extra Rage, Pistoleer, Targeted Area; appended additional rules — Aiming Accuracy, Artillery Shot, Bantha Herder, Bantha Rush, Cornered, Disabler, Flash and Clear, Flood of Fire, Forceful Blast, Improved Bantha Rush, Mechanical Martial Arts, Pinpoint Accuracy, Riflemaster, Slammer, Spray Shot, Steadying Position, Strafe, Tool Frenzy, Whirlwind Attack; hook-only rules (no pack rules) — Combat Reflexes, Damage Conversion, Deft Charge, Distracting Droid, Droid Focus, Droid Shield Mastery, Dual Weapon Mastery I–III, Erratic Target, Fleet-Footed, Frightening Cleave, Impulsive Flight, Ion Shielding, Leader of Droids, Logic Upgrade: Skill Swap, Mobility, Multi-Targeting, Opportunistic Retreat, Sensor Link, Shield Surge, Tactical Advantage, Turn and Burn.

## 9. Owner-decision shortlist (genuine questions only)
1. **Approve** aligning Power Attack's cap to BAB (print p.87) and re-verifying the two-handed/object clauses — SOURCE_VERIFIED defect; no alternatives.
2. **Approve** deduping Extra Rage to one +1 per selection — SOURCE_VERIFIED/CODE_VERIFIED defect.
3. **Rule** `AUD-RQ-FEA-004` (Controlled Rage: how the "ends 1 round after you declare it finished" clause is represented). Registered `DEFERRED_RULES_REVIEW`; no recommendation.
4. **Approve** building the Targeted Area selected-target producer and removing the roll-level +5 (engineering), confirming target selection is a UI step in the attack workflow.
5. **Confirm intent** for statblock-imported NPC feats (`sourceAuthority: 'statblock'`): reference-only (no mechanics) or canonical mechanics.
6. **Classify** the 45 feats with unread `skillUseRules`/`teamworkRules`/`riderRules`: GM-adjudicated (`MANUAL`) or to be implemented.
7. **Approve** the `mechanics` schema evolution (§7) and the rule "no hook may author rules".
Not asked: pack-vs-hook for any feat; orphan hooks are never registered as-is.

## 10. Risks and non-goals
CI and the pins prove modeled seams only. The simulation sequences hooks synchronously and assumes `userId === game.user.id`; real create races and permissions are FOUNDRY_TEST_REQUIRED. "IMPLEMENT" candidates are static-scan results (generic dispatch not excluded). Dispositions are proposals, not rulings. Source checks are OCR text; printed-page confirmation against the PDFs remains owed for the cited feats. Not done: per-feat source verification of the 46 live-differing feats and the ~100 IMPLEMENT candidates; consumer migration; hook retirement.

## 11. Addendum response (full-census status, test strategy, honest limits)

**Authorization boundary honored:** nothing in this investigation is committed, pushed or merged; production feats, packs, hooks and engines are unchanged. Artifacts exist only in the working tree (`/tmp/wt`).

**Census status (353/353 rows; `feat-mechanical-matrix.json`).** Every row carries: canonical id, name, book/page, certified prerequisites, certified rules shape, semantic tags, structural status, pack carriers, effect-level entries (carrier/type/id/source/literal owners), registered-hook involvement, name-keyed engine handlers, automation status, verification status, acquisition-parity status, required tests, live-acceptance scenario, proposed disposition and basis.
- Automation status: 185 declared-with-consumer (**correctness UNVERIFIED**), 79 partially unconsumed, 53 inactive (declared, nothing reads it), 23 hook-dependent, 5 duplicated, 8 manual-adjudicated.
- Verification status: **341 UNVERIFIED**, 7 consistent with print, 2 defects confirmed, 1 defect code-traced, 1 harmless duplicate, 1 rules question. *This is the honest answer to "has execution been proven correct": for 341 of 353 feats it has not been proven; the remaining work is the 5C-M1 source-verification batch.*
- Dispositions (proposals): KEEP 185, IMPLEMENT 106, MERGE 34, MIGRATE 20, MANUAL 8; RETIRE applies to hook modules (see module table), not feats.
- Acquisition parity: 12 feats have nothing to lose; **341 diverge on the NPC statblock path** (description + choice metadata only). That path sets `sourceAuthority: 'statblock'` and `playModeReference: true`, which suggests reference-only is intentional — owner confirmation requested (§9.5), not assumed.

**Third authority class discovered: name-keyed engine handlers.** Dual Weapon Mastery I–III is executed by `scripts/combat/multi-attack.js` (`CapabilityRegistry.hasFeat` + `getDualWeaponPenalty`: −10 / −5 / −2 / 0). The printed Dual Weapon Mastery II value (−2 instead of −10) matches. The hook-stamped `DUAL_WEAPON_MASTERY_PENALTY` rule and pack `multiAttackRules` have **no reader**, so they are redundant data, and the hook is not what makes the feat work. Disposition: MERGE — keep the engine handler as the execution owner and have the canonical declaration point at it rather than carry parallel parameters. The same pattern accounts for most of the 34 MERGE rows. Flurry (pack ATTACK_OPTION +2 attack / −5 Reflex) and Weapon Finesse (pack ATTACK_ABILITY_SUBSTITUTION) have a single pack declaration and no live hook; printed-text verification is still owed (UNVERIFIED).

**Proposed test strategy (design only; to be implemented after approval).** (1) identity: 353 canonical ids/hashes stable (existing `verify-canonical-production`); (2) generator determinism (`build-feat-production --check`); (3) one-owner gate: every canonical `mechanics.declaration` type resolves to exactly one registered execution owner or an explicit `MANUAL`/`ADVISORY` status; (4) single-application: embedding a feat twice, or with hooks removed, yields identical rule sets and no duplicate (type,id) — pinned today for Extra Rage/Controlled Rage/Targeted Area in `feat-mechanical-authority-trace.test.mjs`; (5) acquisition-route parity: chargen, level-up, drag/drop, GM grant, template importer, statblock importer produce equivalent mechanics (or an explicitly declared reference-only status); (6) canonical-over-default: resolver defaults (`DEFAULT_ATTACK_OPTIONS`) may not carry feat-specific published values that differ from the canonical declaration; (7) contextual feats cannot materialize as unconditional bonuses (assert `requiresRuntimeContext` rules contribute 0 outside their context); (8) uncertified data cannot gain executable mechanics (generator refuses types without owner); (9) lifecycle failure injection: create/update hook re-entry, userId mismatch, and concurrent create for a second client. Offline-certifiable: 1–9 on the shim; **Foundry v13 acceptance required** for hook timing/permissions, roll and chat workflow, ActiveEffect application, Targeted Area target selection and multi-client create races.

**What remains uninvestigated (explicit):** per-feat printed-text verification for 341 feats; effect-level correctness for the 185 declared-with-consumer rows; the 53 inactive and 79 partially unconsumed declarations need a per-family decision (implement vs manual); Flurry, Weapon Finesse, Autofire, Careful Shot source checks; page confirmation against the PDFs for every cited printed page.
