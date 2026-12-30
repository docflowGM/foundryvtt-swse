# DRAFT protected-contract amendment P5C-RATCHET-AMEND-35: Aid Another, the attack-roll side (declared context)

Wave 20 round 3. Base: main `d644fac87`. **DRAFT. Not approved. No protected file was changed.** Source: sections 4.3 and 5.2 of `/mnt/project-files/post-1294/wave20/amendment-combat-tab-remainder-DRAFT.md`, narrowed by the binding rulings below. Evidence labels: source inspection and executed offline tests. No FOUNDRY_TESTED claim.

## 1. Binding rulings (owner)

Declared-context model:

1. The system may automate the standard-action cost, the eligible roll and the published numerical bonus or penalty.
2. The GM decides whether assistance is possible and which later roll receives it.
3. The skill side reuses the existing declared-aid consumer.
4. The attack side gains an explicitly declared typed input.
5. No automatic cross-actor aid bookkeeping.
6. Do not register the old monkey-patching adapter.
7. Stacking questions go to the rules register.

## 2. Printed rule (Core Rulebook, Aid Another; offline OCR, page cited as 151, crews as 170)

As a standard action you can aid an ally's next skill check, ability check or attack roll, or interfere with an enemy's attacks. Attack roll aid: select an opponent and make an attack against a Reflex Defense of 10; on success a single ally gets +2 on its attack roll against that opponent. Interfering: attack against Reflex Defense 10; on success the opponent takes -2 on its next attack roll. Vehicle crews: a gunner aids with an attack against Reflex Defense 10, a sensor operator with a DC 10 Use Computer check, a commander with a DC 10 Knowledge (tactics) check, each granting +2 on another character's attack roll. No bonus type is printed.

## 3. Verified state on main

- **Skill side exists.** `SkillFeatResolver.isAidedByAllyDeclared` / `buildAidAnotherBonuses` consume a declared `aidedByAlly`, one untyped +2 entry marked `aidSource: 'player-declared'` (covered by `tests/skill-team-aid-another.test.mjs`). The team-feat +4 override is skill-scoped.
- **Attack side has no consumer.** `aidedByAlly` is read nowhere in `combat-roll-math.js` or `attacks.js`. Executed: a declared aid adds 0 to `resolveAttackBonus`.
- **The action is refused.** The catalog record `Aid another` declares `resolutionMode: aidAnother`, the sheet maps it to `routeLegacy`, which refuses it ("no automated handler", no action spent, no card).
- **The old adapter is dead and must stay dead.** `registerAidAnotherActionAdapter` (`scripts/engine/combat/aid-another-action-adapter.js`) has no caller. Registering it would monkey-patch `SWSECombat.runCombatAction`, inject three records beside the existing one and post raw JSON to chat. Test H6 and H7 pin that it stays unregistered and that the catalog keeps one record.
- **Existing typed channel.** Character attacks resolve `rollOptions.situationalContributions` inside `resolveAttackBonus` in one `ModifierUtils.resolveStacking` pass. Vehicle attacks resolve the same contributions in `attacks.js`. The draft reuses this pass, so no second stacking engine appears.

## 4. Proposed behavior

### 4.1 Action (sheet handler, unprotected)

The `aidAnother` handler replaces the `routeLegacy` mapping. With the AMEND-29 contract it returns `adjudicated`:

1. The player declares the variant (skill or ability check, attack roll, interfere), the ally or opponent, and the roll type. These are declared context, recorded on the card as player-declared.
2. The handler spends the standard action once, with the existing rollback handle.
3. It makes the eligible aid roll: skill variant through the Skill Engine with take 10 disabled (the existing `aidAnother:true` option), attack and interfere variants as an attack against Reflex Defense 10 through the normal attack pipeline, crew variants with the printed DC 10 check.
4. It posts a card with the aid result and a **GM decides** list: whether this assistance is possible at all, which roll receives it, whether the opponent is affected. It never states that a bonus or penalty was applied.
5. It writes nothing to any other actor and sets no aid flag. The recipient's table declares the aid on the later roll.

### 4.2 Recipient input (protected, one file)

Two explicitly declared inputs on an attack roll:

- `aidedByAlly: true` (the same name and parsing as the skill consumer: `true`, `'true'`, `1`, `'1'`): one untyped +2 entry, `aidSource: 'player-declared'`, id `aid-another`, in the existing typed pool.
- `aidAnotherInterference: true`: one untyped -2 entry on the opponent's own attack, declared the same way.

The +2 amount has one source: the existing `SkillFeatResolver.AID_ANOTHER_BASE_BONUS`. The skill team feats' +4 override does not apply (it is printed per skill). A declaration repeated in `workflowContext` counts once. Several aiders are not modeled (section 7).

Vehicle recipients (a gunner whose attack is aided) use the same declared input; the vehicle attack path resolves it where it resolves the other situational contributions in `attacks.js`. That is a second protected file and is **deferred to a follow-up** unless the owner wants it in this amendment (question 2).

## 5. Protected files needed

