# FC-028 / FC-144 follow-up: unresolved droid size, GM override, Medium fallbacks

Owner authorization: Doc, 2026-12-29 (droid-size and Store follow-up, decisions 5 and 6, Store ruling). Evidence class: offline tests plus source inspection on main `bef3f287`. **No FOUNDRY_TESTED claim.** Neither finding is declared fully resolved (see section 5).

## 1. What PRs 1323 and 1327 already did (verified, not repeated)
- #1323: `system.size` for 171 of 194 stock droids from printed listings (ledger `data/audits/droids/stock-droid-size-sourcing.json`); 23 stay unresolved; normalizer/importer/Bay no longer default to Medium.
- #1327: `resolveDroidSizePresentation`, Store listing label, sheet label, fallback inventory (`wave20/droid-size-fallback-amendment-proposals.md`).

## 2. Added by this PR (all unprotected)
- `domain/droids/droid-size-rules.js`: the one definition of "known size" (nine published sizes), `firstKnownDroidSize`, the only legitimate default (`DROID_NEW_PLAYER_DEFAULT_SIZE`), and Core's speed column (**Fine and Diminutive read the "Up to Small" column**; the locomotion tables only keyed `tiny`, so Fine/Diminutive speeds resolved to nothing or to Medium).
- Store: the required notice "Size Unresolved — GM verification required for size-dependent mechanics." on the Holopad Store detail (`StoreSurfaceService` + `surface-store.hbs`); sheet: same notice in both droid summary partials.
- GM override: `engine/droids/droid-size-override.js` plus a GM-only "Set size (GM)" control (section 4).
- Fail-closed (no Medium) in: `EncumbranceEngine` (no capacity, "Size Unresolved", `sizeUnresolved: true`, mirrored to `derived.encumbrance`), `getSelfDestructDamage` (null; Fine has no printed standard self-destruct damage and is no longer given Medium's), droid sheet self-destruct and part attacks (decline with the notice), the runtime hotfix virtual self-destruct weapon, `getDroidSizePackage` and its getters, `getPCDroidDefaultLocomotion`, builder/view-model/draft-builder/quote locomotion speed (printed speed only), GM datapad ("Size Unresolved").
- Builder finalization message now carries the blocking reason and says to change the size or component (decision 6). Chosen locomotion is already preserved on a size change (the quote re-prices every installed component by identity and never replaces locomotion); a combination that cannot be quoted blocks finalization.
- Tests: `tests/droid-size-unresolved-safety.test.mjs` (9), `tests/droid-size-unresolved-presentation.test.mjs` (updated).

## 3. Every remaining Medium fallback and its disposition
Categories: 1 valid new-player-droid default; 2 published or explicitly selected size; 3 presentation-only, corrected; 4 mechanical, fail closed (P = protected, amendment needed).

| # | Location | Cat | Disposition |
|---|---|---|---|
| 1 | `EncumbranceEngine.js` capacity | 4 | **Fixed** (fail closed). |
| 2 | `droid-trait-rules.js` getDroidSizePackage + getters, getPCDroidDefaultLocomotion | 4 | **Fixed** (null). `getPCDroidStartingConfig` keeps Medium for a NEW player droid only (cat 1). |
| 3 | `droid-part-schema.js getSelfDestructDamage` | 4 | **Fixed** (null). |
| 4 | `droid-actor-sheet.js getDroidActorSize`; `runtime-bugfix-hotfixes.js actorSize` | 4 | **Fixed**. |
| 5 | `droid-builder-view-model.js #calculateSpeed` (`speeds[size] ?? speeds.medium`) | 4 | **Fixed** (printed speed only). |
| 6 | `droid-builder-step.js _calculateLocomotionSpeed`, `droid-draft-builder.js`, `droid-build-quote.js speedOf` | 4 | **Fixed** (Fine/Diminutive column). |
| 7 | `gm-datapad.js:998` | 3 | **Fixed** ("Size Unresolved"). |
| 8 | `DroidCustomizationEngine.getNormalizedDroidProfile` | 3 | Already fixed by #1323. |
| 9 | `droid-builder-step.js:137,299,733,1718`, `final-droid-configuration-step.js:230,486`, `droid-builder-adapter.js:46`, `default-subtypes.js:114,212,259`, `droid-builder-view-model.js:281` | 1 | **Kept**: builder state for a droid being created; Medium is the editable starting selection (decision 5). Not reachable for stock droids, NPCs or imports. Open edge: lines that read `actor?.system?.droidSize` also run for an existing actor entering a builder; risk is low (builder is chargen) and recorded for the live check. |
| 10 | `follower-creator.js:950,951,958,1612,1613,1624`, `follower-confirm-step.js:233`, `droid-initial-installation-service.js:130` (`resolveFollowerDroidInstallation`) | 4 | **Fixed (follow-up PR)**: a follower chassis with no chosen size is no longer written as Medium/speed 6, is shown as 'Size Unresolved' on confirm, and is passed to the install gate as unknown (which accepts nothing). `follower-droid-builder-step.js:138` stays: it is the starting selection of a new follower droid (cat 1). |
| 11 | `droid-suggestion-engine.js:72` | 1 | Kept (suggestions for a droid being built). |
| 12 | `domain/droids/droid-part-schema.js sizeShift` | — | Unreferenced local function; left in place (orphan policy). |
| 13 | `math-utils.js:99` (multiplier table) | 4 | Reached only through EncumbranceEngine, which now passes only a known size. Other callers unaudited. |
| 14 | `item-profile-resolver.js:138` | — | Weapon size, not droid size. Out of scope. |
| 15 | `houserule-flanking.js:50,121,122` | 4 | **Audited, not changed.** House-rule flanking reads `traits.size` for the large-creature rule and size comparison; an unknown size reads as Medium. Whether unknown size blocks flanking or counts as no-modifier is the same ruling as amendment C (it is outside the protected globs, so it can be fixed in a small unprotected PR as soon as that ruling is recorded). |
| 16 | `chat-interaction-bridge.js:87` and its `damage \|\| '1d6'` | 4 **P** | Amendment B. |
| 17 | `scripts/engine/combat/**`: `unarmed-attack-helper.js`, `dual-wield-combat-shape-resolver.js`, `combat-stat-rules.js:78,91,928`, `threshold-engine.js:286`, `scale-engine.js:57`, `combat-option-resolver.js:221`, `grapple-*` | 4 **P** | Amendment C. |
| 18 | `weapon-branch-resolver.js:297`, `combat/utils/combat-utils.js:140`, `combat/swse-combat.js:93` | 4 **P** | Amendment C. |

## 4. GM override provenance design (implemented, unprotected)
Record at `flags.foundryvtt-swse.droidSizeOverride`, written with `system.size` and `system.droidSystems.size` in one `ActorEngine.updateActor` call (the mutation authority; recalculation follows from it):
`{ schema:'swse-droid-size-override-v1', source:'GM_OVERRIDE', size, previousSize:null|prior, originalStatus:'UNRESOLVED', setBy:{id,name}, setAt, reason, history:[earlier records] }`.
- GM only, from the authenticated `game.user`; droid actors only; one of the nine sizes; a reason or supporting source is required.
- Allowed only while the size is unresolved or already a GM override (history kept). A source-backed size is never overridable, so published data cannot be rewritten to make a calculation succeed.
- Labelled "Large (GM override)" on the sheet; never shown as published. The pack record stays unresolved.
- No new write path and no protected file is modified. Players cannot request an override in this PR (no UI for it).

## 5. Protected amendments (drafted, NOT applied)
Graph query for the consumers: `node tools/architecture-context/cli.mjs query --query "droid size fallback combat chat"`; the manifest `data/audits/phase-5c-ratchet/protected-combat-contracts.json` protects `scripts/engine/combat/**`, `scripts/combat/**`, `scripts/items/weapon-branch-resolver.js` and lists `scripts/ui/chat/chat-interaction-bridge.js` by hash. Each amendment needs Doc's explicit approval, failing-first tests, a manifest content-hash update and the `phase-5c-ratchet-baseline-update` label applied by the owner.

**Amendment B (SIZE-FC-B), `chat-interaction-bridge.js`.** `actorSize(actor)` returns `null` when no known size (use `firstKnownDroidSize`); `buildVirtualDroidPartWeapon` returns `null` for a size-scaled part with no damage instead of `damage || '1d6'`; the caller refuses with the Size Unresolved notice. Affected consumer: self-destruct chat damage buttons. Failing-first test: unresolved droid, self-destruct damage button yields no weapon and no roll; today it rolls 1d6 (and Medium's 6d6 when the size is absent).

**Amendment C (SIZE-FC-C), size readers in `engine/combat/**`, `weapon-branch-resolver.js`, `combat-utils.js`.** One shared `resolveActorSizeOrNull(actor)` in `combat-stat-rules.js` (no default); each listed reader consumes it. **Blocked on a rules ruling**, registered as DROID-SIZE-FAILCLOSED-SEMANTICS: for a size-dependent roll or threshold with no size, does the operation refuse, or apply no size modifier? Failing-first tests are specified per reader once ruled (attack size modifier, damage threshold size modifier, grapple size comparison, scale, dual-wield light-weapon check). Consumers: attack roll, threshold, grapple legality, dual wield, weapon branch.

## 6. Ledger entries (for FC-028 and FC-144, draft PR 1325)
- **FC-028** (published droids have no size): status `PARTIAL`. Sourced 171/194 (#1323, ledger above). 23 unresolved by design. Unprotected fail-closed paths and GM override landed in this PR (offline verified, live pending). Not complete: protected combat/chat readers (Amendments B and C), unresolved edge in section 3 rows 9-10, live validation.
- **FC-144** (Store makes every droid Medium): status `PARTIAL`. Store no longer defaults; Store and sheet disclose Size Unresolved with the required notice; purchase stays available and size-independent. Not complete: same protected readers and live validation.
- FC-051 unchanged (chargen quote block; sizes are chosen there).

## 7. Foundry v13 live-validation checklist (all pending; nothing here is FOUNDRY_TESTED)
1. Holopad Store, a sized droid and each of a few of the 23 unresolved: size row; the notice appears only for unresolved; purchase completes at the published price.
2. Open the purchased unresolved droid: sheet chip "Size Unresolved", notice visible, no console errors.
3. Sheet as a player: no "Set size (GM)" button. As a GM: button opens the dialog (confirm the dialog `html` argument shape works; the callback reads `querySelector` and falls back to `html[0]`).
4. GM sets Large with a reason: chip reads "Large (GM override)", flag shows the record, derived stats and encumbrance recalculate, the pack record is unchanged. Set again: history grows. Try a sized stock droid: refusal.
5. Unresolved droid: encumbrance shows Size Unresolved with no heavy-load penalty; Gear tab renders with null thresholds; self-destruct and part attacks decline with the notice; Garage/Bay shows Unresolved and component quotes refuse.
6. Fine and Diminutive stock droid in the Garage: locomotion speeds show the printed "Up to Small" values.
7. Builder: new player droid starts Medium/walking; switch to Small and back with a purchased wheeled locomotion kept and repriced; an unquotable combination blocks Finish with the reason.
8. Export then import a stock droid actor: unresolved stays unresolved; the override flag survives a round trip.
9. A character or NPC with a blank size (non-droid): encumbrance behaviour is as intended (it now also reports Size Unresolved).

## 8. Not done / follow-ups
Amendments B and C (need Doc); rows 9, 13 and 15 of section 3 (builder edges, multiplier table, flanking pending the ruling); player-requested override; UI to show the override reason on the sheet (data is stored).

## 9. Added finding (amendment B work)
`hydrateDroidPart` and `getDroidPartDefinition` slug ids with a rule that removes the word "system", so the overlay-only definitions `self-destruct-system` and `miniaturized-self-destruct-system` never resolve (not listed by `getAllDroidPartDefinitions`, no hydrated `weaponProfile`). Amendment 31 compensates inside the chat bridge. The root fix is in `scripts/data/droid-part-schema.js` (unprotected) but would add two parts to every catalog listing, so it is left as a separate decision.
