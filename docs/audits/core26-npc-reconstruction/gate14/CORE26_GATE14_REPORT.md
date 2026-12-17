# Core 26 — Gate 14: Canonical feat/talent acquisition and choice ownership

**Scope:** Source-backed, read-only V2 Item acquisition projection for the 26 Core Rulebook non-droid NPCs. Runtime certification and Foundry actor imports remain deferred.

**Pinned repository:** `docflowGM/foundryvtt-swse` at `aee4ed9d8f36b4bac50b32bc1e876a86a66df44a`.

**Verified GitHub reference blobs:** `packs/feats.db` `bde912592fb08037543f53d899ea08093f443efe`; `packs/talents.db` `02df9d0d169076136229f1478ecd0ae673471052`; `data/feat-choice-options.json` `8637411574a812fba9f8067fa932c002c2d8a0c9`.

**Source:** 26-record Core Rulebook mechanical rolling ledger (`sourceLedgerSha256: 064d1f59e1932181c7e52745eca5b6fb12fa4a6a0dff1f0eabb8419d4877a435`) with historical Gate 09 actor identity/physical ownership plan. Page references: Core printed pp. 261–284; Core crime lord class/mastermind tree p. 210. The 26 source clauses were carried into a compact transcribed TSV and crosschecked against the rolling ledger's per-NPC clause counts. The unavailable original Gate 06 ownership package has NOT been claimed as recovered.

## Results

| Measure | Established result |
|---|---:|
| Core NPC identities joined to historical Gate09 source IDs | **26 / 26** |
| Source printed feat clauses | **198** |
| Source printed talent clauses | **110** |
| Feat claim rows after expanding 5 two-scope armor proficiencies | **203** |
| Feat **owned Item intents** after scoped selections/repeated Force Training | **274** |
| Talent **claim intents** after multiattack/sneak-attack repetitions | **113** |
| Total projected feature ownership entries | **387** |
| Canonical identities included in pinned lookup (feat/talent) | **44 / 59** |
| Intents with source-provided scopes | **139** |
| Intents with structured/stored selection prepared | **138** |
| Canonical identity + acquisition selection mechanically mapped, with no known blocker | **357** |
| Deferred choice entitlements (Force Training, Linguist) | **19** |
| Source/selector integration blocking instances | **10 across 7 NPCs** |
| Corroborated but not certified printed shorthand | **1** |
| Authenticated real Pack Item hydration in local full checkout | **Not run** |
| Actual rebuilt imported V2 Actors | **0 / 26** |
| Production compendium / GitHub mutations | **0** |

**Important distinctions:** The 113 talent entries contain one undefined printed `Wanted Alive` reference, so only **112** of those claims have an existing V2 Item identity. The 387 entries are planned acquisition instances, not 387 fully materialized Items. The local files are *not* importable Actor packs.

### Exact expansion rules

- A printed `Weapon Proficiency (lightsabers, simple weapons)` becomes two separate owned selections of the *one canonical* `Weapon Proficiency` feat. No duplicate feat definitions.
- `Armor Proficiency (light, medium)` becomes the actual distinct canonical light and medium feat variants. Five source NPCs require this split, reconciling 198 original printed feat clauses to the prior 203-row feat crosswalk.
- `Skill Focus (Deception, ... )` and `Skill Training (Deception, Pilot)` become separate feat acquisitions with independent V2 selected choices. Canonical Knowledge skill labels are retained, with source wording preserved separately.
- `Force Training (3)` means **three owned feat acquisitions**. The corresponding Force power picks remain pending and are not invented.
- `Linguist` is owned once per printed acquisition; the derived language entitlement is pending, not a phantom stack of language Items.
- `Multiattack Proficiency (lightsabers x2)` produces two independently identified owned instances of the one canonical Core lightsaber talent for Yoda and Palpatine. The planned per-copy `system.repeatableRank` is 1 or 2, as in the existing progression compiler. The inspected `scripts/combat/multi-attack.js` direct item scanner counts copies for the penalty reduction without multiplying by `repeatableRank` again.
- `Sneak Attack +2d6` for the Core Assassin produces two acquisitions of the canonical Sneak Attack talent, not a fabricated upgraded talent identity.
- Scoped feat choices are canonical group IDs such as `simple`, `heavy-weapons`, `advanced-melee`; printed source scopes are independently retained. The exotic Flamethrower choice is proposed as `{group:'exotic', category:'ranged', weapon:'Flamethrower'}` but remains consumer-review-blocked.
- A printed feat marked with `*` preserves the source's Human bonus feat/trained skill marker; this is not an extra feat acquisition.
- Every proposed owned instance receives a deterministic unique ID and original canonical `Compendium.foundryvtt-swse.<feats|talents>.<canonicalId>` linkage. With a full pinned checkout, the builder clones complete canonical Items; nothing replaces or flattens their `abilityMeta`, `choiceMeta`, effects or original system schema.