| File | sha256 (manifest, main) | Change |
|---|---|---|
| `scripts/engine/combat/combat-roll-math.js` | `7b021902cd78f5cfd59c39c66d8e7a8d2861eaaeab5ab5cfc412fe0fe0ca20bc` | `resolveAttackBonus`: build the declared aid and interference contributions and add them to the existing typed pool (about line 590, with `situationalContributions`). No new stacking code |
| `scripts/engine/combat/aid-another-action-adapter.js` | in manifest | **Not edited.** Stays unregistered. Retiring or relocating its rider collector needs a separate owner-approved removal (`aid-another-action-adapter.js` has no importer; the architecture policy forbids deletion without approval) |

Optional second file (question 2): `scripts/combat/rolls/attacks.js` for the vehicle-gunner recipient.

## 6. Unprotected files

| File | Change |
|---|---|
| `scripts/sheets/v2/character-like-sheet.js` | `aidAnother` handler (section 4.1); replaces `routeLegacy` for that mode |
| `packs/combat-actions.db`, `data/*.json` combat actions fallback | No change expected (the record already declares the mode and `executable:true`). Verify at implementation |
| Attack dialog | A declared "aided by an ally" and "interfered with" toggle that fills the two inputs. Interface need only; built in the UI refactor |
| Tests | Promote the pending contracts to `tests/*.test.mjs` |

## 7. Dependencies and ordering

- **AMEND-29 is required first for the action handler**: it supplies the `adjudicated` status and `gmDecides` list. The recipient input in `combat-roll-math.js` has no dependency on AMEND-29 and can land earlier.
- **AMEND-27, AMEND-28**: no file overlap.
- **AMEND-30 and AMEND-31** (droid size readers; their list: `combat-stat-rules.js`, `grapple-legality-engine.js`, `unarmed-attack-helper.js`, `dual-wield-combat-shape-resolver.js`, `weapon-branch-resolver.js`, `combat-utils.js`, `derived-calculator.js` later): `combat-roll-math.js` is not in their list, but it imports from the same area. Rebase and re-hash at merge time; if AMEND-30 or 31 touch `combat-roll-math.js` the exception hash must be recomputed on the merged content.
- **AMEND-33, AMEND-34**: no file overlap. All amendments append to the manifest `exceptions` array and regenerate the architecture snapshot; expect textual conflicts there only.

## 8. Rules register

`AID-ATTACK-RQ-001` appended to `docs/audits/swse-rules-decisions-pending.md` (`DEFERRED_RULES_REVIEW`, no recommended ruling): whether several aiders or several interferers stack, and whether the aid stacks with the same ally's other untyped bonuses. The skill-side question stays `AUD-RQ-SKL-004`. The draft models exactly one declared aid and one declared interference per roll.

## 9. Tests (failing first)

Directory `tests/pending-defects/wave20/aid-another-attack-side/` (`_sheet-harness.mjs` is the shared shim harness).

| File | On main | Pins |
|---|---|---|
| `aid-another-attack-declared-input.mjs` | 9 FAIL, 2 PASS | declared aid +2 once, untyped, player-declared; string parsing; amount equals the skill-side constant; no double count via `workflowContext`; joins the existing typed pass; skill team feat does not leak; interference -2; both once. N0 and the fixture control pass |
| `aid-another-action-handler.mjs` | 4 FAIL, 3 PASS | not refused as "no automated handler"; standard action spent once; card lists what the GM decides; card never claims the bonus was applied; no other-actor write and no aid flag (H5 passes only because nothing runs, must stay); adapter unregistered; one catalog record |

Observable-only for the handler (cost, card, writes), so any correct implementation passes. The option names `aidedByAlly` and `aidAnotherInterference` are the draft's proposal.

## 10. Not changed

No automatic cross-actor bookkeeping or lifecycle, no flag on the recipient, no stacking of several aiders, no registration of the old adapter, no change to the skill side, no automatic decision about whether assistance is possible.

## 11. Questions only the owner can answer

1. Approve `combat-roll-math.js` as the single protected file for the character recipient.
2. Include the vehicle-gunner recipient (`attacks.js`) in this amendment, or defer it?
3. `AID-ATTACK-RQ-001`: stacking of several aiders or interferers.
4. The adapter file: approve a later owner-approved removal or relocation of `aid-another-action-adapter.js`, or keep it as retained incomplete work.


## Owner decisions of 2026-12-30 (appended; earlier text preserved)

This draft now builds on the merged PR 1341 outcome statuses (`resolved`, `adjudicated`, `manual`, `refused`, `cancelled`; `scripts/engine/combat/workflow/combat-workflow-result.js`). Amendment ids: 32 to 35 as named here; 36 droid size and 37/38 flanking are taken; 39 is the shield attack stop (docs PR 1354); WP-23 uses 40 and up. Register entries: `docs/audits/swse-rules-decisions-pending.md`, section "OWNER RULINGS OF 2026-12-30".

- Decision: AID-ATTACK-RQ-001 ordinary Aid Another gives ONE standard +2 aid bonus per recipient roll; multiple helpers do not stack. Published exceptions apply (HKB-3 Simultaneous Fire); specific talents that modify aid value still apply. This is an owner adjudication, since the Core text does not expressly establish general stacking.
- Decision: scope is the character attack-side declared-aid input first. The vehicle-gunner recipient (attacks.js) is a separate follow-up and is removed from this amendment's file list.
- Outcome statuses: a declared aid is `adjudicated`; a second aider on the same roll (outside a published exception) is not added.