### Remaining ten blocking instances

| NPC | Published feature | Blocker |
|---|---|---|
| Padmé Amidala | Wanted Alive | Printed talent reference lacks an official rule definition; cannot create invented Item. |
| Leia Organa | Double Attack | Weapon group not explicitly stated in the feat clause. |
| Lando Calrissian | Double Attack | Weapon group not explicitly stated. |
| Yoda | Double Attack and Triple Attack | Two scoped feat choices absent. |
| Emperor Palpatine | Double Attack and Triple Attack | Two scoped feat choices absent. |
| Boba Fett | Double Attack | Weapon group not explicitly stated. |
| Boba Fett | Exotic Weapon Proficiency (flamethrower) | Exact nested V2 choice shape prepared, but not independently certified across consumers. |
| Stormtrooper | Weapon Focus (blaster rifles) | `blaster rifles` is not a registered generic V2 weapon group; silently broadening to all rifles is unauthorized. |

Seven unspecified Double/Triple Attack choices + one undefined publication + one narrower-than-RAW weapon scope + one nested-exotic integration = **10**.

### Deferred selection pool (not counted among those ten source blockers)

- **14 Force Training acquisitions**, with Force-power suite selections not yet crosswalked/owned.
- **5 Linguist acquisitions**, with language selections not yet reconciled to printed languages and existing language grants.

These 19 are entitlement claims, *not* necessarily 19 missing Items. The selected feats can be owned even though their downstream entitlements are incomplete.

### Source-specific identity findings

- **Crime Lord, printed p.283:** The statblock lists `Minion`, with a 6th-level minion under possessions. The official Core class rules on p.210 name the **Attract Minion** Mastermind talent. This is strong source corroboration for the mapping to canonical Item `2b31cb2ea7ad64b9`, while the original word `Minion` remains preserved. The Crime Lord's 8 character levels yield 6 under both the published three-quarters rule and the incorrect two-level-offset formula at this one level, so this NPC does not by itself prove which formula the engine uses.
- **Canonical Attract Minion data mismatch confirmed separately:** Its pinned benefit contains `heroic level - 2`; the printed Core p.210 rule is **three-quarters of character level, rounded down**. The minion-creation subsystem and talent Item must be repaired together, not just the Item's visible text.
- **Boba Fett's Notorious:** The Bounty Hunter tree Item (`c67cbd59abd1cc53`) is used, not the different Crime Lord talent of the same name.
- **Han Solo's Keep It Together:** Use the Core Item (`b7d5a1bc3d40b964`), not the separate Scum and Villainy talent.
- **Multiattack Proficiency (rifles):** The Core record `5ec84c7e500601e4` has `abilityMeta.mechanicsMode = choice_required` / `requiresSelectedChoice = true` even though the talent is fixed to rifles and repeatable. This is a metadata inconsistency requiring a targeted owner/consumer review.
- **Feat choice metadata:** The pinned metadata for `Coordinated Attack`, `Dodge`, `Quick Draw`, `Rapid Shot`, `Rapid Strike` and `Extra Rage` indicates `abilityMeta.requiresSelectedChoice = true`. This appears to conflate acquisition choices with use-time context or no choice. It is recorded as a review candidate, not changed silently.

### Calculation boundary

This Gate does not overwrite BAB, defenses, skills, attacks, HP or source printed statistics. The Gate 11 source/class BAB differences **Vader +17 vs class-derived +18** and **Grievous +13 vs +14** remain open, with no artificial -1 applied. Gate 12's planned physical ownership is carried forward unchanged (64 weapons, 12 armor, 55 equipment claim rows / 60 equipment units). The full 26-Actor calculated-V2 test will follow **after** actual V2 Items, scopes, Force powers, classes and equipment are assembled.

### Verification performed

**22/22 offline unit tests pass** using synthetic canonical Item fixtures and the complete 26-NPC printed clause ledger. They cover per-NPC counts, scope partitioning, knowledge skill choices, distinct rank ownership, immutable originals, canonical Item deep clone preservation, deterministic owned IDs, missing source scope blocking, exact duplicate-name disambiguation, 26-Actor identity joins, and lack of premature certification. Real `--repo` hydration is supported but intentionally gated by exact Git blob checks and **was not executed**, because the pinned full source checkout was unavailable here.

**Next:** Recover/reconcile Gate 06 if available; adjudicate seven source-unspecified Double/Triple choices via printed attack references without inventing a feat selection; confirm nested Exotic choice; resolve the Stormtrooper scoped Focus, the undefined Wanted Alive reference, and outstanding Force/language entitlement selections. Then merge feat/talent Item staging with Gate 09 physical Items and class/species histories to produce complete compendium Actors. Do not auto-activate calculated NPC mode or run live Foundry tests until this ownership contract passes.

**No GitHub writes, production Actor changes, or Foundry runtime tests occurred.**
