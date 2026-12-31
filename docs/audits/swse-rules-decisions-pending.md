# SWSE Rules Decisions Register

**This file holds two independent append-only registers.** Species-migration entries (`SPECIES-RD-###`, this part) come first; the modification-system register (`D-###`, machine-parsed by `tools/lib/modification-runtime.mjs`) follows under its own heading, unchanged. Neither register edits or renumbers the other's entries.

**Append-only.** Entries are never edited or removed once added; a resolution is recorded in the entry's *Resolution* block with the date and implementing commit, and the original question is preserved.

**Decision authority:** project owner. **Claude's recommended ruling:** none unless explicitly requested. See `CLAUDE.md` (Rules Authority Addendum).

**Status vocabulary** (tracked independently per feature): `SOURCE_VERIFIED`, `DATA_RECONCILED`, `MECHANIC_SPECIFIED`, `IMPLEMENTED`, `OFFLINE_TESTED`, `FOUNDRY_TESTED`, `DEFERRED_RULES_REVIEW`.

Source research referenced here is the local-only Phase 4-B species audit (source profile ids such as `UR-2B-04`); it is not committed. Evidence below is paraphrased.

---

## SPECIES-RD-001 — Default publication for species printed in more than one book

| Field | |
|---|---|
| Rules domain | Species / source selection |
| Feature | Which publication a species record represents by default |
| Source | Multi-publication species: Barabel (Scum and Villainy p.155; Galaxy at War p.11), Bith (Galaxy of Intrigue p.11; Threats of the Galaxy p.26), Chadra-Fan (Unknown Regions p.11-12; Legacy Era p.211), Chagrian (Legacy Era p.11; Clone Wars p.159), Chiss (Unknown Regions; Legacy Era p.12; Force Unleashed), Krevaaki (Unknown Regions p.13; Jedi Academy Training Manual p.111), Neimoidian (Core p.285; Galaxy of Intrigue p.18), Yuuzhan Vong (Core p.285; Legacy Era p.16) |
| Evidence | The audit records no authorized player-default publication for any of these species. Publications differ materially in places: Chadra-Fan ability modifiers (+2 Dex/-2 Wis vs -2 Wis/+2 Cha), Bith (+2 Cha, Scent in one book only), Neimoidian (-2 Str/+2 Int/+2 Wis/Pak Pak vs -2 Str/+2 Cha), Krevaaki Fortitude/Carapace typing (see RD-003). |
| Confirmed behavior | Each publication is retained as its own complete snapshot variant (`completeSnapshot`), selectable explicitly. A snapshot never inherits another publication's traits. Existing legacy "alternate" variants are untouched. |
| Unresolved question | Which publication, if any, is the default when a player does not explicitly select one; and whether the species picker should require an explicit publication choice instead of offering a default. |
| Options | None derivable from the sources; this is a project policy decision. |
| Recommended ruling | None |
| Implementation impact | The base (unselected) record of each multi-publication species is still a legacy, unreconciled record. Only grants absent from every audited publication were removed from it. No base record was re-pointed to a publication except as stated in RD-002. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-002 — Yuuzhan Vong base record was re-pointed to Core without authorization

| Field | |
|---|---|
| Rules domain | Species / source selection |
| Feature | Yuuzhan Vong base record (`species-yuuzhan-vong`) |
| Source | Core Rulebook p.285; Legacy Era Campaign Guide p.16 |
| Evidence | The two books print different "Technophobic" traits: Core is a -5 penalty on attack rolls and skill checks made with mechanical weapons or tools; Legacy Era suppresses class-granted starting proficiency in heavy weapons, pistols and rifles. The previous base record mixed the Legacy-style suppression (named "Primitive") with an unprinted "Biotech Proficiency" and a sidecar "Living Technology" restriction. |
| Confirmed behavior | Core p.285 prints Force Immunity (Will-targeting Force effects), Technophobic (-5), Weapon Familiarity (amphistaff with simple-weapon proficiency). Legacy p.16 prints Force Immunity, a starting-proficiency Technophobic, and amphistaffs counting as simple weapons. Neither prints "Biotech Proficiency" or "Living Technology". |
| Unresolved question | **Claude chose Core as the base record in commit `9b6091c` without authorization** (it matched the Core page reference recorded for this species ID). Whether the base should be Core, Legacy, or neither is a source-selection ruling that belongs to the project owner. The Legacy Era profile is available as the snapshot variant `yuuzhan-vong-leg-2c-07`. |
| Options | Core p.285 as base; Legacy p.16 as base; no default (see RD-001). |
| Recommended ruling | None |
| Implementation impact | Default Yuuzhan Vong characters currently are not Primitive (Core). Reverting is a data-only change. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-003 — Krevaaki Carapace: Fortitude bonus type and stacking

| Field | |
|---|---|
| Rules domain | Species / defenses / bonus typing |
| Feature | Carapace (`UR-3B-04-F02`, `JATM-3J-04-F01`) |
| Source | The Unknown Regions p.13; Jedi Academy Training Manual p.111 |
| Evidence | Unknown Regions: +1 natural armor bonus to Reflex Defense and +1 natural armor bonus to Fortitude Defense, each stacking with armor bonus. Jedi Academy Training Manual: +1 natural armor bonus to Reflex and +1 bonus to Fortitude Defense, with the Fortitude bonus type not stated. |
| Confirmed behavior | Both books grant +1 to Reflex and +1 to Fortitude, unconditionally. |
| Unresolved question | The bonus type of the Fortitude bonus in the Jedi Academy Training Manual (natural armor vs unspecified), and whether either bonus stacks with armor bonuses as the Unknown Regions text states. |
| Options | The two printed typings above. |
| Recommended ruling | None |
| Implementation impact | Carapace is **not automated** in either Krevaaki snapshot (text only). The legacy base record keeps its pre-existing Reflex +1 untouched. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-004 — Chagrian Radiation Resistance: bonus type and qualifying attacks

| Field | |
|---|---|
| Rules domain | Species / defenses / conditional bonuses |
| Feature | Radiation Resistance (`LEG-3C-01-F03`, `CW-3H-11-F02`) |
| Source | Legacy Era Campaign Guide p.11; The Clone Wars Campaign Guide p.159 |
| Evidence | Legacy Era: +5 to Fortitude Defense against attacks that inflict radiation damage (no bonus type printed). Clone Wars: +5 species bonus to Fortitude Defense versus radiation damage. |
| Confirmed behavior | A +5 Fortitude Defense bonus that applies only against radiation damage. It is not an unconditional bonus. |
| Unresolved question | The bonus type (untyped vs species), and what qualifies as "attacks that inflict radiation damage" (how the damage type is established for a defense roll). |
| Options | The two printed wordings above. |
| Recommended ruling | None |
| Implementation impact | Not automated. A prose-parsing path had converted the Clone Wars wording into an unconditional +5 Fortitude; audited snapshots no longer automate anything from prose (commit in this batch). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-005 — Bith Evolved Intellect: conflicting mechanics

| Field | |
|---|---|
| Rules domain | Species / Force points / skill checks |
| Feature | Evolved Intellect (`GOI-3G-01-F03`, `TOG-3K-01-F01`) |
| Source | Galaxy of Intrigue p.11; Threats of the Galaxy p.26 |
| Evidence | Galaxy of Intrigue: whenever the Bith spends any Force Point, a temporary Force Point is granted that may be added to an Intelligence-based skill check. Threats of the Galaxy: once per encounter, an Intelligence check's die result may be replaced by 20. |
| Confirmed behavior | Both are Bith traits. They describe different mechanics. Other differences: Galaxy of Intrigue also prints +2 Cha and Scent; Threats of the Galaxy prints Heightened Awareness. |
| Unresolved question | Which mechanic governs when both books are in play, or whether they are alternative publications of the species (see RD-001). |
| Options | Treat as two separate publications (current behavior); other precedence rulings. |
| Recommended ruling | None |
| Implementation impact | Evolved Intellect is not automated in either snapshot. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-006 — Krevaaki base record language token

| Field | |
|---|---|
| Rules domain | Species / languages |
| Feature | Automatic language of the Krevaaki base record |
| Source | The Unknown Regions p.13; Jedi Academy Training Manual p.111 |
| Evidence | Both books print the automatic languages as Basic and Dromnyr. The base record lists Basic and "Kreva". Both "Kreva" and "Dromnyr" exist in the language compendium; the origin of "Kreva" is not documented. |
| Confirmed behavior | The audited snapshots carry Basic and Dromnyr. |
| Unresolved question | Whether the base record's "Kreva" should be replaced by "Dromnyr", kept, or supplemented. |
| Options | Replace; keep; add. |
| Recommended ruling | None |
| Implementation impact | Base record unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-007 — Small-size Stealth bonus authority (Ewok and other Small species)

| Field | |
|---|---|
| Rules domain | Size rules / skills |
| Feature | Small-size Stealth bonus |
| Source | Not a printed Ewok species trait in the audited Core profile (CORE-2A-05). Present only in the repository's name-keyed species sidecar. |
| Evidence | `DefenseCalculator` applies the Small-size Reflex modifier itself. No common size rule applies a Small-size Stealth bonus; Ewok receives +5 Stealth only from its sidecar entry. |
| Confirmed behavior | Ewok's sidecar +5 Stealth is still applied (kept deliberately). The duplicate species +1 Reflex clause was removed because the calculator already applies the size modifier (technical double count). |
| Unresolved question | Which source establishes size modifiers to skills for Small actors, and whether the Ewok sidecar entry should remain once a common rule exists. Other Small species may lack the same published benefit. |
| Options | None derivable without the size table source. |
| Recommended ruling | None |
| Implementation impact | A cross-species size rule is not implemented. No species-specific workaround should be added. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-008 — Automatic Basic language when a species language line omits it

| Field | |
|---|---|
| Rules domain | Species / languages |
| Feature | Automatic languages of audited snapshots |
| Source | Chiss: The Unknown Regions, Legacy Era Campaign Guide p.12, The Force Unleashed Campaign Guide (all three print Cheunh only); Bith: Threats of the Galaxy p.26 (Bith only) |
| Evidence | The audit records the printed automatic languages exactly. Those lines do not list Basic. Other audited species list Basic explicitly (e.g. Chadra-Fan, Bith in Galaxy of Intrigue, Krevaaki). |
| Confirmed behavior | The snapshots grant exactly the printed languages. A snapshot Chiss (all three books) and snapshot Bith (Threats of the Galaxy) therefore do not receive Basic automatically. |
| Unresolved question | Whether a character is intended to know Basic when the printed species language line omits it, and by what authority. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | No Basic is added to those snapshots. The legacy Chiss base record lists Cheunh and Basic and is unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-009 — Chiss base record lists a Charisma penalty that no audited book prints

| Field | |
|---|---|
| Rules domain | Species / ability modifiers |
| Feature | Chiss ability modifiers (`species-chiss`) |
| Source | The Unknown Regions; Legacy Era Campaign Guide p.12; The Force Unleashed Campaign Guide |
| Evidence | All three audited publications print +2 Intelligence and no other modifier. The base record is +2 Int, -2 Cha. |
| Confirmed behavior | The three publication snapshots carry +2 Int only. |
| Unresolved question | Whether the base record's -2 Cha should be removed, retained, or the base record re-pointed (see RD-001). Ability modifiers are Phase 2 authority and affect character creation. |
| Options | Remove; retain. |
| Recommended ruling | None |
| Implementation impact | Base record left unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SPECIES-RD-010 — Krevaaki Conditional Bonus Feat (Unknown Regions p.13): condition not machine-extractable

| Field | |
|---|---|
| Rules domain | Species / bonus feats |
| Feature | Conditional Bonus Feat (`UR-3B-04-F01`) |
| Source | The Unknown Regions p.13 |
| Evidence | The audit states: with Climb trained, the character gains Skill Focus (Climb) as a bonus feat (structured: condition trainedSkill Climb, feat Skill Focus (Climb)). |
| Confirmed behavior | The grant and its condition are explicit in the source. |
| Unresolved question | None about the rule itself. This is recorded because the existing ledger could not extract the structured requirement from the audited paraphrase; the finalizer therefore defers the grant (does not auto-grant) rather than assuming it. Listed so the deferral is not silent. |
| Options | n/a |
| Recommended ruling | None |
| Implementation impact | Not automated in the Unknown Regions Krevaaki snapshot; the description is displayed. Requires a structured feat-grant rule, not a rules ruling. |
| Status | `DEFERRED_RULES_REVIEW` (technical; no rules question) |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-001 — RESOLUTION (appended; the original question above is preserved unchanged)

| Field | |
|---|---|
| Decision | **Approved by the project owner, 2026-10-14:** when a player selects a species that has multiple published species profiles, the V2 character-creation UI presents the verified versions and the player chooses one explicitly. The system never silently selects a sourcebook. |
| Rules as ruled | (1) Each verified version is displayed with its publication/variant name. (2) Differences in racial abilities, traits, languages, movement and other relevant mechanics are shown so the choice is informed. (3) When multiple published profiles exist, an explicit selection is required before creation proceeds; no silent default. (4) A selected version loads that publication's complete profile and inherits nothing from other versions. (5) A species with a single valid profile needs no extra selection. (6) The selected version's stable id is preserved on the actor so leveling, reopening creation and later calculations use the same rules. (7) Existing actors and their configurations are preserved; nothing is migrated or auto-changed. (8) Existing variant ids are preserved. (9) Publication variants are distinct from choices within a profile (e.g. selectable ability modifiers); both are supported and within-profile choices appear after the version. (10) Unverified legacy variants are not presented as authoritative published versions but remain for existing-actor compatibility until their provenance is resolved. (11) The requirement is respected by every species assignment path, including drag-and-drop and character creation. |
| Scope note | RD-002 (the earlier unauthorized Yuuzhan Vong base-record change) remains a separate open compatibility/reconciliation item. This resolution makes no default-publication decision and forces no existing-actor migration. |
| Implementation | Single policy module `scripts/species/species-publication-selection.js`; enforced centrally in `buildPendingSpeciesContext` (every assignment path), surfaced in the existing V2 species step (selector, comparison, confirm gate, restore on reopen), the drag-and-drop handler (version prompt before any plan is built) and the template adapter (a template without a version leaves the species for the player). Followers fail closed (no silent sourcebook). Verified versions exist for: Bith, Chadra-Fan, Chagrian, Chiss, Krevaaki, Neimoidian (Core, Galaxy of Intrigue) and Yuuzhan Vong (Core, Legacy Era). Barabel's two publications are held (natural attacks) so it still has no verified version. |
| Tests | `tests/species-publication-selection.test.mjs` |
| Implementing commit | recorded in the next appended line |
| Status | `OFFLINE_TESTED`; not `FOUNDRY_TESTED` |

**SPECIES-RD-001 — implementing commit:** `1633d8c245e6a7beca188fdfa0f028e6c52a18cc` (RD-001 resolution above; recorded after the commit existed, per the append-only rule).

---

## SPECIES-RD-011 — Legacy overlay variants: publication difference or choice within one profile?

| Field | |
|---|---|
| Rules domain | Species / variant classification |
| Feature | 16 legacy (non-snapshot) variants on 15 species — see `docs/audits/swse-species-variant-audit.md` (e.g. Devaronian Female, Gand Force-Sensitive/Non-Force-Sensitive, Nautolan, Quarren, Pau'an, Jawa/Kaminoan/Noghri/Umbaran alternates) |
| Source | Not mapped to a source profile in the repository data (several carry only a label such as "Canonical alternate species traits"); page references unverified |
| Evidence | The variants override some base fields and inherit the rest from the base record. The repository does not record whether each one is a separate publication or a choice printed inside one profile. |
| Confirmed behavior | Existing actors that recorded these variant ids keep resolving them (legacy overlay). They are never offered as authoritative publication versions (RD-001). |
| Unresolved question | For each variant: is it (a) a within-profile choice that should stay selectable in the existing variant UI, (b) a distinct publication that should be hydrated as a verified snapshot, or (c) unsupported? Not classified here, and nothing is auto-certified. |
| Options | Per-variant classification (a)/(b)/(c) against the audited source profiles, once the owner supplies or confirms the mapping. |
| Recommended ruling | None |
| Implementation impact | Species with 0 verified snapshots keep the existing variant selector and legacy overlay behavior unchanged (Devaronian preserved). Species that also have verified snapshots (Bith, Chadra-Fan, Krevaaki, Neimoidian, Yuuzhan Vong) hide the legacy variant from new selections. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-012 — Barabel: two audited publications, none implementable

| Field | |
|---|---|
| Rules domain | Species / publication coverage |
| Feature | Barabel |
| Source | Scum and Villainy (profile SV-2F-10) and Galaxy at War (profile GAW-2I-01); page evidence in the local-only audit bundle |
| Evidence | Both audited publications present Barabel as a standard playable profile. Neither is hydrated because each carries natural-weapon features the hydration tool does not yet compile. |
| Confirmed behavior | Two publications exist. The existing base record is neither of them verified. |
| Unresolved question | None about the rules; this is a technical hold. Recorded because RD-001 forbids assigning an unverified default to a new character. |
| Options | Hydrate both once natural-weapon support exists; until then selection is blocked. |
| Recommended ruling | None |
| Implementation impact | `knownPublications` on the Barabel record marks it `MULTIPLE_NOT_IMPLEMENTED`: new selection (step, drag-drop, template, follower) is blocked with a message; existing Barabel actors keep working. |
| Status | `DEFERRED_RULES_REVIEW` (technical hold) |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-013 — Skill reroll whose printed text does not say which result to use

| Field | |
|---|---|
| Rules domain | Species / skill reroll |
| Feature | Pa'lowick — Swim reroll (Galaxy of Intrigue, profile GOI-2G-10); Ishi Tib — Swim reroll (The Unknown Regions, UR-2B-03, held for natural weapons) |
| Source | Page references in the local-only audit bundle (GOI-2G-10 / UR-2B-03) |
| Evidence | The audited trait lets the character reroll Swim checks (with a take-10 exception) and the audit records that the block does not state whether the original or the rerolled result must be used. |
| Confirmed behavior | A reroll of Swim checks exists; take 10 on Swim is permitted while distracted or threatened. |
| Unresolved question | Which result is kept. The previous repository data automated "keep the better result"; no audited source supports that. |
| Options | (a) must accept the reroll; (b) keep the better result; (c) player's choice — none is supported by the printed text. |
| Recommended ruling | None |
| Implementation impact | Pa'lowick's Swim reroll is display-only in the snapshot (the earlier unsupported automation is removed). Ishi Tib remains held. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-014 — Basic omitted from the printed language line (additional species)

| Field | |
|---|---|
| Rules domain | Species / languages |
| Feature | Draethos (Knights of the Old Republic, KOTOR-2D-04) and Pa'lowick (Galaxy of Intrigue, GOI-2G-10) automatic languages |
| Source | Page references in the local-only audit bundle |
| Evidence | The audited language lines list only the species' own language. Earlier repository data also granted Basic. This is the same question as SPECIES-RD-008 (Chiss, Bith). |
| Confirmed behavior | The species language is automatic. |
| Unresolved question | Whether Basic is implicitly known when the line omits it (see RD-008). |
| Options | See RD-008. |
| Recommended ruling | None |
| Implementation impact | Snapshots grant only the printed language; Basic is not added. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-012 — RESOLUTION NOTE (appended; the original entry above is preserved unchanged)

| Field | |
|---|---|
| Nature | The Barabel hold was a technical blocker, not a rules question. |
| Resolution | Both audited publications are now verified snapshots (`barabel-sv-2f-10`, `barabel-gaw-2i-01`). Their printed natural attacks are granted through the existing species natural-weapon item path (ledger → `species-natural-weapon` weapon items); the selection policy now requires an explicit version through the existing selector. |
| Tests | `tests/species-natural-weapons.test.mjs`, `tests/species-profile-invariants.test.mjs` |
| Status | `OFFLINE_TESTED`; not `FOUNDRY_TESTED` |

---

## SPECIES-RD-015 — Lugubraa natural attacks: damage types are not printed

| Field | |
|---|---|
| Rules domain | Species / natural weapons |
| Feature | Lugubraa — barbed tentacles (1d6) and teeth (1d4) (The Unknown Regions, UR-2B-13, printed p.135) |
| Source | The Unknown Regions p.135 (page evidence in the local-only audit bundle) |
| Evidence | The audit records die size for both attacks and records the damage type as not printed. |
| Confirmed behavior | Two natural attacks with the stated dice exist. |
| Unresolved question | The damage type of each attack. The natural-weapon item path would otherwise default a type. |
| Options | None supported by the printed text. |
| Recommended ruling | None |
| Implementation impact | The Lugubraa profile is held (not hydrated); the legacy base record is unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-011 — PROGRESS NOTE (appended; the original entry above is preserved unchanged)

| Field | |
|---|---|
| Nature | Provenance was established from the printed profiles in the Phase 4-B audit instead of asking for per-variant rulings. |
| Result | 14 of 16 legacy variants classified from evidence (see `docs/audits/swse-species-variant-audit.md`): 2 duplicates, 2 near-duplicates (language differences only; RD-006/RD-008), 1 within-profile choice (Devaronian, now the existing ability choice inside its verified profile), 9 matching no printed profile (no longer offered for new selections; ids preserved). |
| Still open | Elom and Pau'an are not in the audit inventory, so their variants cannot be verified; they are left unchanged. This is a coverage gap, not a rules question. |
| Decision needed from the owner | None for classification. The owner may veto hiding any "no matching profile" variant from new selections. |
| Status | `OFFLINE_TESTED`; not `FOUNDRY_TESTED` |

---

## SPECIES-RD-016 — Dashade automatic languages: the traits block has no language line

| Field | |
|---|---|
| Rules domain | Species / languages |
| Feature | Dashade (Galaxy at War, GAW-2I-02, printed p.12) |
| Source | Galaxy at War p.12 |
| Evidence | The Species Traits block lists no Automatic Languages entry; nearby narrative text names Dashadi as the Dashade language. |
| Confirmed behavior | Ability modifiers, size, speed and the three printed traits are explicit. |
| Unresolved question | What the automatic languages are: none, Dashadi, or Basic and Dashadi. The audit records this as unresolved, not as none. |
| Options | (a) Dashadi from the narrative text; (b) none, because the traits block lists none. Neither is stated as the species rule. |
| Recommended ruling | None |
| Implementation impact | The Dashade profile is held; the legacy base record is unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-017 — Republic Clone: "+2 to one score" versus the repository's two +1 increases

| Field | |
|---|---|
| Rules domain | Species / ability generation |
| Feature | Republic Clone (The Clone Wars Campaign Guide, CW-2H-10, printed p.91) |
| Source | The Clone Wars Campaign Guide p.91 |
| Evidence | The printed array is Str 15, Dex 13, Con 10, Int 12, Wis 10, Cha 8, and a clone player may choose one ability score to increase by 2 at creation. The existing record instead lets the player distribute two +1 increases like the level-4 step (`allocationMode: level-4-two-abilities`, `maxPerAbility: 1`), flagged for GM approval on override; a separate attribute-step mode `allow_stacked_two` allows +2 to one score. |
| Confirmed behavior | The fixed array and the single choice of +2 are printed. |
| Unresolved question | Whether the repository's default of two +1 increases is an approved house ruling or should follow the printed +2 to one score. |
| Options | (a) printed: +2 to one score; (b) existing default: two +1 increases (house rule); (c) existing `allow_stacked_two` setting. |
| Recommended ruling | None |
| Implementation impact | The profile is held; the existing record and attribute step are unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-018 — Celegian: no land speed printed

| Field | |
|---|---|
| Rules domain | Species / movement |
| Feature | Celegian (Jedi Academy Training Manual, JATM-2J-02, printed p.106) |
| Source | Jedi Academy Training Manual p.106 |
| Evidence | The block prints fly 6 squares (hover) and swim 10 squares and no land speed. |
| Confirmed behavior | Fly 6 and swim 10. |
| Unresolved question | Whether a Celegian has no land speed or a default one; the audit says not to default it. |
| Options | None supported by the printed text. |
| Recommended ruling | None |
| Implementation impact | The profile is held; snapshot speed requires an explicit finite number. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-019 — Killik: size varies by individual and is GM-defined

| Field | |
|---|---|
| Rules domain | Species / size |
| Feature | Killik (The Unknown Regions, UR-2B-12, printed p.131) |
| Source | The Unknown Regions p.131 |
| Evidence | Typical sizes are Small, Medium, Large and Huge (extremes Fine and Colossal); the printed baseline modifiers apply to Medium Killiks, and size-specific modifiers need an instance-specific profile. |
| Confirmed behavior | Medium baseline modifiers, speed 6, natural armor +1 Reflex, 1d6 slashing claws. |
| Unresolved question | How size is chosen at creation and which modifiers and speed changes apply to other sizes. |
| Options | None stated as a creation rule. |
| Recommended ruling | None |
| Implementation impact | The profile is held; hydrating only the Medium baseline would present a partial species. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

---

## SPECIES-RD-017 — PROGRESS NOTE (appended; the original entry above is preserved unchanged)

| Field | |
|---|---|
| Result | Republic Clone is now a verified profile (`republic-clone-cw-2h-10`) carrying the printed fixed array (Str 15, Dex 13, Con 10, Int 12, Wis 10, Cha 8) and the printed single +2 (`bonusValue: 2`). |
| Behavior kept | How the attribute step lets the player spend the bonus is the repository's existing, documented behavior (`docs/species-phase4-special-attribute-rules.md`: two +1 increases, one per ability by default, with the `allow_stacked_two` mode available). Its allocation fields are carried over from the existing record unchanged. No ruling record approving it as a house rule was found, so the default is not changed here. |
| Still needed from the owner | Whether the attribute step's default for new Republic Clone characters should follow the printed "+2 to one score". |
| Status | `DEFERRED_RULES_REVIEW` (default allocation only); profile `OFFLINE_TESTED` |

---

## SPECIES-RD-019 — RESOLUTION NOTE (appended; the original entry above is preserved unchanged)

| Field | |
|---|---|
| Result | The Unknown Regions prints a separate "Killiks of Medium size" block (p.131). It is hydrated as `killik-ur-2b-12`; its description states that other sizes are GM-defined and not automated. |
| Still open | Size-specific modifiers and speed for other sizes (the book directs the GM to Table 16-2 and the Creature Generator) are not implemented and need a design decision, not a rules invention. |
| Status | Medium profile `OFFLINE_TESTED`; other sizes `DEFERRED_RULES_REVIEW` |

---

## SPECIES-RD-018 — ENGINEERING NOTE (appended; the original entry above is preserved unchanged)

| Field | |
|---|---|
| Finding | The derived character speed reads `system.speed` and falls back to 6 when it is absent; `system.speciesMovement` (fly, swim) is stored but not consumed by derived movement. A species without a printed land speed therefore cannot be represented without either inventing a walking speed or changing derived movement. |
| Decision | Celegian stays held. Needed: derived movement that consumes fly/swim/hover, and an explicit "no land speed printed" state. Language comprehension (Basic understood, not spoken) has no schema either. |
| Status | `DEFERRED_RULES_REVIEW` plus a technical movement-schema gap |

---

## SPECIES-RD-018 — SECOND ENGINEERING NOTE (appended; earlier entries preserved unchanged)

| Field | |
|---|---|
| Investigation | The only place a missing land speed could be handled is the shared derived-speed code (`scripts/actors/v2/character-actor.js` `baseSpeed`, used by every character): with no `system.speed` it yields the generic default 6; with 0 it yields an immobile walk speed. Neither is stated by the book. |
| Question for the owner | For a species printed with fly and swim speeds but no land speed, should the derived Walk speed be shown as absent ("—"), 0, or should the character use another printed mode as its primary speed? This changes shared movement display, so it is a design decision, not a data fix. |
| Engineering that is ready once decided | Snapshot `speed: null` with an explicit "land speed not printed" marker; apply/revoke of the printed fly/swim/hover modes; a derived-speed branch for the marker. |
| Status | `DEFERRED_RULES_REVIEW` |

---

## SPECIES-RD-017 — PROJECT OWNER RULING (appended; the original question and progress note above are preserved unchanged)

| Field | |
|---|---|
| Decision | **Option A, approved by the project owner:** Republic Clone characters follow the published Clone Wars Campaign Guide rule — the fixed array Str 15, Dex 13, Con 10, Int 12, Wis 10, Cha 8 plus exactly +2 to ONE chosen ability score. Splitting that bonus into two +1 increases is not permitted under the canonical rule. |
| Scope | Default for new Republic Clone characters. Existing characters keep their stored ability scores (nothing is recomputed). The earlier two-separate-+1 allocation remains available only as the explicitly labelled optional house rule `republicCloneAbilityAllocation = two_different_plus_one` (GM house-rule setting). |
| Verification of `allow_stacked_two` | `allow_stacked_two` is the global level-up setting `abilityIncreaseAllocationMode`; it permits either +2 to one ability or +1 to two, so it cannot express the canonical rule. Raising `maxPerAbility` to 2 alone would still accept a split. The canonical mode therefore adds `singleScore: true`. |
| Implementation | Snapshot `republic-clone-cw-2h-10` abilityChoice: `allocationPoints 2`, `maxPerAbility 2`, `singleScore true`, with `houseRuleAllocation` naming the optional setting. The existing Attribute step enforces it (`_resolveSpeciesAllocation`, `_canAdjustSpeciesFixed`, completion requires one score); no new UI. The house rule is registered in `houserule-settings.js`, `houserules-manifest.js` and `settings-defaults.js`. |
| Tests | `tests/species-republic-clone-allocation.test.mjs` (canonical default, every score a legal single choice, no split, stepping back, house-rule mode, existing characters untouched; mutation-checked) and `tests/species-source-pinned.test.mjs` |
| Implementing commit | recorded in the next appended line |
| Status | `OFFLINE_TESTED`; not `FOUNDRY_TESTED` |

**SPECIES-RD-017 — implementing commit:** `c8e6b64f4d691041c347fa1e2b98e28cd0f9b027` (ruling above; recorded after the commit existed, per the append-only rule).

---

## SPECIES-RD-018 — PROGRESS NOTE: movement and language infrastructure (appended; earlier entries preserved unchanged)

| Field | |
|---|---|
| Result | The shared movement authority (`scripts/species/species-movement.js`) now represents "land speed not printed" as its own state: `system.speed = null` with `system.speciesLandSpeedUnspecified = true`, printed fly/swim/hover modes in `system.speciesMovement`, derived `speed.walk/base/total = null` (never 0, never 6) with the printed modes exposed, and the speed-modifier engine no longer adjusts a walk speed that does not exist. The ledger's generic initial walk speed of 6 is overridden by the explicit marker. Ordinary walking species are unchanged. Replacement, A-B-A and idempotent re-application are tested. |
| Languages | `languageRestrictions` (`understand-only`) is now first-class data on snapshots and Core base records (Celegian, Wookiee and Gamorrean Basic), stored in `flags.swse.speciesLanguageRestrictions`, revoked with the species, queryable through `scripts/species/species-languages.js`. Other audited restrictions (speak only, sign language only) are not modelled and remain display text. |
| Profile | Celegian is hydrated as `celegian-jatm-2j-02` (Jedi Academy Training Manual p.106: "Speed: Fly 6 squares (hover), swim 10 squares"; "Basic (understand only)"). |
| Still for the owner | How gameplay should treat a character with no walk speed beyond the displayed modes (for example, whether a "move" action uses the primary printed mode, and what the sheet/token speed shows). Nothing here decides that: the sheet shows the printed modes and no walk speed. No new owner ruling is recorded. |
| Related finding | `flags.swse.speciesLanguages` was never populated (the pending context copies `ledger.languages` only when it is an array; it is an object). Not changed here because the language step reads the ledger directly. |
| Status | Infrastructure and profile `OFFLINE_TESTED`; gameplay semantics `DEFERRED_RULES_REVIEW` |

---

## SPECIES-RD-015 — SOURCE SEARCH NOTE (appended; earlier entries preserved unchanged)

| Field | |
|---|---|
| Evidence searched | The Unknown Regions Lugubraa species traits (printed p.135): "barbed tentacles (1d6 points of damage) and dangerous teeth (1d4 points of damage)"; the Lugubraa stat block lists "Melee barbed tentacle +13 (1d6+1)". Every other sourcebook text searched has no Lugubraa entry. No damage type is printed anywhere in the supplied text. |
| Result | The hold stands. No default type is assigned. |
| Status | `DEFERRED_RULES_REVIEW` |

---

## SPECIES-RD-016 — SOURCE REVIEW NOTE (appended; earlier entries preserved unchanged)

| Field | |
|---|---|
| Evidence | Galaxy at War's Dashade sidebar line reads "Languages: Dashadi"; the species traits block has no Automatic Languages line. In the same book, the sidebar "Languages" line and the traits-block "Automatic Languages" line are different things: Lurmen's sidebar names only Lurmen while its automatic languages are Basic and Lurmese; Taung and Zygerrian have both lines. Dashade is the only profile in the book with the sidebar line and no traits-block line. |
| Distinction | A sidebar language is what the species speaks (narrative); an automatic language is a creation-time grant. The book gives no rule connecting the two. |
| Result | The hold stands. Neither Dashadi nor Basic is granted automatically without an owner ruling. |
| Status | `DEFERRED_RULES_REVIEW` |

---

## SPECIES-RD-020 — Near-Human trait mechanism (O'reenian, generic Near-Human)

| Field | |
|---|---|
| Decision ID | SPECIES-RD-020 |
| Rules domain | Species creation — near-Human generation system |
| Feature | O'reenian (and the generic "Near-Human" pack record) |
| Source | Unknown Regions, "Creating Near-Humans" with Table 1-4 (Near-Human Traits) and Table 1-5 (Near-Human Variants) in Chapter 1, and the O'reenian entry in the Unknown Regions gazetteer (text-file lines 1452-1700 and 18910; printed page numbers are not recoverable from the text export and need PDF confirmation) |
| Evidence | The system starts from the Human species and says to select one trait from Table 1-4, "replacing either the bonus trained skill or the bonus feat that Humans normally receive", then one to three cosmetic variants from Table 1-5. The O'reenian entry says O'reenians "have the following traits and variations: Heightened Awareness, Persistent, Eye Variation (black irises), and Skin Color (orange)" and that their native tongue is based on a very old dialect of Bocce. |
| Confirmed behavior | Table 1-4 describes Heightened Awareness as "Can reroll a Perception check" and Persistent as "Can reroll an Endurance check". |
| Unresolved question | (1) Two traits are listed for O'reenians although the generation text replaces one Human feature per selected trait choice; the book does not say whether both Human features (bonus trained skill and bonus feat) are replaced. (2) No Automatic Languages line is printed for O'reenians and none is given for the near-Human system, so whether Basic is granted is not printed. (3) Whether a generic near-Human selector (choose trait and variants) should exist as a playable species is a product decision. |
| Options (source-supported) | For (1): replace both Human features, or replace one and keep the other. For (2): the Human species' printed Basic, or no automatic language line. |
| Recommended ruling | none |
| Implementation impact | O'reenian stays as an unhydrated pack record (no complete snapshot). No near-Human mechanism is implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## SPECIES-RD-021 — "speak only" language restriction (Ewok)

| Field | |
|---|---|
| Decision ID | SPECIES-RD-021 |
| Rules domain | Species languages |
| Feature | Ewok Automatic Languages |
| Source | Core Rulebook, Ewok Species Traits (text-file line 2017; "Automatic Languages: Ewokese (speak only)"); printed page needs PDF confirmation |
| Evidence | The line grants Ewokese with the parenthetical "speak only". Wookiee prints "Basic (cannot speak)" and Celegian prints "Basic (understand only)", both of which have first-class restriction data. |
| Confirmed behavior | Ewoks have Ewokese as their only printed automatic language. |
| Unresolved question | Which abilities "speak only" withholds: reading and writing only, understanding (it is not the same as "cannot read"), or something else. The Core text excerpt does not define the term. |
| Options (source-supported) | None can be chosen from the text: no rule in the local text defines "speak only". |
| Recommended ruling | none |
| Implementation impact | Ewok keeps Ewokese as a plain language with no restriction data; the printed qualifier is not represented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## SPECIES-RD-022 — Neimoidian (Galaxy of Intrigue) Deception conditional feat: "trained feat" wording

| Field | |
|---|---|
| Decision ID | SPECIES-RD-022 |
| Rules domain | Species conditional bonus feats |
| Feature | Neimoidian, Galaxy of Intrigue Species Traits, "Conditional Bonus Feats" (text-file line 1402; printed page needs PDF confirmation) |
| Evidence | The text reads that a Neimoidian "with Deception as a trained feat" gains Skill Focus (Deception), and that a Neimoidian trained in Persuasion gains Skill Focus (Persuasion). The Phase 4-B audit records the Deception wording as probably a typographical error and says not to rewrite it as settled errata. The Core Rulebook profile of the same species (separate publication) prints Deception only. |
| Confirmed behavior | The Persuasion grant is worded as a trained-skill condition. |
| Unresolved question | Whether "trained feat" for Deception should be applied as "trained skill" (an unauthorized reading of a printed wording). |
| Options (source-supported) | Apply the Deception grant as printed-but-read-as-trained-skill; apply only the Persuasion grant; apply neither until errata is confirmed. |
| Recommended ruling | none |
| Implementation impact | The GOI snapshot keeps both grants as display-only text; the Core snapshot's Deception grant is unaffected. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## SPECIES-RD-023 — Chagrian (Clone Wars): "breathe normally in water" versus "can't drown"

| Field | |
|---|---|
| Decision ID | SPECIES-RD-023 |
| Rules domain | Species environmental traits |
| Feature | Chagrian Breathe Underwater, Clone Wars Campaign Guide (text-file line 15149) versus Legacy Era Campaign Guide (text-file line 725) |
| Evidence | The Legacy Era text prints "As amphibious creatures, Chagrians can't drown in water" (the same wording Core uses for other amphibious species, which the engine maps to the drowning immunity). The Clone Wars text prints "Chagrians can breathe normally in water". |
| Confirmed behavior | Both publications print a Breathe Underwater trait. |
| Unresolved question | Whether the Clone Wars wording carries the same drowning immunity as the "can't drown" wording. |
| Options (source-supported) | Treat the two wordings as equivalent; or keep the Clone Wars trait as text only. |
| Recommended ruling | none |
| Implementation impact | The Legacy Era snapshot applies the drowning immunity; the Clone Wars snapshot does not (display-only), so the publications stay independent. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## SPECIES-RD-015 — CLOSEOUT NOTE (appended; earlier entries preserved unchanged)

| Field | |
|---|---|
| Source re-check | Unknown Regions Lugubraa traits (text-file area around the species entry; printed p.135) still print "barbed tentacles (1d6 points of damage) and dangerous teeth (1d4 points of damage)" with no damage type; the stat block "Melee barbed tentacle +13 (1d6+1)" prints none either. No other local book mentions Lugubraa attacks. There is no canonical answer in the text. |
| Action | The profile `UR-2B-13` is now hydrated as the sole Lugubraa snapshot with the two natural attacks left as display text: no weapon item, no ledger natural weapon, no damage type. Ability modifiers, Lugubraal, the Improved Damage Threshold bonus feat and the other traits are unaffected. The exception is limited to this profile by an explicit allowlist in the hydrator (`DISPLAY_ONLY_UNTYPED_NATURAL_ATTACKS`) and pinned by `tests/species-held-profiles.test.mjs`. |
| Still for the owner | Which damage type(s) the barbed tentacles and teeth deal (or whether the printed absence means the type is chosen elsewhere). Until then the attacks are not automated. |
| Status | Profile `OFFLINE_TESTED`; the two natural attacks `DEFERRED_RULES_REVIEW` |

---

## SPECIES-RD-016 — CLOSEOUT NOTE: smallest decision (appended; earlier entries preserved unchanged)

| Field | |
|---|---|
| Evidence | Galaxy at War Dashade species traits (GAW-2I-02, printed p.12) have no Automatic Languages line; the sidebar prints "Languages: Dashadi". In the same book the other species' sidebar and Automatic Languages lines are separate and the traits-block line is the creation grant. The existing species record applies `["Dashadi"]` (legacy data, no Basic) and no complete snapshot exists. |
| Smallest decision | What should a new Dashade character receive automatically? (A) Dashadi only — exactly what the legacy record does today; (B) Basic and Dashadi; (C) none. |
| Recommended resolution (requested by the project owner) | (A): it changes nothing for existing or new characters, matches the only printed language statement, and invents no Basic grant. |
| Not done | No snapshot is created and no language is changed until the owner answers. Pinned by `tests/species-held-profiles.test.mjs` (never Basic). |
| Status | `DEFERRED_RULES_REVIEW` |

---

# SWSE Rules Decisions — Pending Register

**Append-only.** Entries are never deleted or overwritten. When the project owner rules, the original question is preserved and the ruling, date and implementing commit are added under **Resolution**.
**Authority:** the project owner decides every entry. **Recommended ruling is "None" unless the owner explicitly asks for one.** An entry is a deferral, not a decision, and nothing in it authorizes any implementation.
**Status of every open entry:** an open entry carries one or both of two review statuses (revision 2, 2026-10-14; entry IDs and original text are unchanged):

- `PENDING_SOURCE_VERIFICATION` — the published rules text for the question has not yet been fully examined and certified. This is a research gap, not a rules ambiguity. Incomplete registry coverage never implies that the published rules are ambiguous. The work is source examination (reading the cited pages and recording exact publication identity, printed page and evidence). It does not need an owner ruling.
- `DEFERRED_RULES_REVIEW` — the source *has* been examined and a genuine ambiguity, contradiction between authorities, or a policy decision remains. Only this status needs the project owner. It may be reached for an entry only after that entry's source examination is complete, and the examination result is recorded here.

An entry may carry both statuses (for example, part of the question is a research gap while another part is already a policy question). Moving an entry from `PENDING_SOURCE_VERIFICATION` to `DEFERRED_RULES_REVIEW`, to resolved, or to closed is done by appending to **Resolution**, never by rewriting history. The classification row added to each entry below is an addition; the original `Status` rows are retained as written (they predate the distinction and are superseded by the classification row).
**Evidence rule:** each entry records only what the merged v1.5 registry (`data/audits/modification-rolling-authority-v1.5.json`, SHA-256 `7be42741…3d00`), the merged Phase 0/1a/1b documents, or the owner's rulings establish. Page numbers are the registry's printed pages. Where a fact is the registry's claim and not independently re-verified here, the entry says so.

Seeded 2026-10-14 from the modification-system work (Phases 0–1b, G1 and the V2 replacement design package).

---

## D-001 — Installing and removing an upgrade

| Field | Content |
|---|---|
| Rules domain | Modification procedure (weapon, armor, equipment) |
| Feature | Installing and removing an upgrade (registry procedure `sv-install-remove-upgrade`) |
| Source | *Scum and Villainy* p. 39 |
| Evidence | Registry status `RULES_OUTLINE_REVIEWED`. The registry's description: Mechanics DC, time, scratch-built costs, install failure, removal and failure consequences "depend on source table". |
| Confirmed behavior | An install/remove procedure exists and has a DC, a time, a cost basis, and failure and removal consequences. |
| Unresolved question | The exact DC, time, scratch-built cost, failure consequence and removal consequence values and conditions are not certified in the registry. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Any V2 install/remove flow that rolls, charges time or cost, or applies failure outcomes; the rules content of the install service. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine *Scum and Villainy* p. 39 (and the cross-referenced table text) and record the DC, time, scratch-built cost basis, install-failure and removal consequences with page evidence. The registry only records that these values "depend on source table"; it records no ambiguity. Becomes `DEFERRED_RULES_REVIEW` only if the examined text is itself ambiguous or conflicts with another authority. |
| Ledger scope | component=installProcedure; definitions=ALL |
| Source examination log | 2026-10-14: OCR layer of the cited pages examined; shape of the procedure confirmed, numeric values illegible, PDF page image needed. Still open; blocker not lifted. See `docs/audits/d-001-install-remove-source-examination.md`. |
| Source examination log (PDF) | 2026-10-14: printed page 39 image supplied by the independent reviewer (SHA-256 `fa4c7131829212cec52bb8fd887402aafbdb4b0a9cb6cdfaa246db0d79ca9fc1`) inspected directly; Table 2-2 and the Installing Upgrades / removal text transcribed and reconciled in `docs/audits/d-001-install-remove-pdf-verification.md`. The earlier OCR note is preserved unchanged. |
| Blocker lifted | source=Scum and Villainy printed page 39 (Table 2-2: Upgrade Installation and the Installing Upgrades text), verified against the page image; evidence=docs/audits/d-001-install-remove-pdf-verification.md sections 3-6 and the 76 installProcedure specification records in data/modifications/specification-records-v1.json |
| Resolution (source) | The installation DC and time table, the scratch-built cost rule, the failure and retry rule, ordinary and expedited removal, and slot recovery are verified from the printed page. The page governs Scum and Villainy Tables 2-3/2-4/2-5 upgrade options with a fixed printed upgrade-point value (76 typed definitions). The installation procedure of every other typed definition is tracked by D-013; the points the page leaves undefined are tracked by D-014. This is a source resolution, not an owner ruling. |
| Decision authority | Project owner |
| Resolution | |

## D-002 — Stripping an item feature for a slot

| Field | Content |
|---|---|
| Rules domain | Modification procedure (weapon, armor) |
| Feature | Stripping an item (registry procedure `sv-stripping-item`) |
| Source | *Scum and Villainy* pp. 37–38 |
| Evidence | Registry status `RULES_OUTLINE_REVIEWED`: "Strip allowed significant feature to gain a slot with certified drawbacks; not free numeric bonus." The merged Phase 1a contract (section 6, D16) records that the general rules restrict repeating a method for gaining slots unless an exception permits it. |
| Confirmed behavior | Stripping a significant feature can gain a slot, with drawbacks, and is not a free bonus. |
| Unresolved question | Which features on which individual weapons or armor qualify; what the drawbacks are; whether more than one strip may count; no per-host feature evidence exists in the registry. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Any strip grant. Phase 1a already fails closed (a recorded strip is `unresolved`, never `+1`); the V2 structural service and any host-evidence input are blocked. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine *Scum and Villainy* pp. 37–38 for which features qualify, the stated drawbacks, and the repeat-method restriction already noted from the Phase 1a contract. No ambiguity is recorded in the registry. Phase 1a D16 (fail closed) stays in force until certification. |
| Decision authority | Project owner |
| Resolution | Interim: Phase 1a D16 (fail closed). Not a final ruling. |

## D-003 — Increasing an item's size

| Field | Content |
|---|---|
| Rules domain | Modification procedure (weapon, armor) |
| Feature | Increase size (registry procedure `sv-increase-size`) |
| Source | *Scum and Villainy* pp. 38–39 |
| Evidence | Registry status `RULES_OUTLINE_REVIEWED`: "Increase size for slot grant and published restrictions; the effect applies once unless explicit exception." |
| Confirmed behavior | A size increase grants a slot; it applies once unless an explicit exception exists; published restrictions exist. |
| Unresolved question | Exactly what a size increase changes on weapons versus armor (for example whether armor weight class changes), and the published restrictions' content. The repository's two writers disagree: one rewrites the armor class, the other only records the flag (Phase 0 audit). |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | The V2 structural service and the armor stock-class derivation. Phase 1a counts a canonical size increase once (verified `+1`) and leaves armor stock class unrecoverable without trusted input. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine *Scum and Villainy* pp. 38–39 for what a size increase changes on weapons and on armor and for the published restrictions. The disagreement between the repository's two writers is an engineering inconsistency (resolved by the replacement, not by a rules ruling) unless the printed text itself is ambiguous. |
| Decision authority | Project owner |
| Resolution | |

## D-004 — Retractable Stock slot cost

| Field | Content |
|---|---|
| Rules domain | Weapon upgrade |
| Feature | Retractable Stock (`sv-retractable-stock`) |
| Source | *Scum and Villainy* p. 42, Table 2-4 |
| Evidence | Registry slot cost is `conditional` with possible costs 0 or 1 and "Requires specific source-text examination"; mechanical certification `PENDING_RULES_TEXT`. |
| Confirmed behavior | The printed slot cost is conditional, zero or one. |
| Unresolved question | The condition that selects 0 versus 1. |
| Options | 0 or 1, as printed. No condition is certified. |
| Recommended ruling | None |
| Implementation impact | Slot accounting for this upgrade (never certified; remains unresolved). |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine *Scum and Villainy* p. 42 and Table 2-4 for the condition selecting a slot cost of 0 or 1. The registry says only that specific source-text examination is required. |
| Ledger scope | component=cost; definitions=sv-retractable-stock |
| Decision authority | Project owner |
| Resolution | |

## D-005 — Universal upgrades: which hosts they attach to

| Field | Content |
|---|---|
| Rules domain | Universal upgrades (weapon, armor, equipment) |
| Feature | The 16 *Scum and Villainy* Table 2-3 universal upgrades: Cheater, Cloaked, Droidification (excluded scope), Dual Gear, Electrograpple Handle, Environmental Sealing, Extra Power Source, Memory Upgrade, Memory Upgrade, Advanced, Miniaturized, Recognition System, Remote Activation, Secret Compartment, Silverplate, Spring Loaded, Storage Capacity |
| Source | *Scum and Villainy* Table 2-3 (for example p. 41 for Cheater) |
| Evidence | For these 16 rows the registry marks domain applicability `CONDITIONAL_UNVERIFIED` for equipment (15 typed domains), weapon (11) and armor (9); mechanical certification `PENDING_RULES_TEXT`; audit blockers `RULES_TEXT_NOT_CERTIFIED`, `DOMAIN_APPLICABILITY_NOT_CERTIFIED`. |
| Confirmed behavior | Slot costs and prices are table-verified. |
| Unresolved question | Which of weapons, armor and equipment each universal upgrade may be installed on, and each upgrade's detail rules. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Accounting and installation of these 16 upgrades in any domain (per the Phase 1b contract they stay blocked). |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine each Table 2-3 upgrade's printed text for permitted hosts and detail rules. No ambiguity is recorded; applicability is simply not yet certified. |
| Ledger scope | component=hostPrerequisites; definitions=sv-cheater,sv-cloaked,sv-dual-gear,sv-electrograpple-handle,sv-environmental-sealing,sv-extra-power-source,sv-memory-upgrade,sv-memory-upgrade-advanced,sv-miniaturized,sv-recognition-system,sv-remote-activation,sv-secret-compartment,sv-silverplate,sv-spring-loaded,sv-storage-capacity |
| Decision authority | Project owner |
| Resolution | |

## D-006 — Modifications with no printed price

| Field | Content |
|---|---|
| Rules domain | Modification acquisition and pricing |
| Feature | Componentization (Basic and Deluxe); Excellent Kit purchased quality |
| Source | *Galaxy of Intrigue* p. 68 (Componentization); *Rebellion Era Campaign Guide* p. 43 (Excellent Kit) |
| Evidence | Registry price type `not_stated` for `goi-componentization-basic`, `goi-componentization-deluxe` and `reb-excellent-kit-purchased-quality`. The registry notes the existing catalogue value `0` is not a certified free price. Owner ruling: an unstated price is unknown, never zero. |
| Confirmed behavior | The price is not printed; it is unknown. |
| Unresolved question | How the V2 system should handle acquiring or installing a modification whose price is not printed (for example whether the owner or GM sets a price, or the item is not purchasable). |
| Options | None supported by source evidence. |
| Recommended ruling | None |
| Implementation impact | The purchase and install flow for these modifications. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `DEFERRED_RULES_REVIEW` — The source has been examined by the registry: the price is not printed, so it is unknown (owner ruling: never zero). The remaining question — how the V2 system handles acquiring or installing a modification whose price is not printed — is a policy decision, not a research gap. A fresh check that the cited pages indeed print no price may be recorded under Resolution but is not a prerequisite. |
| Ledger scope | component=cost; definitions=goi-componentization-basic,goi-componentization-deluxe,reb-excellent-kit-purchased-quality |
| Decision authority | Project owner |
| Resolution | Partial, prior: price is unknown, never `0` (owner ruling). The handling flow remains open. |

## D-007 — Computerized Interface Scope and Night Vision Device

| Field | Content |
|---|---|
| Rules domain | Weapon/equipment modification |
| Feature | Computerized Interface Scope; Night Vision Device |
| Source | Unverified. The compliance audit located a Computerized Interface Scope in the *Rebellion Era Campaign Guide* (OCR only: a 2,000 credit, 0.5 kg weapon-mounted scope); no source was located for Night Vision Device. |
| Evidence | Both exist in the repository catalog and effect map but have no definition in the v1.5 registry. |
| Confirmed behavior | None established by certified evidence. |
| Unresolved question | Whether each is a published modification, its slot cost, and its host. |
| Options | None. |
| Recommended ruling | None |
| Implementation impact | These two catalog entries. Owner ruling: neither is added nor deleted until the source is verified. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — A source has not been located for Night Vision Device and the *Rebellion Era Campaign Guide* entry for Computerized Interface Scope is OCR-only. Locate and verify the printed entries. Existing owner ruling (keep as is until verified) stands. |
| Decision authority | Project owner |
| Resolution | Interim: keep as is until verified (owner ruling). |

## D-008 — Tech Specialist device extra slot

| Field | Content |
|---|---|
| Rules domain | Tech Specialist |
| Feature | Trait `tech_device_upgrade_slot` ("Additional Upgrade Slot") in the Tech Specialist service |
| Source | *Starships of the Galaxy* p. 21 (Tech Specialist table) |
| Evidence | The registry states the service-only device extra slot is not certified by the printed table. |
| Confirmed behavior | None. |
| Unresolved question | Whether this trait exists in the published rules and whether it grants capacity. |
| Options | None. |
| Recommended ruling | None |
| Implementation impact | The trait's slot effect (Phase 1a treats it as `unverified`, never capacity). |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine the *Starships of the Galaxy* p. 21 Tech Specialist table and surrounding text to establish whether the trait is published and what it grants. |
| Decision authority | Project owner |
| Resolution | |

## D-009 — Superior Tech traits

| Field | Content |
|---|---|
| Rules domain | Tech Specialist |
| Feature | The 14 in-scope "superior tier" traits in the Tech Specialist service (armor 6, device 4, weapon 4) |
| Source | Not certified in the registry |
| Evidence | The registry states Superior Tech is not certified and holds no definition for these traits (compliance audit D4). Owner ruling: uncertified Superior Tech traits are preserved and not expanded. |
| Confirmed behavior | None. |
| Unresolved question | Source certification of each trait. |
| Options | None. |
| Recommended ruling | None |
| Implementation impact | These traits in the V2 Tech Specialist consumer (preserved as is, not expanded, not newly automated). |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Locate and certify the Superior Tech source text for each of the 14 traits. Existing owner ruling (preserve, do not expand) stands. |
| Decision authority | Project owner |
| Resolution | Interim: preserve, do not expand (owner ruling). |

## D-010 — Three Legacy Era templates: composition with other modifications

| Field | Content |
|---|---|
| Rules domain | Templates |
| Feature | `legacy-biotech-host-template`, `legacy-weapon-template-antiquated`, `legacy-weapon-template-refitted` |
| Source | *Legacy Era Campaign Guide* pp. 66, 100, 101 |
| Evidence | Registry stacking policy `SOURCE_CONSTRAINTS_FURTHER_COMPOSITION_TESTS_NEEDED` (the other 23 published templates carry the certified KOTOR governance, `KOTOR_TEMPLATE_ONE_NONEXEMPT_BY_DEFAULT`). |
| Confirmed behavior | Each template's printed price and effect text is recorded in the registry. |
| Unresolved question | How these three compose with other templates and upgrades. The registry flags that further source tests are needed and does not record the specific gap. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Applying these templates alongside any other template or upgrade. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine *Legacy Era Campaign Guide* pp. 66, 100, 101 and record the specific composition constraints. The registry flags that further source tests are needed but does not record a specific ambiguity. |
| Ledger scope | component=hostPrerequisites; definitions=legacy-biotech-host-template,legacy-weapon-template-antiquated,legacy-weapon-template-refitted |
| Decision authority | Project owner |
| Resolution | |

## D-011 — Lightsaber accessory allowance and crystal pools

| Field | Content |
|---|---|
| Rules domain | Lightsabers |
| Feature | Lightsaber construction accessories and focusing crystals (registry procedure `jedi-saber-construction`; 10 accessory definitions with stacking policy `LIGHTSABER_ACCESSORY_ALLOWANCE_PENDING_RECONCILIATION`) |
| Source | *Jedi Academy Training Manual* pp. 54, 60 |
| Evidence | Procedure status `LEAD_PENDING_CERTIFICATION`: "Chassis+focusing crystal+special accessory allowance distinct from standard upgrade slots; do not assume stacking." The packaged `upgradeSlots = 1` on crystals and accessories is not proof of a general slot cost. |
| Confirmed behavior | These pools are distinct from standard upgrade slots. |
| Unresolved question | The accessory allowance count and its relation to Tech Specialist, and whether chassis capacity exists as a pool. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Any lightsaber pool accounting (Phase 1a never certifies a lightsaber) and the V2 lightsaber consumer. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine *Jedi Academy Training Manual* pp. 54 and 60 for the accessory allowance count, crystal pools and the Tech Specialist relation. May become `DEFERRED_RULES_REVIEW` if the printed text is ambiguous about stacking. |
| Ledger scope | component=cost; slotPools=lightsaber-primary-crystal,lightsaber-accessory |
| Decision authority | Project owner |
| Resolution | |

## D-012 — Powered armor stock slots

| Field | Content |
|---|---|
| Rules domain | Armor |
| Feature | Stock upgrade capacity of powered armor |
| Source | *Scum and Villainy* p. 37 |
| Evidence | The registry's outline text reads "medium and powered armor 2" and omits heavy armor; printed p. 37 gives light 1, medium 2, heavy 3 (reviewer-verified, the Phase 1a baseline). No shipped armor sets `isPoweredArmor`. |
| Confirmed behavior | Light 1, medium 2, heavy 3 (Phase 1a). |
| Unresolved question | Precedence between a powered armor's powered status and its weight class when they imply different stock capacity. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Capacity of powered armor (Phase 1a leaves it unresolved). |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Re-examine *Scum and Villainy* p. 37 for what the printed text says about powered armor. The registry outline text omits heavy armor and differs from the printed baseline, which indicates an incomplete outline rather than an established ambiguity. Becomes `DEFERRED_RULES_REVIEW` only if the page gives no precedence rule between powered status and weight class. |
| Decision authority | Project owner |
| Resolution | |

## D-013 — Installation procedure of definitions not governed by Scum and Villainy page 39

| Field | Content |
|---|---|
| Rules domain | Modification procedure (weapon, armor, equipment) |
| Feature | Installation and removal of every typed definition, released family by family. The verified page-39 procedure governs 76 of them (released by the first Partial lift row); 156 remain |
| Source | Varies by definition. For the eight Knights of the Old Republic Table 5-6 accessories: *Knights of the Old Republic Campaign Guide* pp. 75-76 (OCR layer: "upgrade slot cost … for use with the gear enhancement system in Scum and Villainy"). Others: their own publications |
| Evidence | `docs/audits/d-001-install-remove-pdf-verification.md` section 6: Table 2-2 is keyed on upgrade points, the Upgrade Points column of Scum and Villainy Tables 2-3/2-4/2-5. Nothing on page 39 extends it to other publications' items. The registry ties the eight KOTOR accessories to the Scum procedure through `procedureRefs`, which is the registry's claim and is not independent verification. `sv-retractable-stock` is a Scum upgrade whose upgrade points are conditional (0 or 1), so its Table 2-2 row cannot be selected until D-004 is resolved |
| Confirmed behavior | None for these definitions beyond what each publication's own procedure (where the registry certifies one) states |
| Unresolved question | Which installation and removal procedure, if any, governs each of these definitions, and with which values |
| Options | None supported by certified evidence |
| Recommended ruling | None |
| Implementation impact | `installProcedure` stays unverified for the typed definitions not released by a **Partial lift** row (156 today); they cannot become runtime-selectable. A definition or certified family is released only by an appended `Partial lift` row naming the parent definitions with `source=` and `evidence=` (the evidence must cite an existing repository file); editing the pinned scope row, or the ledger alone, releases nothing |
| Status | `PENDING_SOURCE_VERIFICATION` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Examine each publication's own installation rules (for the KOTOR accessories, pp. 75-76 in the PDF) and record, per definition or certified family, whether the Scum page-39 procedure applies, releasing it through an appended `Partial lift` row. Becomes `DEFERRED_RULES_REVIEW` only if the examined text is ambiguous or conflicting |
| Ledger scope | component=installProcedure; definitions=ALL |
| Partial lift | definitions=sv-cheater,sv-cloaked,sv-dual-gear,sv-electrograpple-handle,sv-environmental-sealing,sv-extra-power-source,sv-memory-upgrade,sv-memory-upgrade-advanced,sv-miniaturized,sv-recognition-system,sv-remote-activation,sv-secret-compartment,sv-silverplate,sv-spring-loaded,sv-storage-capacity,sv-bayonet-ring,sv-bipod,sv-double-trigger,sv-ion-charger,sv-missile-load,sv-neutronium-reinforcement,sv-overload-switch,sv-pulse-charger,sv-rangefinder,sv-rapid-recycler,sv-slinker,sv-sniper-switch,sv-targeting-scope-standard,sv-targeting-scope-low-light,sv-aquatic-adaptation,sv-armorplast,sv-climbing-claws,sv-diagnostics-system,sv-environmental-systems,sv-gyro,sv-helmet-package,sv-holoshroud,sv-integrated-equipment-1-slot,sv-integrated-equipment-2-slots,sv-integrated-equipment-5-slots,sv-integrated-equipment-10-slots,sv-internal-generator,sv-jump-servos,sv-powered-exoskeleton,sv-radiation-shielding,sv-armor-rangefinder,sv-ready-harness,sv-repulsorlift,sv-shadowskin,sv-shadowskin-reflec,sv-shield-generator-sr5,sv-shield-generator-sr10,sv-shockweb,sv-vacuum-seals,sv-vacuum-seals-improved,sv-weapon-mount; source=Scum and Villainy printed page 39 (Table 2-2: Upgrade Installation and the Installing Upgrades text), verified against the page image; evidence=docs/audits/d-001-install-remove-pdf-verification.md section 6 (governance reconciliation) |
| Source examination log (KOTOR accessories) | 2026-10-15: *Knights of the Old Republic Campaign Guide* Weapon and Armor Accessories text (OCR layer; no page image available) examined for the eight Table 5-6 accessories. It gives their upgrade slot costs "for use with the gear enhancement system in Scum and Villainy" and states no installation or removal procedure, neither adopting nor excluding Table 2-2. No Partial lift proposed; the eight definitions stay blocked. See `docs/audits/d-013-kotor-accessories-source-examination.md`. |
| Decision authority | Project owner |
| Resolution | |

## D-014 — Points the printed installation and removal rules leave undefined

| Field | Content |
|---|---|
| Rules domain | Modification procedure (weapon, armor, equipment) |
| Feature | Gaps in the Scum and Villainy printed-page-39 installation and removal procedure (D-001) |
| Source | *Scum and Villainy* printed page 39, "Installing Upgrades" and Table 2-2 (examined: see `docs/audits/d-001-install-remove-pdf-verification.md` section 5) |
| Evidence | The page was examined directly. It states each rule below only as quoted; it does not define the listed points |
| Confirmed behavior | The explicit rules of section 5 of the verification document |
| Unresolved question | (1) What monetary cost an installation attempt has, so that a retry "costs half as much as the original attempt" has a basis. (2) Expedited removal when the table time is already the shortest increment (10 minutes), and the 1 week example the page does not print. (3) What "deactivated" means mechanically and whether a deactivated or failed-installation upgrade occupies a slot. (4) The state after a failed installation beyond "doesn't work properly". (Whether a skill-training, tool or workshop requirement applies is a source-research question, tracked separately as D-015) |
| Options | None supported by the page. Other publications' text could settle parts of (1)-(4); that would be research, not an owner decision |
| Recommended ruling | None |
| Implementation impact | A V2 executor must not implement retry pricing, expedited removal at the shortest increment, deactivation effects, or failed-installation state until these are resolved. **Machine-enforced:** the 76 governed typed definitions carry this entry as an open `installProcedure` blocker, so their `installProcedure` has verified published facts (`SOURCE_VERIFIED`) but is never `MECHANIC_SPECIFIED`, cannot take implementation evidence, and cannot become runtime-selectable until the entry is lifted (an owner ruling is required) |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `DEFERRED_RULES_REVIEW` — The source has been examined and is silent on items (1)-(4); they are genuine gaps in the printed rule |
| Ledger scope | component=installProcedure; definitions=sv-cheater,sv-cloaked,sv-dual-gear,sv-electrograpple-handle,sv-environmental-sealing,sv-extra-power-source,sv-memory-upgrade,sv-memory-upgrade-advanced,sv-miniaturized,sv-recognition-system,sv-remote-activation,sv-secret-compartment,sv-silverplate,sv-spring-loaded,sv-storage-capacity,sv-bayonet-ring,sv-bipod,sv-double-trigger,sv-ion-charger,sv-missile-load,sv-neutronium-reinforcement,sv-overload-switch,sv-pulse-charger,sv-rangefinder,sv-rapid-recycler,sv-slinker,sv-sniper-switch,sv-targeting-scope-standard,sv-targeting-scope-low-light,sv-aquatic-adaptation,sv-armorplast,sv-climbing-claws,sv-diagnostics-system,sv-environmental-systems,sv-gyro,sv-helmet-package,sv-holoshroud,sv-integrated-equipment-1-slot,sv-integrated-equipment-2-slots,sv-integrated-equipment-5-slots,sv-integrated-equipment-10-slots,sv-internal-generator,sv-jump-servos,sv-powered-exoskeleton,sv-radiation-shielding,sv-armor-rangefinder,sv-ready-harness,sv-repulsorlift,sv-shadowskin,sv-shadowskin-reflec,sv-shield-generator-sr5,sv-shield-generator-sr10,sv-shockweb,sv-vacuum-seals,sv-vacuum-seals-improved,sv-weapon-mount |
| Decision authority | Project owner |
| Resolution | |

## D-015 — Skill, tool and workshop requirements for installing upgrades

| Field | Content |
|---|---|
| Rules domain | Modification procedure (weapon, armor, equipment) |
| Feature | Who may make the Table 2-2 Mechanics check, and with what tools |
| Source | *Scum and Villainy* printed page 39 (Installing Upgrades); *Saga Edition Core Rulebook*, Mechanics skill (the registry's note cites printed page 68) |
| Evidence | Page 39 says only "make a Mechanics check" and mentions an "overheated workshop" descriptively. The OCR layer of the Core Rulebook (`reference/sourcebooks/Core Rulebook_djvu.txt`, lines 6833-6990, legible here) shows the Mechanics skill headed "Trained Only"; its listed uses (Disable Device, Handle Explosives, Jury-Rig, Modify Droid, Recharge Shields, Regulate Power, Repair, Repair Droid, Repair Object) do not include installing an equipment upgrade; "requires tool kit" is attached to Modify Droid, Repair and Repair Droid only; the skill's Retry paragraph says a Mechanics check can usually be retried. OCR is not the final authority |
| Confirmed behavior | None certified. Reading from OCR only: the Mechanics skill is Trained Only; neither source states a tool-kit or workshop requirement for Table 2-2 installation |
| Unresolved question | Whether the Core Rulebook's Trained Only property and any tool requirement apply to the Table 2-2 check, confirmed against the PDF page (and whether the Core Rulebook lists an upgrade use at all) |
| Options | None. This is a source-verification task, not an owner decision, unless the confirmed text conflicts with page 39 |
| Recommended ruling | None |
| Implementation impact | The executor must neither enforce nor waive a training or tool requirement until verified. **Machine-enforced:** the 76 governed typed definitions carry this entry as an open `installProcedure` blocker |
| Status | `PENDING_SOURCE_VERIFICATION` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Read the Core Rulebook Mechanics entry in the PDF and record the Trained Only property and every tool requirement verbatim, with printed page. Becomes `DEFERRED_RULES_REVIEW` only if the confirmed text is ambiguous or conflicts with page 39 |
| Ledger scope | component=installProcedure; definitions=sv-cheater,sv-cloaked,sv-dual-gear,sv-electrograpple-handle,sv-environmental-sealing,sv-extra-power-source,sv-memory-upgrade,sv-memory-upgrade-advanced,sv-miniaturized,sv-recognition-system,sv-remote-activation,sv-secret-compartment,sv-silverplate,sv-spring-loaded,sv-storage-capacity,sv-bayonet-ring,sv-bipod,sv-double-trigger,sv-ion-charger,sv-missile-load,sv-neutronium-reinforcement,sv-overload-switch,sv-pulse-charger,sv-rangefinder,sv-rapid-recycler,sv-slinker,sv-sniper-switch,sv-targeting-scope-standard,sv-targeting-scope-low-light,sv-aquatic-adaptation,sv-armorplast,sv-climbing-claws,sv-diagnostics-system,sv-environmental-systems,sv-gyro,sv-helmet-package,sv-holoshroud,sv-integrated-equipment-1-slot,sv-integrated-equipment-2-slots,sv-integrated-equipment-5-slots,sv-integrated-equipment-10-slots,sv-internal-generator,sv-jump-servos,sv-powered-exoskeleton,sv-radiation-shielding,sv-armor-rangefinder,sv-ready-harness,sv-repulsorlift,sv-shadowskin,sv-shadowskin-reflec,sv-shield-generator-sr5,sv-shield-generator-sr10,sv-shockweb,sv-vacuum-seals,sv-vacuum-seals-improved,sv-weapon-mount |
| Source examination log | 2026-10-15: Core Rulebook printed pages 68 and 70 inspected from supplied images (printed page 69 was not supplied; the page-68 image was uploaded twice). Verified: Mechanics is Trained Only; kit requirements attach to specific uses (security kit: Disable Device; tool kit: Modify Droid, Repair, Repair Droid); no listed use is installing an equipment upgrade; no source states a tool or workshop requirement for Table 2-2. Page 69 is OCR-only, so D-015 stays open and no lift is proposed. See `docs/audits/d-015-mechanics-requirements-source-examination.md`. |
| Decision authority | Project owner |
| Resolution | |
| Source examination log (complete PDF) | 2026-10-15: independent source reviewer re-opened the uploaded Core Rulebook PDF (printed pp. 60, 68, 69 and 70) and Scum and Villainy PDF (printed pp. 37-41), verified source and page hashes, and compared the exact Mechanics check and Table 2-2 text. Core p. 69 contains explosives procedures and no equipment-upgrade installation rule. The Core Mechanics check is Trained Only. Neither the Core listed use rules nor the S&V upgrade procedure impose a universal installation tool-kit or workshop prerequisite. Core taking 10 is conditional, and taking 20 fails the standard no-failure-penalty condition for this procedure. Independently verified details and citations are in docs/audits/d-015-mechanics-complete-visual-source-reconciliation.md. Optional GM take-10/20 and facility/tool adjustments are separately documented house-rule directions, not published mechanics. |
| Blocker lifted | source=Core Rulebook printed pages 60 and 68-70 (Mechanics) and Scum and Villainy printed pages 37-41 (Installing Upgrades and Table 2-2); evidence=docs/audits/d-015-mechanics-complete-visual-source-reconciliation.md and docs/audits/d-015-source-certification-release-acceptance-checklist.md |
| Resolution (source) | The D-015 source-verification question is answered for its exactly scoped 76 typed definitions. The installer performing Table 2-2 check is trained in Mechanics. The examined books do not state a universal tool kit or workshop prerequisite for that operation; requirements explicitly attached to other Mechanics uses are not silently transferred. General Core take-10/take-20 conditions remain source rules, distinct from optional GM house-rule overrides. This resolution does not specify a complete installation mechanic, lift D-014, certify prices/hosts/effects, make any definition selectable, or authorize G6. |

## EQ-001 — Action cost of changing a drawn weapon between EQUIPPED, READIED or other appendages

| Field | Content |
|---|---|
| Rules domain | Equipment posture (weapon draw / stow / ready) |
| Feature | Moving a weapon that is already drawn between the EQUIPPED (held) and READIED (wielded, combat-ready) postures, or changing which appendages hold it |
| Source | Not located. The existing project authority `resolveActionCost('drawOrHolsterWeapon')` prices only drawing from, and holstering to, the stowed state (Move Action; Swift with Quick Draw per existing feat metadata) |
| Evidence | The legacy single drawn/stowed boolean never distinguished EQUIPPED from READIED, so no existing implementation or cited source prices a change between two drawn states. The clean-break posture model (E3-A4) introduced the distinction |
| Confirmed behavior | STOWED -> drawn and drawn -> STOWED use the existing draw/holster cost authority |
| Unresolved question | Whether, and at what action cost, a drawn weapon may be moved between EQUIPPED, READIED or different appendages |
| Options | None supported by a located source |
| Recommended ruling | None |
| Implementation impact | `equipment-state-coordinator.js` returns `DEFERRED_RULES_REVIEW` (decision id EQ-001) for any intent that changes a drawn weapon to another drawn configuration; nothing is written or spent. Stowing first and drawing again is the only supported path |
## V-P2-01 — Spendable Emplacement Points of a canonical hull

| Field | Content |
|---|---|
| Rules domain | Vehicle modification (Shipyard) |
| Feature | Spendable Emplacement Points of a canonical hull |
| Source | Published vehicle records `modifications.emplacementPointsTotal` (3 of 429: kotor-amalgamated-hyperdyne-578-r-space-transport = 4, kotor-arakyd-industries-lethisk-class-armed-freighter = 3, kotor-corellia-stardrive-quartermaster-class-supply-carrier = 2); special-rule text on unused/unspent Emplacement Points for sotg-corellian-yt-1300-transport, sotg-sorosuub-cutlass-9-patrol-fighter, sotg-kuat-systems-engineering-firespray-31-patrol-craft. |
| Evidence | The other 426 records state no Emplacement Point figure. Three state a figure labelled a total. Three Starships of the Galaxy entries mention unused/unspent Emplacement Points in special-rule text. |
| Confirmed behavior | A few hulls publish an EP figure or mention unused EP. |
| Unresolved question | Whether a published `emplacementPointsTotal` is the points available to spend or the hull's total including stock equipment; how to treat the 426 hulls with no published figure. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | `DEFAULT_VEHICLE_INSTALLATION_RULES.resolveEpBudget` denies every install (`EP_BUDGET_UNKNOWN`). No canonical hull can be modified until ruled. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification | `PENDING_SOURCE_VERIFICATION` for the vehicle-modification rules text (EP formula by size) plus a policy question for hulls with no figure. |
| Decision authority | Project owner |
| Resolution | |

## V-P2-02 — Provenance of data/vehicle-modifications catalog

| Field | Content |
|---|---|
| Rules domain | Vehicle modification (Shipyard) |
| Feature | Provenance of data/vehicle-modifications catalog |
| Source | `data/vehicle-modifications/*.json` (187 rows: id, category, emplacementPoints, availability, sizeRestriction, cost, costType, effect text). |
| Evidence | No row carries a book or printed page. Pricing includes `base`, `flat`, `multiplier` and `modifier` cost types; effects are free text. |
| Confirmed behavior | Rows exist with EP, availability and size restrictions. |
| Unresolved question | Which rows match a published source and are certified; how `base`/`multiplier`/`modifier` cost types resolve to credits; whether size restrictions such as bare 'Colossal' include frigate/cruiser/station hulls. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Planner requires a `certification` block (MECHANIC_SPECIFIED, book, page) on a row, accepts only `flat` costs, and returns SIZE_AMBIGUOUS for the bare-Colossal/subtype cases. No row currently qualifies. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification | `PENDING_SOURCE_VERIFICATION` (row-by-row certification) and `DEFERRED_RULES_REVIEW` (size subtype and cost-type policy). |
| Decision authority | Project owner |
| Resolution | |

## V-P2-03 — Removal refund, install procedure and stat effects

| Field | Content |
|---|---|
| Rules domain | Vehicle modification (Shipyard) |
| Feature | Removal refund, install procedure and stat effects |
| Source | Legacy `vehicle-system-definitions.js` uses an uncertified 0.5 resale multiplier and fixed stat deltas; D-001 covers the install/removal procedure for items. |
| Evidence | No certified source for vehicle resale value, install time/DC, or how a modification's effect stacks with printed values. |
| Confirmed behavior | None. |
| Unresolved question | Refund on uninstall; install time/DC/failure; stacking and bonus type for effects on defenses, speed, damage reduction and shields. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Uninstall moves no credits and reports `refundPolicyDecided:false`; effects are not applied to effective stats (only EP/cost are tracked). |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification | `PENDING_SOURCE_VERIFICATION`, linked to D-001. |
| Decision authority | Project owner |
| Resolution | |

## V-P2-04 — Evidence required to certify a physical mount

| Field | Content |
|---|---|
| Rules domain | Vehicle weapon installation |
| Feature | Evidence required to certify a physical mount |
| Source | Printed firing groups carry `mountKeys: []` and 'Physical mounting, weapon bindings and firing arcs NOT CERTIFIED'. |
| Evidence | Stock weapon mount identity, arc, battery membership and operator are unpublished or unreviewed for these records. |
| Confirmed behavior | Printed attack groups are reference-only. |
| Unresolved question | What evidence suffices for a mount (the planner currently requires mountKey, arc, operatorRole and book/page evidence) and whether a purchased weapon may be executable at all. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | Weapon installs are denied without mount evidence; even with it the ledger entry is `executable:false`. Enabling execution is P4-D. |
| Status | `RESOLVED_OWNER_RULING` |
| Review classification | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | Owner ruling 2026-11-02: a GM may certify the physical mount and assign the firing arc of a NEWLY INSTALLED starship weapon. The mount stores its identity, arc, operator, GM approval and audit provenance, and is recorded as GM-adjudicated (never as published/printed evidence). The weapon's mechanics (damage, EP, cost, availability, size) must still be independently source-verified. Existing stock attack groups remain reference-only and gain no authorization. A GM-approved mount is necessary but not sufficient: every other attack validation still applies. |

## V-P4-01 — Vehicle size modifier on top of printed Initiative

| Field | Content |
|---|---|
| Rules domain | Vehicle Initiative |
| Feature | `SWSECombatDocument._getVehicleSizeModifier` (Colossal -10, Gargantuan -5, Huge -2, Large -1) added to a vehicle's Initiative formula |
| Source | Published vehicle records `abilities.initiativePrinted` (all 429); the code table has no cited book/page |
| Evidence | Every record prints an Initiative modifier (e.g. Incom T-65B X-wing, *Core Rulebook* p. 178: +7). The code adds a size modifier on top of the actor's Initiative skill total; its origin is not cited. |
| Confirmed behavior | The printed Initiative is the vehicle's Initiative modifier. Implemented in P4-B: source-backed vehicles use it as the base in `SWSEInitiative` and `swse-combat`. |
| Unresolved question | Whether a size modifier applies in addition to the printed Initiative, and if so which table is authoritative. |
| Options | None supported by certified evidence. |
| Recommended ruling | None |
| Implementation impact | The existing size modifier is left unchanged and still applies to source-backed vehicles on top of the printed value. A ruling may remove or replace it. |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification | `PENDING_SOURCE_VERIFICATION` — examine the vehicle Initiative text in the Core Rulebook. |
| Decision authority | Project owner |
| Resolution | |

## V-P5-01 — Emplacement point pool of a newly designed stock frame

| Field | Content |
|---|---|
| Rules domain | Custom starship construction |
| Feature | Emplacement point pool of a newly designed stock frame |
| Source | *Starships of the Galaxy*, Stock Ships (printed pp. 53-54) |
| Evidence | Each stock frame row lists an "Emplacement Points" figure (e.g. superiority fighter 5, frigate 50). The text uses that figure only in the rule for worsening a category (gain 10% of it per 25% worsened). |
| Confirmed behavior | Frames and their statistics are published; systems are added with the modification rules. |
| Unresolved question | Whether the frame figure is the pool available for added systems. |
| Options | Stated in the question; neither is a recommendation. |
| Recommended ruling | None |
| Implementation impact | `DEFAULT_CONSTRUCTION_RULES.resolveFrameEpPool` returns unknown; a design cannot add systems until ruled (a bare frame validates). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## EQ-002 — Identical weapons held together in one hand (held-together groups)

| Field | Content |
|---|---|
| Rules domain | Equipment posture / occupancy (modeling blocker) |
| Feature | Holding several identical small weapons (e.g. sticks, as in the existing `heldGroupOf` / `heldTogetherOptions` wielding-size feature) in a single hand |
| Source | Existing project feature in `scripts/items/weapon-runtime/wielding-size.js` and `fire-state-store.js` (`heldGroupOf`, `heldTogetherOptions`); no printed page was located for the underlying rule in this change |
| Evidence | The legacy implementation grouped identical weapons by a stored equipped flag and an `isOffhand` marker. The clean-break occupancy model (E3-A2) assigns each weapon its own appendage ids and has no representation of several weapons sharing one appendage |
| Confirmed behavior | None for the clean-break model. The legacy grouping depended on retired fields (equipped booleans, `isOffhand`) that WP5 forbids as authorities |
| Unresolved question | Whether and how several identical weapons may share one appendage, and how that is recorded in `system.weaponOccupancy` (a data-shape decision with rules content: group size, which member is the attacking weapon, and the per-member posture) |
| Options | None supported by a located source |
| Recommended ruling | None |
| Implementation impact | WP5 fails closed: `heldGroupOf` treats only the primary weapon as held and returns `member-not-equipped` for others; `heldTogetherOptions` offers no candidates. No grouped-hold bonus or penalty is computed from any inferred group. Held-together tests assert this documented fail-closed behavior |
## V-P5-02 — Starship Designer design time rounding

| Field | Content |
|---|---|
| Rules domain | Custom starship construction |
| Feature | Starship Designer design time rounding |
| Source | *Starships of the Galaxy*, feat "Starship Designer" |
| Evidence | Minimum 30 days and DC 25, adding 1 to the DC and 1 day for every additional 100,000 credits of final cost beyond the first 100,000. |
| Confirmed behavior | The 30-day/DC 25 base and the 100,000-credit step. |
| Unresolved question | Whether "every additional 100,000" counts full or started increments. |
| Options | Stated in the question; neither is a recommendation. |
| Recommended ruling | None |
| Implementation impact | `designTime` requires the rounding from the rules seam; without it the result is `DESIGN_TIME_ROUNDING_UNRULED`. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## EQ-003 — Weapons with no established hand-wielding class cannot be READIED (worn weapons, vehicle-scale weapons)

| Field | Content |
|---|---|
| Rules domain | Equipment posture / grip (modeling blocker) |
| Feature | Worn weapons (Combat Gloves, Shockboxing Gloves, Stunning Gauntlet, wrist weapons) and weapons whose canonical size gives no hand-wielding class for the wielder (e.g. Tactical Tractor Beam) |
| Source | Canonical weapon registry (`data/weapons/canonical-weapon-registry.json`) declarations for the named identities; no printed page was located that states how these are held, readied or kept "in hand" |
| Evidence | The grip resolver (E3-A3) leaves these weapons `indeterminate` (`worn-weapon-configuration-uncertified`, or no size classification), so the effective-posture resolver (E3-A5) never establishes READIED. The legacy boolean treated them as simply "equipped" |
| Confirmed behavior | Worn / unclassified weapons are never verified READIED. Mounted / worn certification was deferred by the project owner |
| Unresolved question | How a worn weapon or a weapon without a wielding class becomes ready (and therefore which rules keyed to a "wielded" weapon apply to it): categorical disarm protection of gloves and gauntlets, control maintenance for the tractor beam, reaction and effect eligibility |
| Options | None supported by a located source |
| Recommended ruling | None |
| Implementation impact | WP5 fails closed: such weapons are not ready, so effects with `application: 'equipped'`, reactions, weapon-control maintenance and disarm-protection checks keyed to a ready weapon do not apply to them. The declarations themselves (e.g. `cannotBeDisarmed`) are unchanged data. Tests assert the fail-closed behavior |
## V-P5-03 — Non-starship vehicles

| Field | Content |
|---|---|
| Rules domain | Vehicle modification and construction |
| Feature | Non-starship vehicles |
| Source | Searched all 14 sourcebook texts |
| Evidence | The modification chapter is for starships (cost modifiers start at Huge). One weapon (the discord missile launcher, *Threats of the Galaxy*) may be installed on "any vehicle or starship of Huge size or larger". No procedure for walkers, tanks or speeders was found. |
| Confirmed behavior | Starship modification and construction rules. |
| Unresolved question | Whether ground/air vehicles are supported at all, and if so only as GM homebrew. |
| Options | Stated in the question; neither is a recommendation. |
| Recommended ruling | None |
| Implementation impact | Hulls without a published cost modifier are refused (`HULL_SIZE_HAS_NO_PUBLISHED_COST_MODIFIER`). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## EQ-002 — Addendum 1 (2026-10-19, E4-C1 WP5-C1): source verification and reclassification

Append-only. The original EQ-002 entry above is unchanged.

| Field | Content |
|---|---|
| Published mechanic | `SOURCE_VERIFIED` — *Galaxy at War*, printed p. 36 (Darkstick): a character proficient with darksticks may hold several in one hand; the group counts as one weapon dealing 2d8 instead of 1d6; more than two add no damage. (Verified from the supplied sourcebook text extraction, not from a rendered PDF page.) |
| Implemented behavior | Not certified. No group is honoured |
| Model / design | Unresolved. The gap is a technical representation, not an absent printed rule |
| Temporary handling | Fail-closed remains in effect: `heldGroupOf` / `heldTogetherOptions` honour no group; the grouped profile is unselectable |
| Required model properties (not an approved schema) | A source-governed composite wielding group: explicit member Item identities; explicit chosen appendage and grouping; eligibility limited by canonical published equipment identity and proficiency; one effective weapon/attack source for the qualifying group; group-aware occupancy verification instead of arbitrary appendage sharing; no duplicate attack generation or damage/effect stacking; correct behavior when a member is dropped, thrown, transferred or removed. Not every collection of identical weapons may share a hand |
| Future acceptance tests | Required: `data/audits/equipment-acceptance-debt.json` item `EQ-002/darkstick-group` |
| Status | `SOURCE_VERIFIED` (mechanic) / `DEFERRED_RULES_REVIEW` → model certification pending |

## EQ-003 — Addendum 1 (2026-10-19, E4-C1 WP5-C1): source reconciliation

Append-only. The original EQ-003 entry above is unchanged. EQ-003 covers distinct published mechanisms, not one universal exemption.

| Item | Source (printed page) | Established behavior |
|---|---|---|
| Combat Gloves | *Saga Edition Core Rulebook* p. 121 | Worn; +1 damage on successful unarmed attacks; cannot be disarmed or dropped |
| Stunning Gauntlet | *Knights of the Old Republic Campaign Guide* p. 202 | Worn; converts the wearer's unarmed melee attacks to stun damage and adds +1 stun damage; cannot be disarmed or dropped |
| Tactical Tractor Beam | *Galaxy at War* p. 42 | May be mounted on a large droid or vehicle, or operated from a tripod (treated one size smaller for wielding; a Medium character operates that configuration with two hands); requires a power generator; normally a second adjacent crewman spends a standard action regulating power, otherwise attacks take -2 |

All three are `SOURCE_VERIFIED` from the supplied sourcebook text extractions (not rendered PDF pages). Implemented behavior: not certified. Model: unresolved. The earlier wording "no printed page was located" is superseded by this addendum for these three identities only.

**Required model distinctions (not an approved schema):** (1) ordinary handheld weapon posture; (2) verified worn equipment modifying an unarmed attack; (3) verified host-mounted equipment; (4) verified tripod-operated equipment; (5) source-specific operator, power and crew requirements. Worn-weapon protection must come from certified worn equipment state, not from the Item occupying an ordinary weapon grip. Tripod operation must evaluate its published effective-size and two-hand requirement, never receive unconditional ready status. Vehicle/droid mounting must rely on a separately established host/mount authority.

**Temporary handling (remains):** worn weapons are never READIED (no worn-equipment state is certified), so attacks, reactions and disarm/drop protection keyed to a ready weapon do not apply to them. The Tactical Tractor Beam is verified READIED only in its tripod configuration (owned `mounted` state, two hands, via the existing grip resolver); host-mounted operation, the generator and crew regulation are not certified. The fail-closed tests are temporary safety expectations, not assertions that the published mechanics are invalid. **Future acceptance tests (required):** `data/audits/equipment-acceptance-debt.json` items `EQ-003/combat-gloves`, `EQ-003/stunning-gauntlet`, `EQ-003/tactical-tractor-beam`.

## EQ-004 — Operator authorization and crew eligibility for vehicle-mounted weapon attacks

| Field | Content |
|---|---|
| Rules domain | Vehicle / starship weapon attacks (operator and crew authorization) |
| Feature | Whether a weapon owned by a vehicle may be fired by an actor that is not assigned to a crew station that operates it, and what evidence of installation, station assignment or crew eligibility the attack boundary must require |
| Source | Not located for this question by this checkpoint. The existing project authority is the attack-domain router (`attack-domain-router.js`) and `resolveVehicleAttackBonus`, which require a vehicle-type actor and a non-vehicle gunner actor; the crew-assignment services (`vehicle-crew-assignment-service.js`, `vehicle-weapon-station-service.js`) store station assignments and operator-station mappings but are not consulted at attack execution |
| Evidence | The WP5-C1 attack gate treated "a vehicle-type actor owns this very Item and the router accepted a vehicle domain" as a verified installation. That proves routing and ownership only. It does not prove physical installation, that the firing actor is assigned to the weapon's station, or crew eligibility |
| Confirmed behavior | Existing legitimate vehicle attacks route to the vehicle domain and are not subject to hand occupancy. Combat math for the gunner path already refuses a vehicle or missing actor as the gunner |
| Unresolved question | Whether firing a vehicle weapon requires the firing actor to be assigned to the weapon's operator station (or otherwise authorized), and which stored evidence establishes that. Requiring it would change which actors may attack; not requiring it permits any actor named as the gunner to fire |
| Options | None supported by a located source |
| Recommended ruling | None |
| Implementation impact | WP5-C2 relabels the attack-gate result `vehicle-routed-weapon` with `certification: 'routing-only'`, requires the exact vehicle-owned Item (identity), a distinct non-vehicle gunner (or the vehicle itself for the explicit abstract-crew path), and adds no mount, installation or operator flag. Station-assignment or crew-eligibility enforcement is NOT implemented and is not claimed. Vehicle mounted/worn equipment certification (EQ-003) remains open |
## V-P5-04 — Derived statistics that depend on crew quality

| Field | Content |
|---|---|
| Rules domain | Custom starship construction |
| Feature | Derived statistics that depend on crew quality |
| Source | Core Rulebook "Crew Quality" sidebar (printed p. 174) |
| Evidence | The sidebar text is not present in the OCR. *Starships of the Galaxy* says to determine Initiative, Perception, base attack, grapple, attacks, damage threshold and fighting space with the Core rules after choosing a crew quality, and gives no formula for Challenge Level. |
| Confirmed behavior | Reflex Defense, Fortitude Defense and damage threshold formulas (verified against the printed X-wing and 390 other records). |
| Unresolved question | Source gap, not a ruling: the crew-quality values must be read from the PDF. |
| Options | Stated in the question; neither is a recommendation. |
| Recommended ruling | None |
| Implementation impact | `previewFrame` lists these statistics under `pending` and derives none of them. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## Source examination log (2026-10-30)

Appended; no earlier entry was changed. Full evidence: `docs/audits/vehicles/universal-vehicle-p2-p5-rules-certification.md`. Pages are table-of-contents section ranges from the OCR text; the PDF is final authority.

| ID | Examination result | Status after examination |
|---|---|---|
| V-P2-01 | Spendable EP = *unused* emplacement points (*Starships of the Galaxy* p. 39: stock designs generally 1, Corellian Engineering Corporation 5, Table 3-2 lists 15 designs). Records state a figure for only 3 hulls plus 3 KotOR statblock lines whose meaning the text does not give. Install beyond unused EP is permitted with published penalties (p. 38). | Source answers the formula; the default for hulls with no stated figure and the shortfall policy remain `DEFERRED_RULES_REVIEW` (Q1, Q2). One Table 3-2 cell (J-Type transports) needs the PDF. |
| V-P2-02 | 187 catalog rows compared with the SotG movement/defense tables: 48 text-verified, 7 noisy, 1 differing (`armor-4`), 5 not in SotG tables, 126 in unparseable tables. Cost modifiers (Table 3-1) and the base/flat cost rule are published. | `PENDING_SOURCE_VERIFICATION` for 139 rows (PDF); certification threshold is Q3. |
| V-P2-03 | Install time, Mechanics DC, work force, failure outcomes, removal (half time, free) are published (pp. 38-40). Resale is conditional on a buyer. Effects are prose per system. | Procedure answered; resale policy and workflow automation `DEFERRED_RULES_REVIEW` (Q4, Q5); effects are an implementation backlog. |
| V-P2-04 | Damage/EP/availability/cost of installed weapons published; operator = pilot/copilot or a gunner (Core). No published firing-arc rule for installed weapons found in any searched book. | `DEFERRED_RULES_REVIEW` (Q6): the arc gate is a project policy. |
| V-P4-01 | Size modifier applies to occupants' Initiative and Pilot checks; vehicle Initiative uses the pilot's modifier; crew modifiers are already in statblock statistics (Core). Whether the printed value already includes size is not stated. The code's size table omits the Colossal subtypes (Table 10-1 prints -10 for each). | `DEFERRED_RULES_REVIEW` (Q7). |

## Source examination log, revision 6 (2026-10-30, PDF review and owner direction)

Appended. Records the project owner's PDF readings (`data/audits/vehicles/swse-p2-pdf-review.json`) and directions given in conversation on 2026-10-30. Earlier entries are unchanged; the originals above remain the record of the questions.

| ID | Addition |
|---|---|
| V-P2-01 | Owner direction: a standard stock design generally has 1 unused EP (exceptions apply); installs beyond the unused EP are permitted with the printed penalties. J-Type transports = 2 (Table 3-2, p. 39, PDF). Still open: the three KotOR statblock EP lines; the unmapped Table 3-2 names. |
| V-P2-02 | 8 movement/defense cells read from the PDF (Tables 3-3 p. 41, 3-4 p. 43); `armor-4` size restriction corrected to Colossal (cruiser) or larger. Weapon and accessory tables not yet PDF-reviewed. |
| V-P2-03 | Owner direction: implement the published installation and removal mechanics, and distinguish resale eligibility from a guaranteed refund. Implemented; the resale amount and whether play enforces the job procedure remain open. |
| V-P4-01 | Owner direction: do not double-apply crew or size modifiers. Evidence: Initiative = Dex modifier + size modifier + crew check modifier fits 343 of 375 published vehicles. Source-backed vehicles no longer receive the extra size modifier. |
| V-P5-01 | Owner direction: distinguish a frame's printed stock EP allocation from the unused EP of a constructed ship; a new design's spendable pool is the unused EP (general rule). |
| V-P5-04 | Closed: Core Rulebook p. 174 Crew Quality table read from the PDF. |

## Shipyard modification effects (2026-10-31)

Appended. Owner authorization: implement unambiguous published effects first (movement/defense); defer ambiguity. 39 of 56 certified rows now have implemented effects (armor x4, shields x19, maneuvering jets x3, hyperdrives x11, atmospheric thrusters x2). The rest stay `SOURCE_VERIFIED` and cannot be installed.

### V-P6-01 - Reinforced Bulkheads +10% / +20% / +30%

| Field | Value |
|---|---|
| Decision ID | V-P6-01 |
| Rules domain | Vehicle modifications |
| Feature | Reinforced Bulkheads +10% / +20% / +30% |
| Source | *Starships of the Galaxy*, Armor / Shields / Movement Systems sections and Tables 3-3 (p. 41) and 3-4 (p. 43) |
| Evidence | Prints that the improvement increases the starship's hit points by 10%, 20% or 30%, and that these improvements do not stack. |
| Confirmed behavior | A percentage increase; the three improvements do not stack with each other. |
| Unresolved question | How the increased hit-point total is rounded; the printed text does not say. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | `reinforced-bulkheads-10/20/30` stay SOURCE_VERIFIED and uninstallable. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## D-016 — Armor Reinforcement: matching "DR 2 versus piercing" to incoming damage

| Field | Content |
|---|---|
| Rules domain | Modification effects (armor accessory) / damage mitigation |
| Feature | Armor Reinforcement (`kotor-accessory-armor-reinforcement::armor`) |
| Source | *Knights of the Old Republic Campaign Guide* printed page 75 (Table 5-6, Weapon and Armor Accessories), as certified in the runtime catalog (`EFFECTS_CERTIFIED`; summary "Wearer DR 2 versus piercing") |
| Evidence | The certified effect is a grant of damage reduction 2 against the piercing damage type to the wearer |
| Confirmed behavior | DR 2 applies to piercing damage dealt to the wearer of armor carrying the accessory |
| Unresolved question | The damage pipeline cannot tell piercing damage apart: `normalizeDamageTypeKey` maps `piercing` (and `slashing`, `bludgeoning`) to `kinetic`, and the canonical weapon records carry `damageType` values `energy`, `kinetic`, `stun`, `sonic` and `fire` only; "piercing" appears only in description prose (for example the vibrolance, "piercing or slashing"). Wiring the grant through the existing typed-resistance stage would therefore reduce all kinetic damage, which is broader than the printed rule. Classifying weapons as piercing (and deciding how a "piercing or slashing" weapon is treated on a given attack) would be new rules data. Separately, the project's D4 decision routes typed applies-to DR to the typed-resistance stage (highest-only per type); whether a "DR versus a type" grant belongs there or in the DR resolver is part of the same question |
| Options | (a) Add a source-backed piercing/slashing/bludgeoning classification to weapon records and match on it. (b) Treat the grant as kinetic (broader than printed; not source-supported). No option is recommended |
| Recommended ruling | None |
| Implementation impact | Armor Reinforcement is NOT in the development set; it stays blocked in the workbench and contributes no mitigation. No weapon data or damage-type aliases were changed |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `DEFERRED_RULES_REVIEW` — The printed effect is clear; the open point is how the system decides that damage is piercing, which needs new rules data or an owner ruling |
| Decision authority | Project owner |
| Resolution | |
| Source examination log | 2026-10-28: project owner's independent review (PR #1086 comment) visually checked *Saga Edition Core Rulebook* printed p. 120, Weapon Qualities, Damage Type: "and" means both damage types at once; "or" means the wielder chooses one immediately before the attack roll; a double weapon can have a different type per end. *KotOR Campaign Guide* p. 75: Armor Reinforcement grants DR 2 against piercing damage; p. 72, Mixed Damage Types: one of several simultaneously dealt types can trigger a type-dependent ability |
| Direction (owner, 2026-10-28) | Do not broaden piercing to kinetic. Add source-backed physical damage subtype evidence (piercing / slashing / bludgeoning) to appropriate canonical weapon attack profiles, starting with one or two documented weapons; keep "and" versus "or" with the attack-time choice; thread the selected type through the damage-mitigation authority and apply DR 2 only when the selected or simultaneous types include piercing. Armor Reinforcement stays blocked until type evidence flows from attack to damage |
| Implementation (2026-10-28) | No weapon data added: the canonical weapon registry already carries source-backed subtypes on attack profiles (`damageType.mode` single / and / or with `types`), e.g. slugthrower pistol piercing, bowcaster energy and piercing, vibroblade slashing or piercing. `rollDamage` records the subtypes the selected form deals (`physicalDamageTypesOf`: single = its type, and = all, or = only the chosen type; an unrecorded "or" choice assumes none) in the workflow context, which survives the chat card to the apply step. The mitigation authority matches Armor Reinforcement's grant only against those recorded subtypes, in the applies-to (typed resistance) stage where project decision D4 places typed applies-to DR (highest-only there); kinetic is never broadened. Armor Reinforcement joins the GM development set. Tests: `tests/d016-physical-damage-type-flow.test.mjs` |
| Owner ruling (2026-10-28, PR #1086 comment) | Source-backed: *Saga Edition Core Rulebook* printed p. 158, Damage Reduction -- with several DR values a character uses the applicable one that most benefits it (by damage type); *KotOR* p. 75 grants Armor Reinforcement DR 2 **against** piercing (applies only to piercing; not "DR 2/piercing", which piercing bypasses). Armor Reinforcement therefore competes with generic and qualified DR in one highest-applicable selection per damage event (bypass and exceptions respected) and is never subtracted on top of another DR. This narrow correction supersedes the earlier implementation row's placement in the D4 typed-resistance stage for this source only; genuine typed resistances keep stacking with DR as before |
| Implementation (2026-10-28, ruling applied) | `DamageReductionResolver.getEventDamageReductionEntries` adds the worn armor's "against <type>" entries the event qualifies for (recorded physical types) to the single-total highest-only DR selection; the per-component path adds the same candidates to its one-per-event selection, reaching only kinetic-bearing, non-bypass-tagged components. The typed-resistance stage no longer sees them. Tests: `tests/d016-physical-damage-type-flow.test.mjs` (generic DR 5 + AR -> 5; DR 1 + AR -> 2; AR alone -> 2; slashing -> 0; or-selected piercing -> 2; DR 5/energy beats 2; DR 5/kinetic bypassed leaves 2; bypass-dr -> 0; multi-component 2 / 5) |

## D-017 — Mesh Underlay and the Nerve Reinforcement Implant: stacking against stun

| Field | Content |
|---|---|
| Rules domain | Modification effects (armor accessory) / damage threshold / bonus stacking |
| Feature | Mesh Underlay (`kotor-accessory-mesh-underlay::armor`) together with the Nerve Reinforcement Implant |
| Source | *Knights of the Old Republic Campaign Guide* printed page 76 (Mesh Underlay, Table 5-6 on page 75; certified in the runtime catalog as "+5 equipment bonus to wearer damage threshold against stun damage"). Nerve Reinforcement Implant: *Knights of the Old Republic Campaign Guide*, page not recorded in the repository records (`packs/equipment*.db` have `page: null`); the system implements it as an untyped "+5 damage threshold against stun damage" (`ImplantEffectRules`) |
| Evidence | Mesh Underlay's bonus is typed (equipment). The implant's bonus type is not recorded in the repository |
| Confirmed behavior | Mesh Underlay alone: +5 equipment bonus to the wearer's damage threshold against stun damage (implemented under the GM development workflow; worn armor only; equipment bonuses do not stack with each other) |
| Unresolved question | Whether the two bonuses stack. That depends on the implant's published bonus type, which has not been verified against the page |
| Options | If the implant's bonus is untyped or of another type, they stack (+10). If it is an equipment bonus, only the higher applies (+5). Requires source verification of the implant's printed text |
| Recommended ruling | None |
| Implementation impact | With both active, `ThresholdEngine.getDamageThreshold` applies only the implant (the pre-existing behavior) and the breakdown names this entry. Mesh Underlay alone applies normally |
| Status | `PENDING_SOURCE_VERIFICATION` |
| Review classification (rev. 2) | `PENDING_SOURCE_VERIFICATION` — Read the Nerve Reinforcement Implant entry in the KotOR Campaign Guide and record its bonus type verbatim, with printed page. Becomes `DEFERRED_RULES_REVIEW` only if the text is ambiguous |
| Decision authority | Project owner |
| Resolution | |
| Source examination log | 2026-10-28: project owner's independent review (PR #1086 comment, RICR review of `9885fba`) visually checked the uploaded *Knights of the Old Republic Campaign Guide* printed pp. 75-76. Nerve Reinforcement Implant (p. 75): **+5 equipment bonus** to Damage Threshold against stun damage. Mesh Underlay (p. 76): **+5 equipment bonus** to the same statistic against stun damage while the armor is worn |
| Resolution (source) | Same bonus type: the normal non-stacking rule for bonuses of one type applies, so together they give +5, not +10. No owner rule or house rule was needed. Implemented in `ThresholdEngine.getDamageThreshold` (highest stun equipment bonus; the breakdown names the one that does not stack) and threaded into `evaluateThreshold` through `eventThresholdBonus`, so the damage resolver adjudicates the threshold with the same value it reports |

## D-018 — Tremor Cell: the stun setting it adds

| Field | Content |
|---|---|
| Rules domain | Modification effects (weapon accessory) / stun setting |
| Feature | Tremor Cell (`kotor-accessory-tremor-cell::weapon`) |
| Source | *Knights of the Old Republic Campaign Guide* printed page 76 (Table 5-6 on page 75), as certified in the runtime catalog (`EFFECTS_CERTIFIED`; "Adds swift-action stun setting dealing normal weapon damage as stun") |
| Evidence | Certified operation `weapon.capabilities.stunSetting` action-grant `{ action: swift, damage_dice: equal_normal, effect: stun }` |
| Confirmed behavior | The weapon gains a stun setting; switching to it is a swift action; it deals the weapon's normal damage dice as stun damage |
| Unresolved question | (1) Whether the standard stun-setting range limit that the canonical registry records for ranged weapons (6 squares) applies to a stun setting added by the cell. (2) What happens on a host that already has a stun setting with its own stun dice (e.g. a blaster pistol, 2d6 stun versus 3d6 normal): does the cell's "normal weapon damage as stun" replace it, and does its swift switch replace the host's switch cost? (3) Whether switching back from stun also costs an action (the existing persistent-setting model charges only the switch to stun). The certified data does not say; the page was not re-examined for this entry |
| Options | None recorded from source text yet. The existing runtime can express a persistent stun setting with a swift switch (as for Shockboxing Gloves) once (1)-(3) are settled |
| Recommended ruling | None |
| Implementation impact | Tremor Cell is NOT in the GM development set and is not automated; it stays listed as blocked in the workbench. No weapon stun data was changed |
| Status | `DEFERRED_RULES_REVIEW` |
| Review classification (rev. 2) | `DEFERRED_RULES_REVIEW` — the printed effect is clear on the switch cost and damage; its interaction with the Core stun-setting rules and with hosts that already have one needs a ruling or the page's exact text |
| Decision authority | Project owner |
| Resolution | |

### V-P6-02 - Shield / hyperdrive / sublight drive on a hull that already has one

| Field | Value |
|---|---|
| Decision ID | V-P6-02 |
| Rules domain | Vehicle modifications |
| Feature | Shield / hyperdrive / sublight drive on a hull that already has one |
| Source | *Starships of the Galaxy*, Armor / Shields / Movement Systems sections and Tables 3-3 (p. 41) and 3-4 (p. 43) |
| Evidence | The tables list shields, hyperdrives and sublight drives as systems with a rating, class or speed; the Shields text calls shields a popular addition for ships that lack them. |
| Confirmed behavior | Installing shields on a hull printed with SR 0, or a hyperdrive on a hull printed without one, sets that value. |
| Unresolved question | Whether a new shield generator, hyperdrive or sublight drive replaces, adds to, or is capped by the hull's printed system; and, for sublight drives, the 'only military vessels' restriction. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Planner denies with SHIELD_REPLACEMENT_OR_ADDITION_UNRULED / HYPERDRIVE_REPLACEMENT_UNRULED; `sublight-drive-*` stay SOURCE_VERIFIED. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6-03 - Stacking of two systems of the same kind (armor, maneuvering jets, shields, hyperdrive, atmospheric thrusters)

| Field | Value |
|---|---|
| Decision ID | V-P6-03 |
| Rules domain | Vehicle modifications |
| Feature | Stacking of two systems of the same kind (armor, maneuvering jets, shields, hyperdrive, atmospheric thrusters) |
| Source | *Starships of the Galaxy*, Armor / Shields / Movement Systems sections and Tables 3-3 (p. 41) and 3-4 (p. 43); Core Rulebook equipment-bonus wording |
| Evidence | Bulkhead improvements are stated not to stack; no stacking text was found for armor, jets or atmospheric thrusters. |
| Confirmed behavior | Each system's own bonus when it is the only one of its kind. |
| Unresolved question | Whether and how two equipment bonuses of the same kind combine on one starship. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Planner denies a second system of the same effect group (EFFECT_STACKING_UNRULED). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6-04 - Starship Armor versus the pilot character-level substitution

| Field | Value |
|---|---|
| Decision ID | V-P6-04 |
| Rules domain | Vehicle modifications |
| Feature | Starship Armor versus the pilot character-level substitution |
| Source | *Starships of the Galaxy*, Armor / Shields / Movement Systems sections and Tables 3-3 (p. 41) and 3-4 (p. 43), Armor |
| Evidence | Armor is bought as an equipment bonus to the armor the ship adds to Reflex Defense; skilled pilots may use their character level in place of the ship's armor bonus. |
| Confirmed behavior | The equipment bonus adds to the ship's armor bonus; the static Reflex Defense shown includes it. |
| Unresolved question | Whether the equipment bonus still applies when a pilot substitutes character level for the ship's armor bonus. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | The sheet shows the static ship-armor-bonus basis only; no per-pilot substitution is applied. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6-05 - Effects needing roll or action integration (Jamming Suite/Array, Regenerating Shields, Combat Thrusters, Navicomputers, SLAM)

| Field | Value |
|---|---|
| Decision ID | V-P6-05 |
| Rules domain | Vehicle modifications |
| Feature | Effects needing roll or action integration (Jamming Suite/Array, Regenerating Shields, Combat Thrusters, Navicomputers, SLAM) |
| Source | *Starships of the Galaxy*, Armor / Shields / Movement Systems sections and Tables 3-3 (p. 41) and 3-4 (p. 43) |
| Evidence | The effects are bonuses or penalties to checks or actions rather than statistics. |
| Confirmed behavior | The printed bonuses and penalties. |
| Unresolved question | No rules question: engineering scope. The rows are not marked MECHANIC_SPECIFIED until roll/action integration exists. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Rows stay SOURCE_VERIFIED. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6-06 - Failed Starship Designer design check

| Field | Value |
|---|---|
| Decision ID | V-P6-06 |
| Rules domain | Vehicle construction |
| Feature | Starship Designer (designing a starship from scratch) |
| Source | *Starships of the Galaxy*, Starship Designer feat; Stock Ships section |
| Evidence | Designing takes a minimum of 30 days and a DC 25 Mechanics check, +1 DC and +1 day per additional 100,000 credits beyond the first 100,000; others may aid the check. The custom-modification paragraph gives a failure rule (half again time and money, +2) for custom modifications only. The Stock Ships section says a designer normally needs the aid of a shipyard to build the ship. |
| Confirmed behavior | Design time and design DC; aid another applies. |
| Unresolved question | What happens when the design Mechanics check fails (retry cost/time, bonus, or loss), and whether any build time follows the design time. |
| Options | None supported by the sources searched (the custom-modification failure rule is a different activity). |
| Recommended ruling | None |
| Implementation impact | A failed design check sets the project to CHECK_FAILED; no retry is automated; only a recorded GM adjudication delivers the ship. No build time beyond the design time is applied. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

Owner direction recorded 2026-10-31 (not a rules question): construction credits are charged when the GM approves and funds the project; approval does not complete construction.

## P6A component census (2026-10-31)

Appended. Evidence: `data/audits/vehicles/p6a/`.

### V-P6A-01 - Triple cannons

| Field | Value |
|---|---|
| Decision ID | V-P6A-01 |
| Rules domain | Vehicle weapons |
| Feature | Triple cannons |
| Source | *Starships of the Galaxy*, Weapon Systems, Cannon, Double/Quad |
| Evidence | Triple cannons are 'functionally identical to double cannons, using three cannons (with slightly less power individually)'. |
| Confirmed behavior | Same game statistics as a double cannon. |
| Unresolved question | Whether a triple cannon also uses the double cannon's cost multiplier and EP, or is only a description of an existing double cannon. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Recorded as an alias of `cannon-double`; no separate catalog row. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6A-02 - Armor-piercing concussion missiles

| Field | Value |
|---|---|
| Decision ID | V-P6A-02 |
| Rules domain | Vehicle weapons |
| Feature | Armor-piercing concussion missiles |
| Source | *Starships of the Galaxy*, Concussion Missiles |
| Evidence | Penetration 10 and -5 to attack; no cost, availability or EP printed. |
| Confirmed behavior | The effect. |
| Unresolved question | Price, availability and whether the variant is bought per missile. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Recorded as MISSING_FROM_CATALOG; not added. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6A-03 - Launcher capacity expansions

| Field | Value |
|---|---|
| Decision ID | V-P6A-03 |
| Rules domain | Vehicle weapons |
| Feature | Launcher capacity expansions |
| Source | *Starships of the Galaxy* (concussion, proton, shieldbuster, mines); *Galaxy at War* (chaff gun) |
| Evidence | Each additional missile/torpedo/mine/canister raises the launcher cost by 20% or 25% up to a maximum. |
| Confirmed behavior | Cost increase and maximum. |
| Unresolved question | Whether added capacity changes EP, and whether the percentage applies to the base or the size-modified launcher cost. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Recorded as MISSING_FROM_CATALOG; not added. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6A-04 - Galaxy at War weapons without availability

| Field | Value |
|---|---|
| Decision ID | V-P6A-04 |
| Rules domain | Vehicle weapons |
| Feature | Galaxy at War weapons without availability |
| Source | *Galaxy at War*, Vehicle and Starship Weapons |
| Evidence | The table prints Damage, Emplacement Points and Cost only; the text says a GM can add these weapons without the SotG system. |
| Confirmed behavior | EP and cost. |
| Unresolved question | What availability applies (the catalog had Common/Illegal with no source; now unknown). |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Availability set to unknown; the planner reports AVAILABILITY_UNKNOWN. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## P6A PDF source authority (2026-11-01)

Appended. Evidence: `data/audits/vehicles/p6a/print-verified-components-v2.json` (independent PDF review) and `pdf-reconciliation.json`.

### V-P6A-05 - Unusual printed accessory prices (stygium cloaking device, hangar bay, concealed hangar bay)

| Field | Value |
|---|---|
| Decision ID | V-P6A-05 |
| Rules domain | Vehicle modifications |
| Feature | Unusual printed accessory prices (stygium cloaking device, hangar bay, concealed hangar bay) |
| Source | *Starships of the Galaxy*, Table 3-7 Starship Accessories, p. 49 |
| Evidence | Printed: cloaking device (stygium) 100,000,000 credits base; hangar bay 10 credits base; concealed hangar bay 1,000 credits base. The catalog has 100,000 / 10,000 / 100,000. |
| Confirmed behavior | The printed cells (PDF visual review). |
| Unresolved question | Whether to adopt the printed values as published or treat them as misprints awaiting errata (no errata source is in the repository). |
| Options | (a) adopt the printed value; (b) keep the current catalog value pending published errata. Both are source-related; no recommendation. |
| Recommended ruling | None |
| Implementation impact | Reconciliation marks them ERRATA_CHECK_REQUIRED; catalog values unchanged; rows are not source-verified. |
| Status | `RESOLVED` |
| Decision authority | Project owner |
| Resolution | Owner ruling 2026-11-01: adopt the printed prices (100,000,000 / 10 / 1,000 credits base) as published rules as written; previous catalog values kept in legacy.p6a and p6aHistory. Implemented in the P6A errata checkpoint (data/audits/vehicles/p6a/owner-rulings.json). |

### V-P6A-06 - Emplacement-point accounting for ammunition printed with a dash

| Field | Value |
|---|---|
| Decision ID | V-P6A-06 |
| Rules domain | Vehicle modifications |
| Feature | Ion bomb; gravity mines (standard, magnetic); glowing defoliator shell |
| Source | *Starships of the Galaxy* Table 3-5 p. 47; *Legacy Era Campaign Guide* gravity-mine sidebar p. 191; *Galaxy at War* Table 2-7 p. 67 |
| Evidence | These rows print a dash in the Emplacement Points column, while missiles, torpedoes and space mines print 0. |
| Confirmed behavior | A dash is not a printed zero. |
| Unresolved question | Whether dash-EP ammunition consumes no emplacement points (like printed-0 ammunition) or is not separately installable. |
| Options | None supported by the sources searched. |
| Recommended ruling | None |
| Implementation impact | Catalog EP is null (unknown); the planner refuses them with EP_COST_UNKNOWN. |
| Status | `RESOLVED` |
| Decision authority | Project owner |
| Resolution | Owner ruling 2026-11-01: a printed dash is not numeric zero; dash-EP ammunition is consumable ammunition loaded into a compatible launcher, not an installed modification. Catalog: installationKind consumable-ammunition, EP null; planner refuses with CONSUMABLE_AMMUNITION_NOT_AN_INSTALLATION. Launcher compatibility, loading and firing remain gated. |

### V-P6A-07 - Scope of the gravity well area errata

| Field | Value |
|---|---|
| Decision ID | V-P6A-07 |
| Rules domain | Vehicle weapons |
| Feature | Gravity well projector area |
| Source | *Starships of the Galaxy* p. 45 (Gravity Well Projectors prose: 4x4-square area); p. 100 (Interdictor cruiser); Errata 1.0 (2008-01-29) |
| Evidence | The errata correct the Interdictor cruiser's area to 3x3 squares (starship scale). The generic component prose on p. 45 says 4x4. |
| Confirmed behavior | The Interdictor cruiser (p. 100) uses 3x3. |
| Unresolved question | Whether the correction also applies to the gravity well projector component (catalog row `gravity-well-projector`) or only to the Interdictor statblock. |
| Options | (a) Interdictor only (component keeps 4x4); (b) all gravity well projectors use 3x3. |
| Recommended ruling | None |
| Implementation impact | Catalog component text unchanged (4x4); the Interdictor publication-record change is recorded as a proposal, not applied. The component is not installable and not executable either way. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## P6A open vehicle rulings - blocker classification (2026-11-01)

Appended; the entries above are unchanged. Blocker: SOURCE = published evidence missing; AMBIGUITY = the printed rule admits more than one reading; ENGINEERING = rule is clear, implementation incomplete (not a rules question).

| ID | Topic | Blocker | Fail-closed behavior |
|---|---|---|---|
| V-P6-01 | Reinforced bulkheads HP rounding | AMBIGUITY | rows not installable |
| V-P6-02 | Replacing an existing shield/hyperdrive/sublight drive | AMBIGUITY | planner denies replacement |
| V-P6-03 | Stacking same-kind systems | AMBIGUITY | second system denied |
| V-P6-04 | Armor vs pilot-level substitution | AMBIGUITY | static ship armor basis only |
| V-P6-05 | Roll/action effects (jammers, regenerating shields, combat thrusters, navicomputers, SLAM) | ENGINEERING | rows not installable |
| V-P6-06 | Failed design check | SOURCE | GM adjudication only |
| V-P6A-01 | Triple cannon cost/EP | AMBIGUITY | alias only, no catalog row |
| V-P6A-02 | Armor-piercing concussion missile price | SOURCE | not in catalog |
| V-P6A-03 | Launcher capacity EP and cost basis | SOURCE / AMBIGUITY | not in catalog |
| V-P6A-04 | Galaxy at War weapon availability | SOURCE | availability unknown |
| V-P6A-07 | Gravity well errata scope | AMBIGUITY | generic component keeps 4x4 |
| V-P2-04 | Installed-weapon firing arcs | SOURCE | no executable weapon |

---

## Revision log

- **Revision 2 (2026-10-14):** introduced `PENDING_SOURCE_VERIFICATION` versus `DEFERRED_RULES_REVIEW`; added a *Review classification* row to D-001–D-012. Of the twelve entries, eleven are research gaps awaiting source examination; only D-006 (policy for unpriced modifications) is a decision for the owner today. No decision ID, original field, owner ruling or interim position was changed. No recommended ruling is made for any entry. Source examination is the next step for D-001 first, because it blocks the install procedure.
- **Revision 3 (2026-10-14, G2):** the status ledger (`data/modifications/status-ledger-v1.json`) now links typed domain definitions to register entries (D-001 install procedure for every typed definition; D-004, D-005, D-006, D-010, D-011 for their specific definitions). The generator checks that each linked register id exists and that the declared classification equals this register's classification row. D-002, D-003, D-007, D-008, D-009 and D-012 are not bound to registry definitions and have no ledger link. No ID, field, ruling or classification was changed; no recommended ruling was added. Source examination of D-001 (*Scum and Villainy* p. 39) has not been performed in this change.
- **Revision 4 (2026-10-14, G2 review corrections):** added a machine-readable **Ledger scope** row to D-001, D-004, D-005, D-006, D-010 and D-011 (which component and which typed definitions each open entry blocks). The generator now requires the ledger to carry the full scope of every open entry and rejects any omission. An entry's blocker is lifted only by an appended **Blocker lifted** row (`source=` and `evidence=` for `PENDING_SOURCE_VERIFICATION`; `owner-ruling=` for `DEFERRED_RULES_REVIEW`); no such row exists for any entry, so every scoped blocker is open. Entries without a Ledger scope row (D-002, D-003, D-007, D-008, D-009, D-012) block no registry definition directly. No ID, original field, ruling or classification changed.
- **Revision 5 (2026-10-14, D-001 PDF verification):** D-001 resolved from the printed page 39 image (appended source-examination, **Blocker lifted** and source-resolution rows; no existing row changed). New entries D-013 (installation procedure of the 156 typed definitions the page does not demonstrably govern; `PENDING_SOURCE_VERIFICATION`, ledger scope `ALL` except the 56 governed Scum definitions) and D-014 (points the printed procedure leaves undefined; `DEFERRED_RULES_REVIEW`, no ledger scope). No recommended ruling on any entry. D-003 (equipment size) is untouched.
- **Revision 6 (2026-10-14, PR #1043 review corrections; applied to entries this unmerged PR introduced, plus appended rows):** (a) D-013's base scope is now `ALL` and its 76 governed definitions are released by an appended evidence-bound **Partial lift** row instead of an `except=` list; the generator pins every Ledger scope row by SHA-256, so the scope cannot be altered without a reviewed code change, and a partial lift releases nothing unless it names existing parent definitions inside the scope with `source=` and `evidence=` (and `owner-ruling=` for deferred entries) citing an existing repository file. (b) D-014 now has a Ledger scope on the 76 governed definitions so its unresolved sub-flows are machine-enforced; its former item (5) moved to the new research entry **D-015** (`PENDING_SOURCE_VERIFICATION`, same scope). No recommended ruling on any entry.
- **Revision 4 (2026-10-17, E4-C1 WP3-A):** appended EQ-001 (action cost of changing a drawn weapon between drawn configurations). No existing entry was changed; no recommended ruling was added.
- **Revision 5 (2026-10-19, E4-C1 WP5):** appended EQ-002 (held-together groups of identical weapons are not representable in the occupancy model; fail-closed) and EQ-003 (worn weapons and weapons without a wielding class cannot be READIED; fail-closed). No existing entry was changed; no recommended ruling was added.
- **Revision 6 (2026-10-19, E4-C1 WP5-C1):** appended source-verification addenda to EQ-002 and EQ-003 (published mechanics SOURCE_VERIFIED from sourcebook text extractions; model/implementation unresolved; fail-closed handling unchanged; acceptance debt tracked). EQ-001 untouched. No recommended ruling was added.
- **Revision 7 (2026-10-19, E4-C1 WP5-C2):** appended EQ-004 (operator authorization and crew eligibility for vehicle weapon attacks are not established at the attack boundary; routing-only evidence is reported as such; no enforcement and no flag added). No existing entry was changed; no recommended ruling was added.
- **Revision 8 (2026-10-28, Modification V2 #1086):** appended D-016 (Armor Reinforcement "DR 2 versus piercing" cannot be matched: the pipeline has no piercing classification; blocked) and D-017 (Mesh Underlay with the Nerve Reinforcement Implant: stacking depends on the implant's unverified bonus type; only the implant applies when both are active). No existing entry was changed; no recommended ruling was added.
- **Revision 9 (2026-10-28, #1086 review):** appended to D-017 the owner's source examination (KotOR pp. 75-76: both bonuses are equipment bonuses) and its source resolution (non-stacking); appended to D-016 the owner's source examination (Core p. 120, KotOR pp. 72 and 75) and implementation direction. No existing row changed; no recommended ruling was added.
- **Revision 10 (2026-10-28, #1086):** appended an implementation row to D-016 (subtype recorded at damage-roll time, matched in the D4 applies-to stage; no weapon data or alias changed). No existing row changed; no recommended ruling was added.
- **Revision 11 (2026-10-28, #1086):** appended to D-016 the owner's source-backed stacking ruling (Core p. 158: highest applicable DR; Armor Reinforcement competes, never adds) and its implementation. No existing row changed; no recommended ruling was added.
- **Revision 12 (2026-10-28, #1086):** appended D-018 (Tremor Cell stun setting: range cap, hosts with an existing stun setting, switch-back cost). No existing entry was changed; no recommended ruling was added.

- **Revision 3 (2026-10-29):** appended V-P2-01 to V-P2-04 (vehicle Shipyard EP budget, catalog provenance, refund/effects, mount certification). No existing entry changed.
- **Revision 4 (2026-10-29):** appended V-P4-01 (vehicle size modifier vs printed Initiative). No existing entry changed.
- **Revision 5 (2026-10-30):** appended the source examination log for V-P2-01..04 and V-P4-01 and new entries V-P5-01..04. No existing entry was changed.
- **Revision 6 (2026-10-30):** appended PDF-review results and owner directions for V-P2-01/02/03, V-P4-01, V-P5-01 and V-P5-04. No existing entry was changed.
- **Revision 7 (2026-10-31):** appended V-P6-01..05 (Shipyard modification effects). No existing entry changed.
- **Revision 8 (2026-10-31):** appended V-P6-06 (failed design check) and the owner's construction-funding direction. No existing entry changed.
- **Revision 9 (2026-10-31):** appended V-P6A-01..04 (component census). No existing entry changed.
- **Revision 10 (2026-11-01):** appended V-P6A-05 and V-P6A-06 (PDF source authority). No existing entry changed.
- **Revision 11 (2026-11-01):** recorded the owner's resolutions of V-P6A-05 and V-P6A-06 (status and Resolution fields only; questions unchanged).
- **Revision 12 (2026-11-01):** appended V-P6A-07 (gravity well errata scope). No existing entry changed.
- **Revision 13 (2026-11-01):** appended the P6A blocker classification table. No existing entry changed.

## P6B vehicle rulings (2026-11-02)

Appended; the entries above are unchanged.

### V-P6B-01 - Limited navicomputer: astrogation bonus and third jump

| Field | Value |
|---|---|
| Decision ID | V-P6B-01 |
| Rules domain | Vehicle modifications |
| Feature | Navicomputer, Limited |
| Source | *Starships of the Galaxy*, Movement Systems, Navicomputer (p. 41) |
| Evidence | The limited navicomputer stores only two jumps' worth of information: enough to reach a destination and return. The standard navicomputer grants +5 on Use Computer checks to astrogate; the advanced one +10. |
| Confirmed behavior | Two stored jumps; 0 EP; 500 credits. |
| Unresolved question | Does the limited navicomputer grant the navicomputer's +5 astrogation bonus (always, only for its two stored jumps, or never), and what happens when a third jump is attempted? |
| Options | (a) storage limit only, no astrogation bonus; (b) +5 while astrogating one of its two stored jumps. |
| Recommended ruling | None |
| Implementation impact | `navicomputer-limited` stays SOURCE_VERIFIED and not installable (P6B-D-005). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### Engineering status note for V-P6-05 (not a ruling)

V-P6-05 was engineering scope, not a rules question. P6B-1 delivered the runtime consumers for regenerating shields (recharge shields action restores 10), the SubLight Accelerator Motor (+5/+10 Pilot to increase speed) and the standard/advanced navicomputers (+5/+10 astrogation). Jamming suite/array and combat thrusters remain undelivered (P6B-D-003, P6B-D-004). The V-P6-05 entry above is unchanged.

- **Revision 14 (2026-11-02):** appended V-P6B-01 and the V-P6-05 engineering status note. No existing entry changed.

### V-P6B-02 - Unit conversions for capacity accessories (cargo pods, extended range, smuggler compartments)

| Field | Value |
|---|---|
| Decision ID | V-P6B-02 |
| Rules domain | Vehicle modifications |
| Feature | Cargo Pods; Extended Range; Smuggler Compartments |
| Source | *Starships of the Galaxy*, Accessories (pp. 48-53) |
| Evidence | Cargo pods add (cost modifier) x 1/5/10 tons of cargo. Extended range improves consumables by 10% of the original value, rounded down, minimum 1 day, per installation. Smuggler compartments hold (cost modifier) x 200 kg, and no more than 5% of the original cargo capacity may be hidden. |
| Confirmed behavior | The arithmetic for hulls whose printed cargo is in tons and whose printed consumables are in days. |
| Unresolved question | (1) For hulls printing cargo in kg, may tons and kg be combined at 1 ton = 1,000 kg? (2) For consumables printed in weeks, months or years, is the 10% rounded down in days (and what day length is a month/year) or in the printed unit? |
| Options | (1) combine at 1,000 kg per ton / keep units separate and refuse; (2) convert to days then round down / round in the printed unit with a 1-day minimum. |
| Recommended ruling | None |
| Implementation impact | Planner refuses cargo pods on non-ton hulls (CARGO_UNIT_NOT_TONS) and extended range on non-day hulls (CONSUMABLES_UNIT_CONVERSION_UNRULED); smuggler compartments not installable (P6B-D-010). |
| Status | `RESOLVED_OWNER_RULING` |
| Decision authority | Project owner |
| Resolution | Owner ruling 2026-11-02 (calculation policy): 1 metric ton = 1,000 kg; 1 week = 7 days. Project gameplay convention (NOT a published SWSE calendar rule): 1 month = 30 days, 1 year = 365 days, unless an authoritative source gives a specific duration. Extended Range: convert the ORIGINAL printed consumables to days, take 10%, round down in days, minimum 1 day, per installation, never compounded. Published values and units are preserved in source data. Unusual annotated cargo quantities are not guessed; they are deferred individually. |

### V-P6B-03 - Slave circuits: rounding of the reduced crew requirement

| Field | Value |
|---|---|
| Decision ID | V-P6B-03 |
| Rules domain | Vehicle modifications |
| Feature | Slave Circuits (basic, advanced) |
| Source | *Starships of the Galaxy*, Accessories (pp. 48-53) |
| Evidence | Basic slave circuits reduce the crew requirement by 1/3, advanced by 2/3, never below 1; crew quality is based on the remaining crew. |
| Confirmed behavior | The fractions and the minimum of 1. |
| Unresolved question | How is a fractional crew requirement rounded (e.g. crew 10 reduced by 1/3)? |
| Options | Round the remaining crew up; round it down; round to nearest. |
| Recommended ruling | None |
| Implementation impact | Slave circuits not installable (P6B-D-013). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 15 (2026-11-02):** appended V-P6B-02 and V-P6B-03. No existing entry changed.

- **Revision 16 (2026-11-02):** recorded the owner's resolutions of V-P2-04 (GM-certified mount and arc for newly installed weapons) and V-P6B-02 (unit conversion calculation policy) in their Status and Resolution fields only; questions unchanged.

### V-P6B-04 - Damage type of starship laser cannons

| Field | Value |
|---|---|
| Decision ID | V-P6B-04 |
| Rules domain | Vehicle weapons |
| Feature | Laser cannons (light, medium, heavy) |
| Source | *Starships of the Galaxy*, Table 3-5 (p. 47); Core Rulebook, Vehicle Combat |
| Evidence | Table 3-5 prints "(Ion)" for ion weapons and no type for laser cannons. The Core vehicle damage rule is weapon damage x multiplier. |
| Confirmed behavior | Damage dice and multiplier. |
| Unresolved question | Is starship laser cannon damage typed (e.g. energy) for damage reduction and resistances, or untyped? |
| Options | Untyped (as printed); energy. |
| Recommended ruling | None |
| Implementation impact | Laser cannon damage is untyped (P6B-D-029). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 17 (2026-11-02):** appended V-P6B-04. No existing entry changed.

### Narrowing note for V-P6A-03 (2026-11-02; not a ruling)

The owner located the printed standard capacities (*Starships of the Galaxy* pp. 45-46): concussion missile launchers light 6 / medium 16 / heavy 30 (+20% cost per additional missile, up to double); proton torpedo launcher 3 (+25% per torpedo, up to 16); shieldbuster torpedo launcher 4 (+25%, up to 8); all mine launchers 6 (+25%, up to 12). These are recorded as source data in `scripts/domain/vehicles/vehicle-launcher-capacity.js`. What remains open in V-P6A-03 is only the optional EXPANSION: whether added capacity costs emplacement points and which cost the percentage applies to. The V-P6A-03 entry above is unchanged.

- **Revision 18 (2026-11-02):** appended the V-P6A-03 narrowing note. No existing entry changed.

### V-P6B-05 - Escape pod (lifeboat) size restriction: prose versus table

| Field | Value |
|---|---|
| Decision ID | V-P6B-05 |
| Rules domain | Vehicle modifications |
| Feature | Escape pod, small lifeboat; Escape pod, large lifeboat |
| Source | *Starships of the Galaxy*, Accessories (Escape Pods prose; accessories table) |
| Evidence | Prose: small lifeboats "can be installed on ships of Colossal (frigate) size or larger", one bay holds (cost modifier)/50 lifeboats; large lifeboats "Colossal (cruiser) size or larger", (cost modifier)/100 per bay. The catalog's table size cells read Colossal or larger and Colossal (frigate) or larger, where the per-bay count is fractional (5/50, 50/100). |
| Confirmed behavior | Capacity per bay, multiple bays allowed, life support figures. |
| Unresolved question | Which size restriction governs: the prose or the table cell? |
| Options | Prose (frigate+ / cruiser+); table (Colossal+ / frigate+, with a rounding rule for fractional bays). |
| Recommended ruling | None |
| Implementation impact | Escape pods not installable (P6B-D-011). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6B-06 - "Starship's size modifier" in Medical Suite and Passenger Conversion capacities

| Field | Value |
|---|---|
| Decision ID | V-P6B-06 |
| Rules domain | Vehicle modifications |
| Feature | Medical suite; Passenger seating / quarters |
| Source | *Starships of the Galaxy*, Accessories (Medical Suite; Passenger Conversion) |
| Evidence | Printed: a medical suite "includes (starship's size modifier)/5 medical beds and (starship's size modifier)/50 bacta tanks"; one section of passenger space holds "a number of passengers equal to the ship's size modifier". A starship's size modifier is negative (e.g. Colossal -10), so the literal text yields no usable count. Neighbouring accessories use the starship's cost modifier in the same pattern. |
| Confirmed behavior | Section/suite structure; steerage-quality accommodations; medical bed treated as medpac, medical kit and surgical kit. |
| Unresolved question | Is "size modifier" to be read as the cost modifier (Table 3-1), as the absolute size modifier, or otherwise? |
| Options | Cost modifier; absolute value of the size modifier. |
| Recommended ruling | None |
| Implementation impact | Medical suite and passenger rows not installable (P6B-D-012). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 19 (2026-11-02):** appended V-P6B-05 and V-P6B-06. No existing entry changed.

### Engineering status note: capital-ship attack penalty and trained-Pilot bonus (2026-11-02; not a ruling)

The project owner verified Core Rulebook printed p. 171 (PDF p. 172): a vehicle of Colossal (frigate) size or larger takes -20 on attack rolls against targets smaller than Colossal (point-defense weapons exempt), and a character trained in Pilot gains +2 on attacks with vehicle weapons crewed by the pilot. Both are published rules, implemented in the vehicle attack math (P6B-D-023, P6B-D-024). No decision register entry is affected.

- **Revision 20 (2026-11-02):** appended this status note. No existing entry changed.

## Published stock vehicle weapons (2026-11-02)

### V-P6C-01 - Firing arcs of published stock vehicle weapons

| Field | Value |
|---|---|
| Decision ID | V-P6C-01 |
| Rules domain | Vehicle weapons (published stock) |
| Feature | Firing arc of a published factory weapon group |
| Source | Canonical vehicle records (`armament.firingArcs`: "not-stated" or "not-yet-reviewed"); register V-P2-04 (no published firing-arc rule for vehicle weapons found in any searched book) |
| Evidence | Published statblocks do not state weapon firing arcs. The existing evidence policy (`vehicle-evidence-authority.js`) lets an arc-dependent attack proceed on a source-silent arc only with a per-attack GM adjudication and receipt. |
| Confirmed behavior | Stock weapon damage, operator and attack total are established for the executable groups; the arc is unstated. |
| Unresolved question | May a published stock weapon fire when the source states no arc? |
| Options | (a) Keep per-attack GM adjudication (current default, fail-closed). (b) A source-silent arc imposes no restriction (no published rule restricts it); targets, crew station, permissions and every other check still apply. (c) A GM sets the arc once per vehicle. |
| Recommended ruling | None |
| Implementation impact | World setting `vehicleStockSilentArcPolicy` selects (a) or (b); (c) is not implemented. |
| Status | `RESOLVED_OWNER_RULING` |
| Decision authority | Project owner |
| Resolution | Owner ruling 2026-11-03: approve (b) as the DEFAULT for source-verified stock weapons whose firing arc the source leaves unstated; an unstated arc is not a published 360-degree arc, it is the absence of a rule. Hierarchy: (1) a published arc the system understands is enforced; (2) a source-confirmed unstated arc imposes no automated restriction; (3) a published arc not yet interpreted is refused; (4) arc evidence not reviewed or contradictory stays refused; (5) certified aftermarket installations keep their certified mount and arc. Source evidence is never fabricated and canonical records are never rewritten. Implemented in `vehicle-stock-weapon-groups.js` (`determineStockArc`), `vehicle-stock-arc-policy.js` (default `unrestricted`; a world may choose `gm-per-attack`). The owner also noted that the statement "no sourcebook states firing-arc information" was too broad: Starships of the Galaxy p. 88 describes the Ghtroc 720's double laser cannon as fixed-forward rather than turret-mounted (enforced as a forward arc); five other groups state arcs the system cannot yet interpret (turret, articulated, axial, flank). |

- **Revision 21 (2026-11-02):** appended V-P6C-01. No existing entry changed.

- **Revision 22 (2026-11-03):** recorded the owner's resolution of V-P6C-01 (Status and Resolution fields only; the question is unchanged). Note: the V-P2-04 evidence line "no published firing-arc rule for installed weapons" remains true of installed weapons; stock groups can carry a published arc (see V-P6C-01).

### Engineering status note: stock attack totals (2026-11-03; not a ruling)

Investigation of the 564 groups whose printed attack total did not match crew Base Attack + vehicle Intelligence (P6B-D-033): a statblock's printed total is the generic crew's complete modifier, and its differences from the Core formula are explained by published rules in 274 executable groups (delta 0, or +2 on pilot-crewed groups = the Core p. 171 trained-Pilot bonus, owner-verified). Weapon batteries add +2 per gunner beyond the first (corroborated by the SotG fighter-group sentence); the Core p. 170 text is unreadable in the OCR. No register entry is affected and no rule was inferred beyond the owner-verified p. 171 bonus.

- **Revision 23 (2026-11-03):** appended this status note. No existing entry changed.

- **Revision 24 (2026-11-03):** correction to the revision 23 note: the executable count is 230 groups (laser, blaster and mass-driver cannons), not 274; finite-ammunition and ion-labelled groups were wrongly counted and are now denied. No existing entry changed.

### Engineering status note: omitted multiplier and capital-scale damage (2026-11-03; not a new ruling)

Owner ruling recorded in the P6C directive (no new register question): a published vehicle-weapon damage line with no
multiplier is x1, because a vehicle weapon is not a personal weapon and no x2 is invented. Printed multipliers (x1, x2, x5, x10)
are applied through the one damage authority as `(dice) * multiplier`; critical handling adds no second multiplier. The blanket
refusal of capital-scale x5 groups is replaced by a consistency check that a size-dependent figure on a capital ship equals the
printed figure minus the Core p. 171 -20 penalty. Result: 260 executable stock groups on 232 vehicles. No existing entry changed.

- **Revision 25 (2026-11-03):** appended this status note. No existing entry changed.

### V-P6C-02 - Number of identical weapons in a published weapon battery that prints only gunners

| Field | Value |
|---|---|
| Decision ID | V-P6C-02 |
| Rules domain | Vehicle weapons (weapon batteries) |
| Feature | Participating weapons of a published weapon battery ("battery (N gunners)") |
| Source | Core Rulebook, Vehicles, p. 170 (rule text verified by the project owner, 2026-11-03); Starships of the Galaxy battery statblocks (e.g. Krayt's Honor p. 91, Rendili Star Drive Light Corvette p. 102, Gamma-class Assault Shuttle p. 95); canonical vehicle records (`armament.firingGroups`, evidence key `hardwareCount`) |
| Evidence | Core p. 170: a battery is up to six identical weapons; every 3 points by which the attack roll exceeds the target's Reflex Defense adds another weapon that hits, up to the identical weapons actually participating. The canonical records print 104 weapon-battery groups with a gunner count ("battery (N gunners)"). Two of them also print the number of weapons: Krayt's Honor turbolaser battery (3 gunners; p. 91 narrative: three turbolasers) and the Rendili Light Corvette double laser cannon battery (6 gunners; p. 102: six double laser cannon turrets). The other 102 print gunners only (the source is confirmed silent on the weapon count). The Gamma-class Assault Shuttle's turbolasers (not a battery) are "two gunners operate four weapons". Of the 116 groups that print a gunner count, 108 have a printed attack total exactly equal to crew Base Attack + vehicle Intelligence modifier + 2 per assisting gunner. |
| Confirmed behavior | Assistance (+2 per assisting gunner), margin hits (1 per full 3 points over Reflex), the extra die per hit before the multiplier, the six-weapon limit and the rule that extra hits never exceed the participating weapons are implemented (`vehicle-weapon-battery.js`). A battery runs only when its gunner count and its weapon count are both printed and equal (2 groups; 1 passes every other gate). |
| Unresolved question | How many identical weapons does a published battery have when the source prints only its gunners? Equivalently: may the participating weapons of such a battery be taken as the printed gunner count, which caps the margin hits? |
| Options | (a) The weapon count equals the printed gunner count when only gunners are printed (both printed cases agree; the printed totals reflect the gunners). (b) The weapon count stays unestablished until a source prints it (current behavior; the gunners-versus-weapons mismatch of the Gamma-class shuttle shows the two are not always equal). |
| Recommended ruling | None |
| Implementation impact | 102 printed battery groups stay refused as `STOCK_BATTERY_WEAPON_COUNT_NOT_STATED`, many of which also carry other refusals (ion, point-defense, damage not printed). No code path infers the count. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6C-03 - Timing, duration and odd weapon counts of a battery aiding another battery

| Field | Value |
|---|---|
| Decision ID | V-P6C-03 |
| Rules domain | Vehicle weapons (weapon batteries) |
| Feature | A battery assisting another battery |
| Source | Core Rulebook, Vehicles, p. 170 (rule text verified by the project owner, 2026-11-03) |
| Evidence | The assisting gunner makes an attack roll against Reflex Defense 10; on a success the assisted battery gains +2 per two weapons in the assisting battery; the assisting weapons generate no margin hits. |
| Confirmed behavior | The arithmetic is implemented as a pure, tested function (`batteryAidsBattery`: success at 10 or more; +2 for each complete pair of weapons; no margin hits). It is not wired into any runtime. |
| Unresolved question | (1) How long the bonus lasts and which attack of the assisted battery receives it. (2) Whether the bonus stacks with the gunner assistance and with a second assisting battery. (3) How an odd number of weapons is counted (the helper counts complete pairs only; this is an engineering placeholder, not a ruling). |
| Options | None supported by the verified text. |
| Recommended ruling | None |
| Implementation impact | Battery-aids-battery is not offered at runtime (deferred item P6B-D-044). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 26 (2026-11-03):** appended V-P6C-02 and V-P6C-03. No existing entry changed.

### Engineering status note: weapon batteries (2026-11-03; not a ruling)

Core p. 170 (owner-verified) is implemented in `vehicle-weapon-battery.js` and wired into the stock gate, the attack roll and the damage authority. One published battery (Krayt's Honor turbolaser battery) is OFFLINE_EXECUTABLE; 102 printed batteries are refused until V-P6C-02 is ruled; named gunners on a battery are refused until a roster binding exists (P6B-D-043); the aid action is deferred (V-P6C-03). No existing entry changed.

- **Revision 27 (2026-11-03):** appended this status note. No existing entry changed.

### V-P6C-04 - Ion damage: ordering with shield rating and damage reduction, hit points 0, and ordinary organics

| Field | Value |
|---|---|
| Decision ID | V-P6C-04 |
| Rules domain | Combat (ion damage) |
| Feature | Ion damage against droids, vehicles, electronic devices, cybernetic creatures and ordinary organics |
| Source | Core Rulebook pp. 159-160 (rule text verified by the project owner, 2026-11-03) |
| Evidence | Roll ion damage; subtract HALF from hit points; compare the FULL (unhalved) ion damage to the damage threshold; at or above the threshold the target moves 2 condition-track steps; if the damage reduces hit points to 0 the target moves 5 steps and is disabled (unconscious for a creature). The extra effects apply to droids, vehicles, electronic devices and cybernetic creatures; ordinary organics take only the half-damage HP effect. The existing engine halves HP damage for ion, compares `thresholdDamageOverride` (the full ROLLED amount, before shield rating and damage reduction) to the threshold for ion and stun, and measures ordinary damage AFTER shield rating and damage reduction. |
| Confirmed behavior | Implemented on the existing authorities (`damage-packet-rules.js`, `damage-resolution-engine.js`, `threshold-engine.js`): half HP; full amount to the threshold; 2 steps at the threshold (`ION_THRESHOLD_CT_STEPS`); 5 steps and disabled at 0 HP as one outcome (not 5 + 2); ordinary organics half HP without the ion effects; the optional Ion Shielding cap of one step now has a two-step baseline to cap. |
| Unresolved question | (1) Is the "full" amount compared to the threshold the rolled amount before shield rating and damage reduction (current ion behavior) or the amount after them (the ordinary behavior)? (2) May an ion hit that both reaches the threshold and reduces hit points to 0 also destroy the target, or is it only disabled (implemented as disabled only, per the verified outcome)? (3) What threshold basis does an ordinary organic's half-damage hit use (implemented as the half damage actually dealt, the ordinary rule)? (4) How does the two-step ion baseline combine with the optional double-threshold house rule (implemented as the larger of the two, not additive)? |
| Options | None supported by the verified text beyond the readings named above. |
| Recommended ruling | None |
| Implementation impact | The 32 ion stock groups that pass every other gate are OFFLINE_EXECUTABLE with this ordering as implemented; a ruling on (1) or (2) may change results on shielded, damage-reduced or 0-HP targets (the p27 ORDERING and 0-HP tests pin today's behavior). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6C-05 - AAT-1 "takes double damage from ion weapons" and the R-28 ion naming

| Field | Value |
|---|---|
| Decision ID | V-P6C-05 |
| Rules domain | Vehicles (ion damage) |
| Feature | AAT-1 Ion Vulnerability (Core Rulebook p. 176); R-28 Starfighter medium ion cannons (Legacy Era Campaign Guide p. 85) |
| Source | Canonical records `core-aat-1` (`text.mechanicalNotes`) and `le-r-28-starfighter` |
| Evidence | The AAT-1 record preserves "Ion Vulnerability: takes double damage from ion weapons." It is the only published vehicle record carrying ion vulnerability or immunity text. The R-28's weapon is named "medium ion cannons" while its printed damage line reads 6d10x2 with no ion type. |
| Confirmed behavior | Neither is automated: no damage authority applies an ion vulnerability, and the R-28 weapon is refused (`STOCK_DAMAGE_ION_UNVERIFIED`). |
| Unresolved question | What the AAT-1 vulnerability doubles (the rolled ion damage before halving, the damage to hit points, or the amount compared to the threshold) and how it combines with shield rating and damage reduction; whether the R-28's cannons deal ion damage. |
| Options | None supported by the source text. |
| Recommended ruling | None |
| Implementation impact | AAT-1 receives no ion vulnerability; the R-28 ion cannons stay refused. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 28 (2026-11-03):** appended V-P6C-04 and V-P6C-05. No existing entry changed.

### Owner direction on V-P6C-02, and findings on V-P6C-04 / V-P6C-05 (2026-11-03; appended, nothing above is rewritten)

**V-P6C-02 - owner direction recorded.** The project owner directed that a battery's number of weapons must NOT be inferred from its number of gunners and that Core p. 170 establishes only "up to six identical weapons" (no equality with the gunners). The equality requirement written into the battery model in commit fc510fc was an invented restriction and is removed. Implemented: weapon quantities (total, available, participating) and gunner quantities are independent; FULL-BATTERY mode still requires a printed weapon count; INDEPENDENT-WEAPON mode (Core p. 170: a battery's weapons may fire independently without battery assistance) needs only the printed gunner count and removes exactly 2 x (gunners - 1) from the printed total when that arithmetic reconciles. The original question (how many weapons when only gunners are printed) is answered by the direction "do not guess; use independent firing". Status: `RESOLVED_OWNER_DIRECTION`. Implementation: `vehicle-weapon-battery.js`, `vehicle-stock-weapon-groups.js`, `vehicle-stock-weapon-items.js`; commit recorded in the revision note below.

**V-P6C-04 - findings after tracing the published text (status unchanged: `DEFERRED_RULES_REVIEW`).** Core pp. 159-160 (read from the OCR): "first subtract half of the ion damage from the target's hit points. Creatures that do not have cybernetic prosthetics are singed by the ion energy but suffer no other ill effects. Droids, vehicles, electronic devices, and cybernetically enhanced creatures may suffer additional effects": 0 HP -> -5 steps and unconscious/disabled; ion damage (before being halved) at or above the damage threshold -> -2 steps. Cybernetic Prosthesis (p. 137): a creature with cybernetic prosthetics "takes full damage" from ion attacks. Shield rating (p. 161): "reduce the damage by the SR; remaining damage is dealt to hit points, applying damage reduction normally" (shields first, then damage reduction). Generic Hit Points 0 and Damage Threshold sections (Combat chapter; "Falling Unconscious" is on p. 147): a droid, object or vehicle reduced to 0 HP is disabled, "however, if the damage that reduced it to 0 hit points equals or exceeds its damage threshold, the droid, object, or vehicle is destroyed instead" (a creature is killed). Settled and implemented: the three target kinds above; shields before damage reduction; 2 steps; 5 steps/disabled. NOT settled (reported at runtime through `ionRuleDeferred`, the reversible outcome applied): (1) whether the full ion amount compared to the threshold is the rolled amount (current engine reading for ion and stun) or the amount after shield rating and damage reduction (the ordinary reading) - the two coincide when the target has neither; (2) whether the generic destroyed/killed rule governs an ion hit that reaches 0 HP and the threshold (implemented: disabled only); (3) whether a creature with prosthetics counts as the "cybernetically enhanced" creature of the ion paragraph (read as the same set - prosthetics get full HP damage and the extra effects); (4) the combination of the two-step ion baseline with the optional double-threshold house rule (the larger, not additive). Recognition of prosthetics uses the structured equipment tags `cybernetic` + `prosthesis`; a prosthesis the actor does not own as an item is invisible to the rule.

**V-P6C-05 - findings (status unchanged: `DEFERRED_RULES_REVIEW`).** AAT-1 (Core p. 176): "Due to a design flaw, the AAT takes double damage from ion weapons." The source-backed vulnerability authority (`damage-vulnerability-authority.js`) reads this from the digest-verified record only and records it on the packet; it is NOT applied because the text does not order the doubling against ion halving, shield rating, damage reduction (the AAT-1 has DR 15 and no shield rating), the threshold comparison, the weapon multiplier or battery dice, and no combination is fully settled.

- **Revision 29 (2026-11-03):** appended the owner direction on V-P6C-02 and the findings on V-P6C-04 and V-P6C-05. No existing text changed.

### V-P6C-06 - Payload versus launcher capacity, and reloading, for vehicle launchers

| Field | Value |
|---|---|
| Decision ID | V-P6C-06 |
| Rules domain | Vehicle weapons (finite ammunition) |
| Feature | Ammunition supply and reloading of vehicle missile, torpedo, rocket, mine and grenade launchers |
| Source | Core Rulebook, Vehicles (statblock "Payload" line; Missiles and Torpedoes); Core Equipment (personal launchers: "holds four missiles... reloaded as a full-round action"); Starships of the Galaxy pp. 45-46 (launcher capacities) and Fire-Linked Weapons (ammunition consumption) |
| Evidence | The Core defines the statblock Payload as the vehicle's complement of grenades, rockets, missiles and torpedoes ("if the vehicle has no payload, this line is absent"). Starships of the Galaxy prints launcher capacities as separate figures (light concussion missile launcher 6, medium 16, heavy 30, proton torpedo launcher 3, shieldbuster 4, mine launchers 6) and says fire-linked missiles and torpedoes consume one shot per fire-linked launcher. 169 stock groups are ammunition-limited; 24 print a payload count; 33 are refused for ammunition alone. |
| Confirmed behavior | Nothing is enabled: a finite supply is never treated as unlimited. The existing `AmmoSystem` only tracks when the optional `trackBlasterCharges` house rule is on. |
| Unresolved question | (1) How does the printed payload relate to the launchers' loaded capacity (is the loaded count a share of the payload)? (2) What action reloads a vehicle launcher from the payload, and what does it cost? (3) Does each attack always spend one unit per launcher, including for a missed lock-on follow-up attack? |
| Options | None supported by the verified text beyond the figures above. |
| Recommended ruling | None |
| Implementation impact | The ammunition ledger (P6B-D-049) cannot be specified; area damage (P6B-D-048) and lock-on (P6B-D-047) are separate engineering items. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 30 (2026-11-04):** appended V-P6C-06. No existing entry changed.

### Owner addendum 2026-11-04: V-P6C-03, V-P6C-04, V-P6C-05 (appended; nothing above is rewritten)

**Decision hierarchy adopted by the owner:** A explicit published rule -> implement, no ruling; B existing system authority -> reuse; C explicit project interpretation -> implement and document as policy (not RAW); D genuine rules gap -> ask. Every decision is classified PUBLISHED_RULE / EXISTING_ENGINE_AUTHORITY / PROJECT_INTERPRETATION / SOURCE_UNRESOLVED.

**V-P6C-03 (battery aiding battery) - resolved by PUBLISHED_RULE.** Core Rulebook p. 170 (Aid Another, read from the OCR): "As a standard action, you can aid an ally's next skill check, ability or attack roll... A gunner can grant a +2 bonus on another character's attack roll by making an attack against a Reflex Defense of 10." Timing is the ally's next attack roll; the bonus is consumed once; no end-of-round expiry. Multiple assisting batteries and unusual stacking remain SOURCE_UNRESOLVED and stay unavailable. Status: `RESOLVED_PUBLISHED_RULE` for the ordinary single-aid case.

**V-P6C-04 (ion ordering) - resolved by PROJECT_INTERPRETATION.** Sequence: vulnerability -> shield rating -> damage reduction -> kept full amount -> hit-point halving -> threshold comparison on the kept amount; at 0 HP the specific ion disable (-5 steps, disabled/unconscious) governs the generic destroy rule for an ion-only hit, with no extra -2. The damage type stays ion for every target. Decision matrix: docs/audits/vehicles/ion-damage-decision-matrix.md. Status: `RESOLVED_PROJECT_INTERPRETATION`.

**V-P6C-05 (AAT-1) - resolved by PROJECT_INTERPRETATION for the AAT-1; R-28 remains `SOURCE_UNRESOLVED`.** The published x2 applies to the incoming ion damage after the weapon's own calculation and before shield rating, damage reduction and halving (worked example: 40 -> 80 -> DR 15 -> 65; HP 32; 65 vs threshold 33). The R-28's medium ion cannons print no ion type on the damage line (the narrative calls them nonlethal ion munitions); the canonical evidence is not edited, so the group stays refused.

**Starship-scale area attacks - PUBLISHED_RULE (Core, Vehicle Combat).** "Area attacks (including autofire, burst radius weapons, and splash weapons) are resolved as attacks on a single target in starship scale unless the weapon is specifically listed as having a starship-scale area attack." The encounter scale is character scale when characters on foot are involved and starship scale when the scene involves vehicles only (Core, Scale).

**Guided missiles - PUBLISHED_RULE (Core, Missiles and Torpedoes).** Aiming locks the weapon on; a missed missile or torpedo attacks again on the next turn at the same bonus with -5 and no action, then self-destructs; Reflex Defense 30, 10 hit points; one launch is one unit of ammunition.

**V-P6C-06 (ammunition) - partly PROJECT_INTERPRETATION.** Payload (the vehicle's complement), loaded ammunition, reserve and launcher capacity are separate quantities. Initial loading convention for a verified single-launcher configuration: loaded = min(payload, certified capacity), reserve = payload - loaded; not applied where the launcher allocation is ambiguous. Reload action costs are not inferred from personal launchers; a GM reload operation transfers reserve to loaded without creating ammunition.

- **Revision 31 (2026-11-04):** appended the owner addendum. No existing text changed.

### Engineering status note: ammunition ledger and guided projectiles (2026-11-04; implements the owner addendum, no new question)

Implemented as PUBLISHED_RULE (lock-on, Reflex 30 / 10 HP / -5, no second charge, starship-scale single-target splash) and PROJECT_INTERPRETATION (initial loading min(payload, capacity); exact-designation launcher identity; GM reload that creates nothing). No published group is a complete launcher family (none has a verified single launcher); 18 wait for a GM-certified allocation. V-P6C-06 stays recorded as a project interpretation, with the reload action cost explicitly NOT inferred.

- **Revision 32 (2026-11-04):** appended this status note. No existing entry changed.

### Complete Weapon Ecosystem addendum (2026-11-04): newly recorded questions V-P6C-07 .. V-P6C-10 (appended; nothing above is rewritten)

### V-P6C-07 - Miss damage of an area attack that resolves as a single-target attack at starship scale

| Field | Value |
|---|---|
| Decision ID | V-P6C-07 |
| Rules domain | Vehicle weapons (area attacks at starship scale) |
| Feature | Miss damage of an area attack that resolves as a single-target attack at starship scale |
| Source | Core Rulebook, Special Combat Rules: Area Attacks (p. 155) and Vehicle Combat: Scale; Rebellion Era Campaign Guide, Anti-Aircraft Flak Pod |
| Evidence | Core Area Attacks: "Creatures you hit take full damage, and creatures you miss take half damage." Splash weapons: the primary target takes full damage on a hit and half if the attack misses. Core Scale: "area attacks (including autofire, burst radius weapons, and splash weapons) are resolved as attacks on a single target in starship scale unless the weapon is specifically listed as having a starship-scale area attack." The flak pod, which IS listed as a starship-scale area attack, prints half damage on a miss. |
| Confirmed behavior | At starship scale an ordinary splash, burst or autofire attack is an attack on a single target (owner direction, PUBLISHED_RULE); the hit deals the ordinary damage. Implemented since P6C-3B. |
| Unresolved question | Whether the single target of such an attack takes half damage when the attack misses (the area-attack miss rule), or nothing (an ordinary single-target miss). Implemented behaviour is the ordinary single-target miss (no damage); it is the absence of an effect, not a chosen reading. |
| Options | Source text supports both: the area-attack miss rule (Area Attacks, splash weapons) and the single-target resolution (Scale). No other published text addresses it. |
| Recommended ruling | None |
| Implementation impact | Affects the 3 executable starship-scale-only stock groups, every future splash/torpedo/missile/ion-bomb group and starship-scale autofire. They stay OFFLINE_EXECUTABLE for the hit outcome; the miss outcome is pending this ruling. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6C-08 - Burst Fire feat on a vehicle weapon

| Field | Value |
|---|---|
| Decision ID | V-P6C-08 |
| Rules domain | Feats and vehicle weapons |
| Feature | Burst Fire feat on a vehicle weapon |
| Source | Core Rulebook, Feats (Burst Fire) and Special Combat Rules: Autofire |
| Evidence | Burst Fire (Strength 13, Weapon Proficiency (heavy weapons), proficient with the weapon): when using a ranged weapon with autofire capability in autofire mode, fire a short burst as a single attack against a single target at -5 for +2 dice of damage; expends five shots; not an area attack. Starships of the Galaxy lists the autofire-capable vehicle weapons (double, quad and fire-linked blaster cannons, laser cannons, light ion cannons and light turbolasers). |
| Confirmed behavior | Autofire is a swift-action mode of an autofire-capable vehicle weapon; Burst Fire is a feat of a character. |
| Unresolved question | Whether the feat applies when the gunner or pilot fires a vehicle weapon (and whether the feat's prerequisites and heavy-weapon proficiency are evaluated for the operating character), and what shots a vehicle weapon expends. |
| Options | None supported by the text. |
| Recommended ruling | None |
| Implementation impact | Burst Fire for vehicle weapons is not implemented (no automation is offered). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6C-09 - Whether an autoblaster has an autofire setting

| Field | Value |
|---|---|
| Decision ID | V-P6C-09 |
| Rules domain | Vehicle weapons (modifications) |
| Feature | Whether an autoblaster has an autofire setting |
| Source | Starships of the Galaxy, Weapon Systems: Autoblaster; Table 3-5 (p. 47) |
| Evidence | "Blaster cannons can be designed with a higher cyclic firing rate so long as they have sufficient cooling systems to keep the firing elements from overheating. Only single-mounted blasters are generally made into autoblasters, however." Table 3-5 prints no damage, +0 EP, Restricted, cost x2. The text names the autofire-capable vehicle weapons in the Double/Quad and Fire-Linked paragraphs and does not name the autoblaster there. |
| Confirmed behavior | Cost multiplier x2, availability Restricted, +0 emplacement points, applies to a single-mounted blaster cannon. |
| Unresolved question | Whether the higher cyclic rate gives the weapon an autofire setting (and how it interacts with the autofire rules for double, quad and fire-linked weapons), or has a different effect. |
| Options | None supported by the text. |
| Recommended ruling | None |
| Implementation impact | The autoblaster row stays SOURCE_VERIFIED and is not installable. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6C-10 - Combining double, quad, fire-linked and cannon-enhancement damage on one weapon

| Field | Value |
|---|---|
| Decision ID | V-P6C-10 |
| Rules domain | Vehicle weapons (configurations) |
| Feature | Combining double, quad, fire-linked and cannon-enhancement damage on one weapon |
| Source | Starships of the Galaxy, Weapon Systems: Cannon, Double/Quad; Cannon Enhancements; Fire-Linked Weapons; Table 3-5 (p. 47) |
| Evidence | Each configuration prints its own damage increase (+1d10 / +2d10), emplacement points and cost multiplier. Fire-linked weapons: "Weapons of any type that deal damage can be fire-linked"; double and quad cannons are "reciprocating multibarrel weapons"; enhancements "boost the damage output" of a blaster, a laser (but not a turbolaser) or an ion cannon. |
| Confirmed behavior | Each configuration individually; fire-linked turbolasers are not weapon batteries; triple cannons are functionally identical to double cannons. |
| Unresolved question | Whether (and how) the damage increases combine when a weapon carries more than one configuration (for example a fire-linked double cannon with enhancements), and the cost and emplacement-point arithmetic of a combination. |
| Options | None supported by the text. |
| Recommended ruling | None |
| Implementation impact | Combinations are refused when configurations are implemented; each configuration is applied alone. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 33 (2026-11-04):** appended V-P6C-07 .. V-P6C-10 (Complete Weapon Ecosystem addendum). No existing entry changed.

### V-P6C-11 - What the "x2 / x3 / x4 / x5" cost entries of Table 3-5 multiply

| Field | Value |
|---|---|
| Decision ID | V-P6C-11 |
| Rules domain | Vehicle weapons (configurations and the autoblaster) |
| Feature | Cost of the autoblaster (x2), double cannon (x3), quad cannon (x5), fire-linked weapon 2 (x2) and 4 (x4), cannon enhancements (x2) and advanced cannon enhancements (x5) |
| Source | Starships of the Galaxy, Table 3-5 (p. 47) and Weapon Systems: Cannon, Double/Quad; Fire-Linked Weapons |
| Evidence | The cost column prints a credit amount for most rows, "+4,000" / "+1,000" for the point-defense, docking-gun and optional fire-link rows (an explicit addition per weapon), and "x2", "x3", "x4", "x5" for the rows above. The Fire-Linked text says fire-linked weapons use up more space than a double or quad weapon "but costing less" (fire-linked 2 is x2 against x3 for double; fire-linked 4 is x4 against x5 for quad). The text does not define the multiplier. The repository has always refused these rows as COST_TYPE_NOT_RESOLVED_BY_PUBLISHED_RULES. |
| Confirmed behavior | Damage, emplacement points, availability and the weapons each applies to are printed (see V-P6C-10). |
| Unresolved question | Whether "xN" multiplies the cost of the base weapon to give the configured weapon's TOTAL cost (so retrofitting an installed weapon would cost the difference), or is a multiple charged IN ADDITION to the base weapon; and whether the multiplier applies before or after the nonstandard x5 modification. |
| Options | Both readings are consistent with the cost ordering in the Fire-Linked text. |
| Recommended ruling | None |
| Implementation impact | The configuration rows (double, triple, quad, fire-linked, enhancements) and the autoblaster cannot be priced and stay not installable. Point defense (an explicit "+4,000 per weapon") is unaffected and implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 34 (2026-11-04):** appended V-P6C-11. No existing entry changed.

### V-P6C-12 - Range measurement convention and the Table 10-2 row of a stock group (implemented project convention, 2026-11-04)

| Field | Value |
|---|---|
| Decision ID | V-P6C-12 |
| Rules domain | Vehicle weapons (range) |
| Feature | How the distance between an attacking vehicle and its target is counted, and which Table 10-2 row a published stock group uses |
| Source | Core Rulebook, Vehicles, Vehicle Combat: Range Modifier and Table 10-2: Vehicle Weapon Ranges |
| Evidence | The Core gives the band penalties (point blank 0, short -2, medium -5, long -10) and the band limits per weapon type and scale, in squares. It does not define how squares are counted between tokens of different sizes, or how a statblock's weapon is matched to a table row. |
| Confirmed behavior | Band limits and penalties are printed and implemented exactly (data/vehicle-weapon-ranges.json, getRangePenalty). |
| Unresolved question | Not blocking: the implementation counts squares from the attacker's nearest square to the target's nearest square, diagonals as one square (Chebyshev), adjacent = 1, same square = 0, using each token's footprint; and it reads a stock group's row from the exact weapon words of its printed designation (laser cannon, blaster cannon, autoblaster, ion cannon, turbolaser, torpedo or missile, point-defense, tractor beam, gravity well), refusing a designation that names none or several. |
| Options | Center-to-center counting; hex grids (refused as unsupported). |
| Recommended ruling | None |
| Implementation impact | Five stock groups with no Table 10-2 designation became non-executable. The convention can be overridden by a ruling without changing the data. |
| Status | `IMPLEMENTED_PROJECT_CONVENTION` (owner may override) |
| Decision authority | Project owner |
| Resolution | |

- **Revision 35 (2026-11-04):** appended V-P6C-12. No existing entry changed.

### Owner rulings 2026-11-04 (appended; nothing above is rewritten): V-P6C-07, V-P6C-08, V-P6C-09, V-P6C-10, V-P6C-11

- **V-P6C-07 - `RESOLVED_PROJECT_INTERPRETATION`.** An ordinary splash or area weapon resolved against one target at starship scale keeps the Core area-attack miss rule (Core Special Combat Rules: Area Attacks, p. 155): a hit deals full damage, a miss deals HALF; Shield Rating, Damage Reduction and the other defenses apply afterwards through their existing authorities; starship scale restricts the NUMBER of targets, it does not replace the damage rule. Implemented: `ruleData.halfDamageOnMiss` is carried with the attack of every vehicle weapon that has a published ordinary area (aftermarket launchers and the executable stock splash groups); a natural 1 keeps the engine's existing no-damage rule; single-target weapons are unchanged; critical-hit doubling is unchanged (vehicle rule). Not implemented: the Vehicular Evasion talent and the character-scale multi-target area. Test: p36.
- **V-P6C-08 - `RESOLVED_PUBLISHED_RULE`.** Starships of the Galaxy, Starship Feats, authorizes Burst Fire with autofire-capable vehicle weapons (the TIE fighter laser-cannon example adds the extra dice before the vehicle multiplier). To be implemented in WE-5 for the actual operating character with verified feat evidence.
- **V-P6C-09 - `RESOLVED_PROJECT_INTERPRETATION`.** The autoblaster modification grants autofire capability to an eligible single-mounted blaster cannon (cost x2 total, +0 EP, Restricted); the base weapon's dice are unchanged; normal fire and autofire both remain available; no compatibility with double or quad configurations is inferred. To be implemented in WE-6.
- **V-P6C-11 - `RESOLVED_OWNER_RULING`.** The "x2 / x3 / x4 / x5" entries of Table 3-5 are TOTAL-cost multipliers of the base weapon (a 1,200-credit blaster cannon as a double cannon costs 3,600), not surcharges; rows marked "+" (point defense, docking gun, optional fire link) are additions. Emplacement-point adjustments apply separately; availability is the more restrictive. Combinations need a separately validated composition rule. To be implemented in WE-4.
- **V-P6C-10 - `RESOLVED_OWNER_RULING` (individual configurations).** Double (+1 die), triple (= double), quad (+2), fire-linked 2 (+1), fire-linked 4 (+2), cannon enhancement (+1) and advanced enhancement (+2) dice are added before the vehicle multiplier; double/triple/quad are alternatives, fire-linked 2/4 are alternatives, enhancements are alternatives, enhancements never apply to turbolasers, nothing stacks automatically; compatible combinations come later through a verified composition system.

- **Revision 36 (2026-11-04):** recorded the owner rulings above. No earlier text changed; the original questions stay as written.

### V-P6C-13 - Shieldbuster torpedoes: what "half damage against anything but shields" halves

| Field | Value |
|---|---|
| Decision ID | V-P6C-13 |
| Rules domain | Vehicle weapons (shieldbuster torpedoes) |
| Feature | Shieldbuster torpedo (T-33 type) |
| Source | Starships of the Galaxy, Weapon Systems: Shieldbuster Torpedoes |
| Evidence | "Against anything but shields, shieldbusters deal half damage. If an attack from a shieldbuster torpedo exceeds a target's SR, the target loses 10 points from its SR (rather than the normal 5)." |
| Confirmed behavior | The SR loss is 10 instead of 5 when the attack exceeds SR. A target with no shields takes half damage. |
| Unresolved question | Against a shielded target, whether the full damage is first compared with and reduced by SR and only the damage that reaches Hull is halved, or the damage is halved before SR is applied (which also changes whether the attack "exceeds SR" for the -10 rule). |
| Options | (a) SR is applied to the full damage, the remainder is halved. (b) The damage is halved, then SR is applied. Both readings are supported by the sentence. |
| Recommended ruling | None |
| Implementation impact | Shieldbuster torpedoes (aftermarket launcher row and stock launcher groups) stay unimplemented as a weapon family; the SR-loss amount is a one-line change once the ordering is ruled. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### V-P6C-14 - Gravity well projector: duration and removal of the interdiction field

| Field | Value |
|---|---|
| Decision ID | V-P6C-14 |
| Rules domain | Vehicle weapons (gravity well projectors) |
| Feature | Gravity well projector |
| Source | Starships of the Galaxy, Weapon Systems: Gravity Well Projectors |
| Evidence | Treated as an area attack: the operator chooses a 4x4-square (starship scale) area within range and attacks Reflex Defense 10. On success a hyperspace interdiction field is created in those squares; a starship that starts its turn in a covered square may not activate its hyperdrive that turn. |
| Confirmed behavior | Area size, the Reflex 10 attack, and the effect on a ship that starts its turn in the field. |
| Unresolved question | How long the field lasts, whether it can be moved, dropped or stacked, and whether the projector must keep operating it. The text states none of these. |
| Options | None supported by the text. |
| Recommended ruling | None |
| Implementation impact | Only the attack and the one-turn effect can be modelled; a persistent field object needs a duration. Not implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 37 (2026-11-04):** appended V-P6C-13 and V-P6C-14. No existing entry changed.

- **V-P6C-13 - `RESOLVED_PROJECT_INTERPRETATION` (owner, 2026-11-04).** A shieldbuster meets Shield Rating at full strength; if it exceeds SR the target loses 10 SR instead of 5; what reaches the hull is halved; Damage Reduction follows. Against a target with no shield it deals half damage. Printed rule: Starships of the Galaxy, Shieldbuster Torpedoes. Sequencing is the project interpretation. Implemented in `shield-mitigation-resolver.js` (isShieldbuster, SR -10) and `damage-mitigation-manager.js` (hull halving before DR), flagged by the weapon authority via `ruleData.shieldbuster`.
- **Revision 38 (2026-11-04):** recorded the V-P6C-13 interpretation. The original question stays as written above.

### V-P6C-15 - Noticing a space mine: how the Stealth +5 forms the Perception DC

| Field | Value |
|---|---|
| Decision ID | V-P6C-15 |
| Rules domain | Vehicle weapons (space mines) |
| Feature | Space mine detection reaction |
| Source | Starships of the Galaxy, Space Mines |
| Evidence | "A space mine has a Stealth bonus of +5 (including size modifiers), which sets the DC to notice the space mine. Whenever a starship is about to enter the same square as a space mine, the pilot can make a Perception check as a reaction to notice the mine and choose a different square to move into instead. If the ship has a system operator, the system operator may make a Use Computer check as a reaction as well, using the ship's sensors to detect the mine." |
| Confirmed behavior | Deployment (swift action), detonation on entry, area attack on all ships in the square, full on a hit and half on a miss, IFF exemption and command detonation, the +5 / 7d10x2 and heavy +5 / 6d10x5 (-20 against targets smaller than Colossal) statistics, six mines per launcher. |
| Unresolved question | How a Stealth bonus of +5 becomes a DC (a fixed DC of 15, a Stealth check rolled by the mine's owner, or another formula), and whether a ship that has noticed a mine may be moved by the pilot mid-path by the system. |
| Options | None supported by the text. |
| Recommended ruling | None |
| Implementation impact | Mines detonate on entry; the noticing reaction is not automated (a GM may remove or detonate a mine). The advanced mine (+10, 9d10x2) has no launcher row and is not offered. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 39 (2026-11-04):** appended V-P6C-15.

### V-P6C-16 - Ion bombs: range and target of a dropped bomb

| Field | Value |
|---|---|
| Decision ID | V-P6C-16 |
| Rules domain | Vehicle weapons (ion bombs) |
| Feature | Ion bomb / ion bomb rack |
| Source | Starships of the Galaxy, Weapon Systems: Ion Bombs |
| Evidence | "Because of their primitive fin-stabilized guidance system, the bombs are usable only in an atmosphere, and attacks with them take a -5 penalty. Ion bombs may target a square directly beneath the ship that deploys them. On impact, they create a strong ion field that deals 5d10 points of ion damage within a 10-square radius. Ion bomb racks can hold up to four ion bombs." |
| Confirmed behavior | Atmosphere only (the repository already has the GM-set vehicle environment, which would be the gate), -5 attack, 5d10 ion damage, 10-square radius, rack capacity four. |
| Unresolved question | Whether "may target a square directly beneath the ship" limits the bomb to that square or only permits it among other targets (Table 10-2 has no bomb row, so no range band exists), what Reflex Defense or area rule applies to creatures in a 10-square radius at character scale, and whether the rack's cost/expansion beyond four is defined. |
| Options | None supported by the text. |
| Recommended ruling | None |
| Implementation impact | The ion bomb rack and stock "ion bomb" groups stay unimplemented; the shared launcher, ammunition, ion-damage and area machinery is ready once a range/target rule is ruled. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 40 (2026-11-04):** appended V-P6C-16.

### V-P6C-15 - OWNER RULING (appended 2026-11-05; the question above is preserved)

| Field | Value |
|---|---|
| Decision ID | V-P6C-15 |
| Status | `RESOLVED_PROJECT_INTERPRETATION` |
| Resolution | The mine's printed Stealth bonus (+5, size included) forms its detection DC as a Stealth check `1d20 + 5`, rolled ONCE when the mine is deployed and persisted with the mine (never rerolled per observer). Before a ship enters the mined square its pilot may make a Perception check as a reaction and a system operator a Use Computer check as a reaction (using the ship's sensors); a success lets the pilot choose a different square, a failure leaves the normal trigger. Movement that cannot be intercepted before entry uses a GM-mediated reaction workflow: nothing detonates before the published reaction opportunity. Mine entry follows the move's RECORDED path (Foundry's movement data) when it establishes one; otherwise only the destination is tested and the GM records a crossing explicitly (P6B-D-073). |
| Decision authority | Project owner |
| Implementation | commit 705623c (`vehicle-space-mine.js`, `vehicle-mine-service.js`: `deploy`, `onTokenMoved`, `adjudicateEntry`, `attemptNotice`, `resolveEntry`; sheet mine panel; test p48) |
| Engineering boundaries (not rules) | The reaction rolls use the existing skill-roll and sensor-check authorities and spend a reaction through ActionEconomyConsumption; there is no "system operator" crew station, so the operator is the crew actor the GM names (the selected token on the sheet); the recorded-path reader follows Foundry V13 movement data and is not live-verified. |

- **Revision 41 (2026-11-05):** recorded the V-P6C-15 owner ruling.

### V-P6C-16 - OWNER RULING (appended 2026-11-05; the question above is preserved)

| Field | Value |
|---|---|
| Decision ID | V-P6C-16 |
| Status | `RESOLVED_PROJECT_INTERPRETATION` |
| Resolution | An ion bomb may target the square directly beneath the deploying ship; this narrow reading is the project's ruling, not a rewrite of the printed rule. Atmosphere only, printed -5 attack, 5d10 ion damage, 10-square radius, four bombs per rack (the existing ammunition ledger), standard ion-damage and shared area-attack rules (full on a hit, half on a miss, existing Evasion interaction) for eligible targets. No Table 10-2 band, no distant or arbitrary target, no persistent field. If impact geometry cannot be established, the GM confirms an impact square inside the ship's footprint. |
| Decision authority | Project owner |
| Implementation | commit 705623c (`vehicle-ion-bomb.js`, `vehicle-ion-bomb-service.js`, `ion-bomb-rack` launcher; sheet panel; test p49) |
| Engineering boundaries (not rules) | The 10 squares are counted in the Scene's grid squares with no scale conversion; the deploying ship is not a target of its own bomb; atmosphere is the existing GM-set vehicle environment (unknown never allows it). Stock statblock groups that print ion bombs are not wired to the service and stay refused. |

- **Revision 42 (2026-11-05):** recorded the V-P6C-16 owner ruling.

### V-P6C-17 - Autofire mode switch cost for double / quad / fire-linked cannons (OWNER CORRECTION)

| Field | Value |
|---|---|
| Decision ID | V-P6C-17 |
| Rules domain | Vehicle weapons (autofire) |
| Source | Starships of the Galaxy, printed p. 45 |
| Confirmed behavior | A swift action is required to switch between normal and autofire modes for the listed double / quad and fire-linked cannons; the cost applies in both directions. |
| Status | `RESOLVED_PUBLISHED_RULE` |
| Resolution | The switch costs a swift action in both directions for aftermarket double / quad / fire-linked cannons, paid by the weapon's named operator; no other configuration is extended (an autoblaster and stock groups keep the one-way price of the Core "set to autofire"). Stock statblock groups are not classified by label as double/quad/fire-linked cannons. |
| Implementation | commit 705623c (`VehicleFireModeService.setMode`, `autofireSwitchBothWays` on the weapon authority, test p38) |

- **Revision 43 (2026-11-05):** recorded V-P6C-17.

### V-P6C-18 - Initial vehicle ammunition and ammunition purchasing (OWNER-APPROVED PROJECT HOUSE RULE, 2026-11-05)

| Field | Value |
|---|---|
| Decision ID | V-P6C-18 |
| Classification | Owner-approved project house rule, **not** an explicit universal RAW statement |
| Status | `RESOLVED_PROJECT_HOUSE_RULE` |
| Setting | World GM setting `initialVehicleAmmunitionIncluded` ("Initial Vehicle Ammunition Included"), default **On**, read only through `HouseRuleService` |
| On (default) | A newly created stock vehicle's launchers start with the published payload at no charge (a one-time creation benefit, not a refill). |
| Off | A new launcher starts empty; its initial ammunition is bought at the published per-round price. A GM may deliberately grant the published starting ammunition (no credit transaction, for example for an NPC vehicle), never above the published payload. |
| Always | A GM-configured payload is the GM's own certified allocation (independent of the setting). Installing a launcher grants no ammunition. Reloads / replacement ordnance pay the published price. Resync, replacement, a deleted Item, reopening a sheet, changing crew, updating the vehicle, restarting Foundry and flipping the setting never refill or change an existing ledger. A missing published payload is never invented (the GM specifies it). |
| Used vehicles | The GM determines the remaining ammunition (the GM grant tool and the GM-configuration tools). |
| Implementation | commit 9aa8ea7 -- ledger policy (`vehicle-ammunition-ledger.js`: `initialStockLedger`, `purchasedInitialLedger`, `planStockPurchase`, `planGmGrant`), `vehicle-stock-weapon-items.js` (issued marker `initialAmmunitionIssued`), `VehicleInstallationService.syncWeaponItems`, `VehicleAmmunitionService.gmGrantStartingAmmunition` / `deliverPurchased`; tests p50 |
| Engineering notes (not rules) | Today no published stock group carries a verified single launcher (all stock launchers are GM-configured), so the "included" payload applies to complete families and to future data; the rule is exercised on synthetic complete families in tests. The issued marker is backfilled for existing stock launchers on the first sync after this change. |

- **Revision 44 (2026-11-05):** recorded V-P6C-18.

### V-P6C-19 - Vehicle-sheet ammunition shortcuts and Party Fund purchases (OWNER-APPROVED WORKFLOW, 2026-11-05)

| Field | Value |
|---|---|
| Decision ID | V-P6C-19 |
| Classification | Owner-approved project workflow (not RAW) |
| Status | `RESOLVED_PROJECT_WORKFLOW` |
| Resolution | The Combat tab's Buy Ammunition button and each finite-ammunition weapon's Buy Ammo button open the existing SWSE Store in a vehicle-ammunition context (the weapon button preselects its launcher). Payment is Personal Credits (the existing TransactionEngine purchase, immediate) or, only when the existing world setting `holonetPartyFundEnabled` is on, the Party Fund as a REQUEST in the existing GM approval queue (`pendingCustomPurchases`, approvalKind `vehicle-ammunition-party-fund`): nothing is deducted or delivered until a GM approves and the settlement succeeds. Only a GM approves; an owner can request but never approve. Purchased ammunition goes to the launcher RESERVE and is never auto-loaded. |
| Integrity | Settlement: revalidate (fund enabled, requester still a recorded owner, launcher and published price unchanged, balance) -> persisted claim (pending -> settling) -> debit the Holonet Party Fund + ledger entry -> deliver through `VehicleAmmunitionService.deliverPurchased` -> approved. A failed delivery restores the fund (verified); an unprovable restore is preserved as `indeterminate` for GM reconciliation and never retried. Duplicate / concurrent approvals settle once. Disabled fund or insufficient balance leave the request pending. |
| Implementation | commit 9aa8ea7 -- `vehicle-ammunition-shop.js`, `vehicle-ammunition-purchase-service.js`, `PartyFundAccess` (messenger service), `store-vehicle-ammunition.js`, sheet shortcuts, GM approvals surface; tests p51 / p52 / p53 |
| Engineering notes (not rules) | A multi-line basket is bought line by line (each line atomic; checkout stops at the first refusal). There is no GM tool yet to resolve an `indeterminate` request beyond reconciling the fund ledger and the reserve by hand (P6B-D-074). |

- **Revision 45 (2026-11-05):** recorded V-P6C-19.

### V-P6C-20 - Ship logistics: fuel, consumables, docking, maintenance (OWNER-APPROVED INTERPRETATIONS AND PROJECT CONVENTIONS, 2026-11-05)

| Field | Value |
|---|---|
| Decision ID | V-P6C-20 |
| Source | Starships of the Galaxy, printed pp. 10 and 14 |
| Published (implemented as printed) | Fuel 50 cr per fuel-day for a Colossal or smaller starship, x100 per larger size (frigate 5,000; cruiser 500,000; station 50,000,000). One fuel-day is spent by a day of realspace or hyperspace travel, an hour of atmospheric flight or combat, or one jump to lightspeed. Restocking consumables costs 10 cr x living creatures aboard x days (droids are not living creatures for this formula). Docking about 20 cr/day, long-term storage 200 cr/month, routine maintenance (every 20 hyperspace jumps, four fuel-days) are reference prices. Simplified upkeep (p. 10) is an alternative method, never charged in addition. |
| Owner interpretation | The printed Consumables value is the ship's MAXIMUM endurance (source data); the remaining supply is mutable play state; a ship cannot hold more than its maximum (plus certified modifications, the existing Extended Range computation). Fuel and consumables are separate resources. |
| Project conventions | Calendar units use the existing V-P6B-02 policy (a month = 30 days, a year = 365); a fuel-tank capacity is not published, so it exists only as an explicit GM configuration (labeled GM_CONFIGURED) and is never derived from Consumables; consumables are initialized once at vehicle creation to the full printed endurance (an explicit project default, GM override); fuel is never invented (0 until the GM configures a tank); living occupants are the assigned living crew plus GM-recorded passengers, or a GM override -- none established means no purchase; the 10 cr/person/day price is applied at purchase time to the current occupants. |
| Not authorized / not implemented | Automatic docking, maintenance or simplified-upkeep billing; maintenance readiness tracking (no reliable hyperjump record exists); automatic consumable depletion (no dependable campaign clock; the GM adjusts); crew wages (GM-defined contracts, no published formula). |
| Status | `RESOLVED_PROJECT_INTERPRETATION` |
| Implementation | commit 737ecd7 (corrected by the acceptance-corrections commit that follows it) -- `vehicle-logistics.js` (domain), `VehicleLogisticsService` (the only writer of the guarded flag `shipLogistics`), the logistics kind of the Party Fund workflow, store modes `fuel` / `supplies`, the Ship Logistics section of the V2 sheet; tests p54 |

- **Revision 46 (2026-11-05):** recorded V-P6C-20.

- **Acceptance corrections to V-P6C-20 (2026-11-05):** (1) paid resource delivery (`deliverPurchased`) requires a GM caller and the persisted settlement record of that very request (state `settling`, same vehicle, resource, days and price) -- a pending, mismatched or finished request authorizes nothing; initialization has no system bypass: only a GM, or the creating user for a just-created vehicle (`initializeOnCreate`), and only once; (2) the supplies price per day and the basket total are computed by the services; (3) fuel event ids are service-issued (`fe_<clock>_<rand>`) and idempotency is permanent: a bounded window of recent ids plus a floor (the newest dropped id time) refuses any replay, however old.
- **Final integrity checks on V-P6C-20 (2026-11-05):** (a) a Party Fund settlement delivers fuel or consumables at most once, including repeated or concurrent calls while the request is still `settling`: the request id is recorded in the SAME write as the delivery (bounded window + floor by request time); (b) fuel-event idempotency, stated precisely: **no event id is ever processed twice**; ids are issued newer than everything the state has recorded (so a backward clock or the same millisecond never makes a new event look old); an id that was issued but never used is refused only if more than 200 later events have been processed since (reason `FUEL_EVENT_STALE_REISSUE`: issue a fresh id) -- it is never replayed and never a double spend.

### V-P6C-21 - Stock launchers: does a printed Payload line alone establish a canonical ammunition pool? (QUESTION, 2026-11-05)

| Field | Value |
|---|---|
| Decision ID | V-P6C-21 |
| Rules domain | Vehicle weapons (finite ammunition, stock statblocks) |
| Feature | Stock missile / torpedo / launcher groups with a printed Payload line |
| Source | Core Rulebook and Starships of the Galaxy statblocks ("Payload 12 medium concussion missiles", recorded as `armament.carriedPayloads`); Starships of the Galaxy pp. 45-46 (launcher capacities) |
| Evidence | The statblock prints how many missiles or torpedoes the vehicle carries (the Payload line) and names the ammunition. It prints NO launcher count and no magazine. The magazine sizes (for example a proton torpedo launcher holds three) are published as properties of the launchers a ship BUYS (SotG pp. 45-46); the stock statblocks do not state how many launchers a group has. |
| Confirmed behavior | The Payload is printed. The launcher is identified by its exact printed designation for the groups listed below (payload and identity are now reconciled from the record: 63 groups on 63 vehicles; 52 of them are blocked by nothing else). |
| Unresolved question | Whether a printed Payload alone defines the vehicle's ammunition pool for execution (every carried round may be launched, with no launcher count, magazine or reload step modeled), or whether the number of launchers must also be established before the ammunition ledger runs (the current behavior: a GM certifies the count, reported as GM_CONFIGURED_EXECUTABLE and never counted as canonical). |
| Options | (1) The Payload is the pool; no magazine / reload modeling for stock groups. (2) The launcher count is required (a GM certifies it; or a source prints it). Both are supported by the evidence above; neither is chosen here. |
| Recommended ruling | None |
| Implementation impact | Option 1 would make up to 63 stock groups executable canonically (52 with no other blocker); option 2 keeps them GM-configured. No code path changes until a ruling. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 47 (2026-11-05):** appended V-P6C-21 (with the payload / designation reconciliation that narrowed it to the single launcher-count fact).

### DROID-RD-001 - Stabilized Mount: base appendage instance, or a fitting on a tool appendage? (QUESTION, 2026-11-06)

| Field | Value |
|---|---|
| Decision ID | DROID-RD-001 |
| Rules domain | Droid systems (appendage classification) |
| Feature | Stabilized Mount (catalog id `mount`; a request for `stabilized-mount` resolves to it by name) |
| Source | Core Rulebook, droid appendages section (printed page 190 per the repository's earlier source review; this session read the OCR only: "For five times the listed cost and weight, a tool appendage can be stabilized so that it can hold a larger weapon ... as if wielded in two hands") |
| Evidence | The printed text describes the stabilized mount as something a TOOL appendage is given. The catalog (`scripts/data/droid-systems.js`, `appendages[]`) lists it among the BASE appendages with `canManipulate:false` and `canAttack:false`, and the E2A droid appendage projection (`droid-appendage-projection.js`) already reports every `slot:'appendage'` record as an appendage record. The catalog price and the component's Gate A source-review status (PASS) are not disputed here. |
| Confirmed behavior | The component is purchasable today; it never becomes a manipulator (`canManipulate:false`); it grants no extra attack or action. |
| Unresolved question | Whether a stabilized mount is (a) its own physical appendage instance, as the catalog files it, or (b) a fitting on an existing tool appendage (which would require a host appendage instance of kind `tool`, and would not be a limb or an appendage record at all). |
| Options | (a) Keep the catalog classification: a purchased mount mints a physical-appendage instance with `canManipulate:false`. (b) Reclassify it as a fitting that requires a `tool` host instance (`requiresAppendage: ['tool']`), stored in `droidSystems.appendageEnhancements`. Both readings are supported by the evidence above; neither is chosen. |
| Recommended ruling | None |
| Implementation impact | Gate C-1 follows the repository's existing classification (a) so that no behavior changes without a ruling; this is pinned by `tests/droid-gate-c1-appendage-instances.test.mjs` section 16b. Option (b) is a catalog change (`requiresAppendage`) plus removal of `mount` from the base-appendage predicate's reach. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### DROID-RD-002 - Telescopic Appendage: which appendages can it be fitted to? (QUESTION, 2026-11-06)

| Field | Value |
|---|---|
| Decision ID | DROID-RD-002 |
| Rules domain | Droid systems (appendage enhancements, host kinds) |
| Feature | Telescopic Appendage (Gate A source review: PASS) |
| Source | Core Rulebook, droid appendages (printed page 190 per the repository's source review) and the accessory price table ("Telescopic appendage: appendage cost x 2; weight (normal weight x 2) kg"); Scavenger's Guide to Droids and Galaxy at War stock droid statblocks print "telescopic appendage (1 hand)" and "2 telescopic tool appendages". OCR read this session; the PDF page was not inspected. |
| Evidence | The text says the droid "has an appendage that reaches farther from its body" with twice the normal reach for its size; the table prices it from the cost and weight of the appendage it is fitted to. Stock statblocks show it fitted to a hand and to tool appendages. No located source restricts the host kind. The catalog entry carries no `requiresAppendage`, and the shared quote authority needs the host appendage's price (`appendageBaseCost` / `appendageBaseWeight`) which no consumer supplies, so the component is currently fail-closed (unpurchasable). |
| Confirmed behavior | The price and weight are functions of the host appendage's price and weight; Reach is doubled. It does not add actions or attacks. |
| Unresolved question | Whether "an appendage" is unrestricted across every base-list appendage record (hand, claw, tool, instrument, probe, and the catalog's `mount`), or limited to some of them. |
| Options | Unrestricted across all base-list appendage records (the literal text); a restricted set (no source located that names one). |
| Recommended ruling | None |
| Implementation impact | Gate C-1 supplies the host binding (a ledger-derived `selectedAppendage`); wiring the host-priced quote for this component waits on this answer so a host kind is not invented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### DROID-RD-003 - Upgrade Workshop hard-codes a 10-system cap on a droid's installed ledger (QUESTION, 2026-11-06)

| Field | Value |
|---|---|
| Decision ID | DROID-RD-003 |
| Rules domain | Droid systems (installation capacity) |
| Feature | `UpgradeService.getSlotUsage` for `droid-actor` records (`max: 10`) and its use in the Workshop's apply gate (`hasSlots`) |
| Source | Core Rulebook droid systems (pp. 188-197) as summarized by the repository's own source review (`docs/audits/droids/SWSE_Droid_Rules_to_Schema_v0_15.md` sections 1 and 5: "No generic numeric pool of droid system/component slots is established"; appendages: "any number", Core p. 190). OCR / repository review only. |
| Evidence | The Workshop counts every `system.installedSystems` entry against a constant 10 and disables applying an 11th. The Garage (`DroidCustomizationEngine`) enforces no such cap. Since Gate C-1 each physical appendage is its own ledger entry, so a droid with several appendages reaches the Workshop cap sooner. |
| Confirmed behavior | The repository's source review found no printed universal slot budget for droid systems and states that none should be invented. The cap is Workshop-only display/apply gating. |
| Unresolved question | Whether the Workshop's constant 10 should be removed for droid records (consistent with the source review) or retained as a project convention. |
| Options | Remove the cap for `droid-actor` records. Keep it as a deliberate project convention (it would then count physical components, as it now does). |
| Recommended ruling | None |
| Implementation impact | None until ruled; no code was changed for this. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 48 (2026-11-06):** appended DROID-RD-001, DROID-RD-002 and DROID-RD-003 (Gate C-1 appendage instance identity work).

### CF-RD-001 - Class features whose printed text could not be read (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-001 |
| Rules domain | Class features (non-Force contract, Wave A) |
| Feature | Tough as Durasteel (Martial Arts Master), Fugitive (Outlaw), Mark (Assassin), Score (Charlatan), No Tools Required (Improviser) |
| Source | Galaxy at War; Scum and Villainy; Rebellion Era Campaign Guide. Printed pages not verified. |
| Evidence | The repository OCR text has no legible rule text for these features. Only the registry paraphrase (`data/class-features.json` `sourceText`) exists, which is not a printed source. |
| Confirmed behavior | Feature names and owning classes only. |
| Unresolved question | The exact printed wording (levels, bonus values, action costs, scaling, limits). |
| Options | None. This is a source-access gap, not a ruling choice. |
| Recommended ruling | None |
| Implementation impact | All five blocked until the printed text is supplied. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-002 - Veteran Privateer: which attack rolls? (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-002 |
| Rules domain | Class features |
| Feature | Veteran Privateer (Master Privateer) |
| Source | Force Unleashed Campaign Guide (OCR). Page not verified. |
| Evidence | OCR says "When you make an attack roll, as a free action you can grant yourself a +2 competence bonus on that attack roll", uses per encounter = one-half class level, rounded down. The contract and registry say "melee attack roll". |
| Confirmed behavior | Free action, +2 competence, floor(class level/2) uses per encounter. |
| Unresolved question | Whether the bonus applies to all attack rolls (OCR) or only melee (contract/registry). |
| Options | All attack rolls (OCR wording); melee only (contract/registry wording). |
| Recommended ruling | None |
| Implementation impact | Attack-roll eligibility filter blocked. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-003 - Independent Spirit: scope of the reaction (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-003 |
| Rules domain | Class features |
| Feature | Independent Spirit (Independent Droid) |
| Source | Force Unleashed Campaign Guide (OCR). Page not verified. |
| Evidence | OCR: at 2nd level, once per encounter, as a reaction, a morale bonus to any defense score (your choice), equal to one-half class level rounded down. Registry adds "against a single skill check or attack roll". The OCR gives no duration. |
| Confirmed behavior | Once per encounter, reaction, morale bonus, any defense, floor(level/2). |
| Unresolved question | How long the bonus lasts and whether it is limited to one incoming check or attack. |
| Options | Limited to a single incoming roll (registry); duration unspecified in the printed text located. |
| Recommended ruling | None |
| Implementation impact | Bonus expiry blocked. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-004 - Unflinching: bonus size and uses (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-004 |
| Rules domain | Class features |
| Feature | Unflinching (Gladiator) |
| Source | Knights of the Old Republic Campaign Guide (OCR). Page not verified. |
| Evidence | OCR: at 2nd level, once per encounter, add gladiator level to Fortitude Defense (and damage threshold) or Will Defense until the start of your next turn, as a reaction; declare before the outcome is known; one additional use per encounter at each even-numbered level thereafter. Registry and contract say half-level uses and a half-level scaled bonus. |
| Confirmed behavior | Reaction, choice of Fortitude (with damage threshold) or Will, duration to start of next turn, declare before outcome. |
| Unresolved question | Bonus = full gladiator level (OCR) vs scaled (registry); use count rule (OCR "one additional use at each even level" vs registry "half level"). |
| Options | OCR wording; registry wording. |
| Recommended ruling | None |
| Implementation impact | Bonus value and uses blocked. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-005 - Surprise Attack: legibility of the bonus timing (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-005 |
| Rules domain | Class features |
| Feature | Surprise Attack (Vanguard) |
| Source | Clone Wars Campaign Guide (OCR). Page not verified. |
| Evidence | OCR is garbled: "first attack roll in 4 round against that target equal to one-half your class level". Registry reads "first attack roll in a round". |
| Confirmed behavior | Target unaware or denied Dex to Reflex; bonus = one-half class level. |
| Unresolved question | Confirm "in a round" from the printed page. |
| Options | None beyond reading the printed page. |
| Recommended ruling | None |
| Implementation impact | Round-reset logic blocked pending the printed wording. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-006 - Vehicle Dodge: stacking (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-006 |
| Rules domain | Class features |
| Feature | Vehicle Dodge (Ace Pilot) |
| Source | Core Rulebook (OCR). Page not verified. |
| Evidence | OCR: dodge bonus to Reflex Defense of any vehicle you pilot, one-half class level rounded down; Dex-bonus loss also loses dodge bonuses; "dodge bonuses stack with each other, unlike most other types of bonuses". The contract says "no double stacking". |
| Confirmed behavior | Bonus size, piloted vehicle, lost with Dex-bonus loss, dodge bonuses stack. |
| Unresolved question | Whether the contract's "no double stacking" means no duplicate application of the same feature, or contradicts the printed dodge-stacking rule. |
| Options | Dodge bonuses stack generally (printed); one instance of this feature only. |
| Recommended ruling | None |
| Implementation impact | Stacking policy blocked. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 49 (2026-11-07):** appended CF-RD-001 through CF-RD-006 (class-feature contract Wave A preflight).

### CF-RD-007 - Score: no "after the target has acted" requirement? (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-007 |
| Rules domain | Class features |
| Feature | Score (Charlatan) |
| Source | Scum and Villainy p.32, as summarized by the independent print review. Not re-read by the implementer (OCR unreadable). |
| Evidence | Familiar Foe and Targeted Suspect print "cannot use this ability until after your opponent has acted". The review's wording of Score gives a full-round observation of one target and Deception rerolls keeping the better result, with no such gate. |
| Confirmed behavior | Full-round action observing one target; Deception rerolls against that target through encounter end; keep the better result. |
| Unresolved question | Confirm from the printed page that Score has no "target has acted" requirement. |
| Options | No gate (the review's wording, implemented); the same gate as the other two observation features. |
| Recommended ruling | None |
| Implementation impact | `OBSERVATION_FEATURES['charlatan.score'].requiresActed` (one flag). |
| Status | `IMPLEMENTED_PER_PRINT_REVIEW` (owner confirmation requested; one-flag change if the printed page differs) |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-008 - Executive Leadership: which turn does "until the end of their turn" cover? (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-008 |
| Rules domain | Class features |
| Feature | Executive Leadership (Corporate Agent) |
| Source | Knights of the Old Republic Campaign Guide, Corporate Agent (OCR; page not verified) |
| Evidence | Swift action, as many times per encounter as half the Corporate Agent level; an ally within line of sight gains, until the end of their turn, one of: +2 squares base speed, +2 morale bonus on attack rolls, or +2 morale bonus to all defenses (the Agent's choice). |
| Confirmed behavior | Swift action; floor(level/2) uses per encounter; one of three listed benefits; morale bonuses; ally in line of sight. |
| Unresolved question | Which of the ally's turns the benefit covers when the Agent acts during the ally's own turn, after the ally's turn, or before it in the round. |
| Options | The ally's next turn; the ally's current turn if it has not ended; the remainder of the round. Only the printed phrase supports any of these; none is stated. |
| Recommended ruling | None |
| Implementation impact | Effect expiry for Executive Leadership is blocked; nothing is built. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### CF-RD-009 - Master of Movement under Athletics consolidation (QUESTION, 2026-11-07)

| Field | Value |
|---|---|
| Decision ID | CF-RD-009 |
| Rules domain | Class features / house rules |
| Feature | Master of Movement (Melee Duelist) |
| Source | Knights of the Old Republic Campaign Guide (OCR); the world setting that consolidates Jump/Acrobatics/Climb/Swim into Athletics |
| Evidence | The printed reroll applies to "a single Jump or Acrobatics check". With consolidation ON, requested Jump/Acrobatics rolls are executed as Athletics. |
| Confirmed behavior | Jump and Acrobatics checks qualify. |
| Unresolved question | Whether a roll made as a generic Athletics check (never requested as Jump or Acrobatics) qualifies. |
| Options | Only checks requested as Jump or Acrobatics (implemented, fail-closed); any Athletics check. |
| Recommended ruling | None |
| Implementation impact | `isMasterOfMovementRerollSkill` (one list). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## EQ-W-001 — Which owned equipment counts toward carried weight (installed, integrated, implanted, contained, stored)

| Field | Content |
|---|---|
| Rules domain | Equipment / encumbrance |
| Feature | Carried-weight scope for equipment that is installed, integrated, implanted, inside a container, or kept somewhere other than the character's carried inventory |
| Source | Not located for these categories in the project's certified authorities. The canonical weight field is `system.weight` in kilograms (equipment normalizer); no canonical "stored / left behind" location state exists on owned items |
| Evidence | `EncumbranceEngine` (now the single carried-weight authority) sums every owned item of a gear type: weapon, lightsaber, armor (worn or not), equipment, gear, weaponUpgrade, poison. The pre-convergence engine summed the same set except it dropped unequipped armor. Container records carry `container.contents` but owned items are summed individually, so nothing is double-counted. |
| Confirmed behavior | Worn and carried-but-unworn armor are both carried and count (engineering correction: the earlier exclusion had no source). Quantity multiplies weight; an explicit quantity of 0 contributes 0; absent quantity is 1; missing, invalid or negative weight is 0. |
| Unresolved question | Whether installed droid components, integrated weapons, implants, container contents (and any container capacity/weight rule), and gear stored outside the character's carried inventory should be included, excluded, or counted differently |
| Options | None supported by a located source |
| Recommended ruling | None |
| Implementation impact | Behavior for these categories is unchanged from before convergence (owned items still count); no new inclusion or exclusion rule was invented. A ruling is needed before any category-specific weight rule, stored-location state or container accounting is added to `EncumbranceEngine`. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 50 (2026-11-09):** appended EQ-W-001 (equipment weight scope). EQ-001, EQ-002 and EQ-003 were re-reviewed against the existing source evidence; no new evidence was found and all three remain `DEFERRED_RULES_REVIEW` and fail closed.

## WPN-W1-001 — Minimum-1 weapon-hit damage versus the Saboteur Destructive multiplier (weapon three-gate audit W1)

| Field | Content |
|---|---|
| Decision ID | WPN-W1-001 |
| Rules domain | Combat / damage; Saboteur class feature |
| Feature | "A successful weapon hit always deals at least 1 point" (Core Rulebook, Combat Statistics > Damage) combined with Saboteur Destructive (damage roll doubled against vehicles / unattended objects) |
| Source | Core Rulebook, Combat Statistics > Damage (minimum-1 on a hit); Saboteur Destructive per `data/class-features.json` `cf.saboteur.destructive` |
| Evidence | The minimum applies to damage a successful hit deals. Destructive multiplies the damage roll before target defenses. Neither source states which is applied first when the roll is below 1. |
| Confirmed behavior | A confirmed ordinary weapon hit never reaches mitigation below 1. Destructive multiplies a positive roll by 2 before mitigation. |
| Unresolved question | When the damage roll is 0 or negative and Destructive applies: is the floor applied to the doubled roll (result 1) or to the roll before doubling (1 doubled = 2)? |
| Options | (a) floor after doubling: effective 1. (b) floor before doubling: effective 2. Both are consistent with the wording; neither is stated. |
| Recommended ruling | None |
| Implementation impact | `buildDamagePacket` currently takes (a) as the more conservative reading so no extra damage is created without a ruling. One line (`unfloored` / `minimumHitDamageApplied`). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## WPN-W1-002 — Minimum-1 weapon-hit damage when the hit was adjudicated by hand (no target defense carried)

| Field | Content |
|---|---|
| Decision ID | WPN-W1-002 |
| Rules domain | Combat / damage workflow policy |
| Feature | Applying the minimum-1 rule to a damage roll whose attack had no resolved hit state |
| Source | Core Rulebook, Combat Statistics > Damage; existing packet policy ("No hit state; damage is GM/adjudication-controlled", `resolveDamageDisposition`) |
| Evidence | When an attack is rolled without a target defense to compare against, `isHit` is null and the damage roll carries no hit evidence. The player and GM then decide the hit by hand. |
| Confirmed behavior | The minimum-1 floor is applied only when a confirmed hit is carried in the workflow context. A detached damage roll is not assumed to be a hit. |
| Unresolved question | Whether pressing Roll Damage on an attack with no resolved hit state should be treated as a GM-declared hit (floor applies) or remain unfloored until a hit is recorded. |
| Options | (a) unfloored until a hit state is carried (current). (b) the damage card offers an explicit "hit confirmed by GM" toggle that sets the evidence. |
| Recommended ruling | None |
| Implementation impact | Without a target, a non-positive roll displays as 0 damage; the GM can type the amount manually. No code beyond the carried-evidence check exists. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 51 (2026-11-09):** appended WPN-W1-001 and WPN-W1-002 from the weapon three-gate W1 minimum-damage correction.

## WPN-W2-001 — Roll dialog "Custom / GM" range band: required adjudication or silent zero? (weapon three-gate W2)

| Field | Content |
|---|---|
| Decision ID | WPN-W2-001 |
| Rules domain | Combat / range workflow policy |
| Feature | The roll dialog's `Custom / GM` range band for a canonical banded ranged form |
| Source | Core Rulebook, Combat Statistics (range penalties 0 / -2 / -5 / -10 by band, Table 8-5, printed p.129); no printed rule covers a GM-chosen band |
| Evidence | `custom` names no band, so the canonical band penalty is not applied (effective 0). The dialog's separate Custom Modifier field is how a GM currently supplies an adjustment. It is itemized in the breakdown but is not tied to range. |
| Confirmed behavior | A bare numeric `rangePenalty` can no longer replace the canonical table. A reasoned adjudication from a GM user can (tested). |
| Unresolved question | Should `Custom / GM` (a) require an explicit numeric range adjudication, (b) become a GM-only audit-stamped override, or (c) stay as is (zero canonical penalty plus Custom Modifier)? |
| Options | (a), (b) or (c). All are consistent with the printed table, and none is printed. |
| Recommended ruling | None |
| Implementation impact | Currently (c), unchanged. Choosing (a) or (b) changes the dialog and `assertAttackFormResolvable` only. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 52 (2026-11-10):** appended WPN-W2-001.

## WPN-B-001 — Massassi lanvarok melee form: does the printed "two-handed" bind a Large wielder? (weapon three-gate Gate B)

| Field | Content |
|---|---|
| Decision ID | WPN-B-001 |
| Rules domain | Weapon wielding / size |
| Feature | Massassi lanvarok, melee profile (`attackProfiles[].wielding: "two-handed"`, weapon size Large) |
| Source | Canonical weapon registry (`weapon-massassi-lanvarok`); the printed page is not re-verified in this audit |
| Evidence | The size authority (`resolveEffectiveWieldingSize` + `resolveWielding`) already requires two hands for a Medium wielder and refuses a one-handed grip (`requires-two-hands`). For a Large wielder the same authority classifies the weapon one-handed and allows either grip. The profile field says "two-handed" without naming a wielder size. |
| Confirmed behavior | A Medium wielder must use two hands (enforced and tested). The profile field adds no further consumer. |
| Unresolved question | Whether "two-handed" is a statement of the weapon's design that also binds a Large wielder, or only a restatement of the size rule for Medium wielders. |
| Options | (a) the field is a restatement of the size rule (current behavior). (b) the field is an independent two-hands requirement for every wielder size. |
| Recommended ruling | None |
| Implementation impact | Under (b), `wieldingConstraintsOf` would need to read the profile field. Nothing is changed now. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### Owner recommendations received 2026-11-10 (provisional, NOT rulings)

The project owner gave these as provisional recommendations, expressly "not final source-certified rulings". They are recorded for the review and **do not change status, behavior or the authorization boundary**. A ruling still needs the owner's explicit decision; the printed rule and the Destructive wording are still to be confirmed against source.

| Decision ID | Owner's provisional recommendation | Current implementation | Gap if adopted |
|---|---|---|---|
| WPN-W1-001 | Apply the minimum-1 floor after the applicable damage multipliers and before defensive mitigation | Already so (the floor is applied after the Destructive multiplier, at the packet seam) | none |
| WPN-W1-002 | Do not infer a confirmed hit from a manually entered damage roll; require explicit hit evidence for the automatic floor | Already so (no carried hit evidence means no floor) | none |
| WPN-W2-001 | Keep `Custom / GM` available but require an explicit, attributable adjudicated penalty rather than assuming zero | Not so: `custom` applies no canonical penalty and the Custom Modifier field carries any adjustment | Dialog and `assertAttackFormResolvable` change; not made until ruled |

- **Revision 53 (2026-11-10):** appended WPN-B-001 and the owner's provisional recommendations for WPN-W1-001, WPN-W1-002 and WPN-W2-001.

## WPN-M12-001 — Cover state and the published area-attack cover damage negation (weapon three-gate M-12)

| Field | Content |
|---|---|
| Decision ID | WPN-M12-001 |
| Rules domain | Combat / area attacks / cover |
| Feature | Ability rules of type `area-attack-cover-damage-negation` (`requiresCover`, `appliesToAreaAttacks`), e.g. an Advantageous-Cover style feat or talent |
| Source | The ability's own structured rule; the printed page of each carrying ability is not re-verified in this audit |
| Evidence | `SkillFeatRuntime.resolveAreaAttackCoverDamageDisposition` negates area damage when the target owns such a rule AND the damage context carries cover (`context.cover`, `defense.cover`, `targetContext.cover`, or a `*-cover` text). A real attack's workflow context carries no cover fact at all: the roll dialog's cover choice only becomes a numeric defense bonus (`targetContext.coverBonus`). Verified by a known-gap test on the real attack path. |
| Confirmed behavior | The negation rule itself works when the damage context says the target has cover (tested at the packet seam). Evasion and Improved Evasion now reach canonical area attacks (fixed in this audit). |
| Unresolved question | Which cover degrees count as "cover" for `requiresCover` (the dialog offers none / partial / cover / improved / total), and whether the dialog's cover choice or a measured fact should be the evidence. |
| Options | None supported by a located source. |
| Recommended ruling | None |
| Implementation impact | The attack workflow would carry a `cover` fact to damage; blocked on the degree question. Not implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 54 (2026-11-10):** appended WPN-M12-001.

## WPN-D-001 — Sith Sword "Dark Side Empowerment": is the bonus the Dark Side Score before or after its own +1? (weapon three-gate Gate B)

| Field | Content |
|---|---|
| Decision ID | WPN-D-001 |
| Rules domain | Weapon special action / Dark Side Score |
| Feature | Sith Sword, `operation.darkSideEmpowerment` (the printed page is not re-verified in this audit) |
| Source | Canonical weapon registry, `weapon-sith-sword` |
| Evidence | The record states: activation action swift; cost 1 Force Point; Dark Side Score increases by 1; effect "bonus to next Sith sword damage roll equal to wielder Dark Side Score"; expires after the next attack or end of encounter; requires proficiency. |
| Confirmed behavior | None is implemented: no production consumer reads this key. The action, cost, +1 and duration are stated. |
| Unresolved question | Whether the damage bonus equals the wielder's Dark Side Score as it stood before the activation's +1 or after it, and whether it is fixed at activation or read at the damage roll. |
| Options | (a) the score after the +1, fixed at activation. (b) the score before the +1. (c) the score read when the damage is rolled. All fit the wording. |
| Recommended ruling | None |
| Implementation impact | A later consumer would reuse the stored one-shot damage-bonus pattern (`rapidAlchemy`), `ActorEngine.spendForcePoints`, `ActionEconomyConsumption.spend`, `DSPEngine` and the canonical proficiency check. Blocked on this ruling. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 55 (2026-11-10):** appended WPN-D-001.

## CAE-001 — "Treat Poison": which evidence establishes "Trained in Treat Injury" and a Medical Kit? (combat action eligibility)

| Field | Content |
|---|---|
| Decision ID | CAE-001 |
| Rules domain | Combat actions / eligibility |
| Feature | Combat action "Treat Poison" (`packs/combat-actions.db` key `treat-poison`; `data/combat-actions.json`) |
| Source | The catalog record; the printed page is not re-verified in this pass |
| Evidence | The runtime pack row carries the restriction only as prose in `notes` ("Trained in Treat Injury only. Requires Medical Kit."): `requirements` is empty. The JSON fallback row lists `requirements: ['Trained in Treat Injury', 'Medical Kit']`. No Medical Kit item authority exists in the repository. |
| Confirmed behavior | The action is currently listed as a general action. Nothing in the pack gates it. The eligibility module will gate "Trained in <Skill>" from the actor's skill record and will report `Medical Kit` (JSON fallback only) as UNRESOLVED (fail closed). |
| Unresolved question | Whether the sheet should gate Treat Poison on skill training and a Medical Kit at all, and which owned item identity counts as a Medical Kit. |
| Options | None supported by a located source. |
| Recommended ruling | None |
| Implementation impact | Structured `requirements` on the pack row (a data edit) and an equipment-identity rule. Not implemented; the pack row is unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## CAE-002 — May the GM execute a combat action the actor has not unlocked? (combat action eligibility)

| Field | Content |
|---|---|
| Decision ID | CAE-002 |
| Rules domain | Combat actions / GM permissions |
| Feature | The execution gate in `SWSEV2CharacterLikeSheet._runCanonicalCombatAction` |
| Source | Project instruction: "Preserve GM permissions and established action-economy rules." |
| Evidence | No existing rule or setting defines a GM override of feat/talent/species/Droid entitlement for combat actions. |
| Confirmed behavior | The gate refuses a locked, unresolved or stale action for every user, the GM included. Action-economy and grapple restrictions are unchanged. |
| Unresolved question | Whether a GM should be able to run a locked action on an actor's behalf, and how that would be recorded. |
| Options | None supported by a located source. |
| Recommended ruling | None |
| Implementation impact | A GM-only bypass in the gate and a visible flag on the row; not implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## CAE-003 — Droid-only evidence for feat/talent action cards, and cyborg-hybrid eligibility (combat action eligibility)

| Field | Content |
|---|---|
| Decision ID | CAE-003 |
| Rules domain | Combat actions / Droid rules |
| Feature | Owned feat/talent action cards whose rule metadata says `requiresDroid` or `requiresDroidOrCyborgHybrid` (e.g. Distracting Droid, Sensor Link, Aiming Accuracy, Slammer; `scripts/engine/feats/droid-combat-feat-normalization-hooks.js`) |
| Source | The feat rule metadata; printed pages not re-verified in this pass |
| Evidence | `requiresDroid` is structured on the rule and is now honoured for a card whose `sourceActionId` equals the rule's `actionKey`. `requiresDroidOrCyborgHybrid` has no cyborg-hybrid authority in the Droid rules profile (`droid-combat-runtime-patches.js` decides it from name/species strings). Several of these feats expose no combat-action card in their metadata at all, so the link between the feat and a library row cannot be established. |
| Confirmed behavior | A card with a structured `requiresDroid` link is locked for a non-Droid owner. |
| Unresolved question | What counts as cyborg-hybrid evidence, and whether the feats that expose no card should expose one. |
| Options | None supported by a located source. |
| Recommended ruling | None |
| Implementation impact | A cyborg-hybrid predicate in the Droid rules profile; card metadata for the feats without one. Not implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 56 (2026-11-10):** appended CAE-001, CAE-002, CAE-003.

## Open-decision summary and merge impact (2026-11-10, appended; does not replace any entry above)

| ID | Exact question | Published source | Existing behavior | State | Owner decision required | Blocks merge? |
|---|---|---|---|---|---|---|
| CAE-001 | Gate Treat Poison on skill training and a Medical Kit? Which owned item is a Medical Kit? | Not established (printed page not re-verified); the runtime pack row has the restriction as prose only | Listed as a general action; JSON fallback requirement `Medical Kit` would fail closed (unresolved) | Incomplete (a data and equipment-identity gap), not a defect | Whether to gate; the Medical Kit identity | No: current behavior is permissive for one action and documented |
| CAE-002 | May a GM run an action the actor has not unlocked, and how is it attributed? | None located | The gate refuses locked/unresolved actions for every user, the GM included | Incomplete; conservative default | Whether and how a GM override exists | No (owner may choose to require it) |
| CAE-003 | What is cyborg-hybrid evidence; should feats that expose no card expose one? | Not established | A card with structured `requiresDroid` is locked for non-Droids; others follow ownership; no cyborg inference | Blocked on evidence for cyborg hybrids; the rest incomplete | Cyborg-hybrid predicate; card metadata | No |
| WPN-W1-001, WPN-W1-002, WPN-W2-001, WPN-B-001, WPN-M12-001, WPN-D-001 | See each entry above | See each entry above | See each entry above (implemented defaults and known gaps are stated there) | `DEFERRED_RULES_REVIEW` | Owner rulings (the 2026-11-10 recommendations are provisional, not rulings) | None blocks #1142. For #1140 the owner decides whether any should be resolved before merge |

No provisional recommendation has been converted into a ruling.

- **Revision 57 (2026-11-10):** appended the open-decision summary.

## MODAL-001 — Aim / Charge declarations in the attack dialog versus the automatic prerequisite spend (pre-attack modal)

| Field | Content |
|---|---|
| Decision ID | MODAL-001 |
| Rules domain | Combat / action economy / attack options |
| Feature | Roll Configurator "Aim" and "Charging" declarations; Careful Shot, Deadeye, Powerful Charge, Charging Fire |
| Source | Existing code: `core-attack-option-action-economy.js` (`autoAimIfMissing`, `autoChargeIfMissing`; Aim = two swift actions through the action economy) and the round-8 dialog gating in `roll-config.js`; printed pages not re-verified |
| Evidence | A declared Aim/Charge is treated as already paid (nothing is spent). Selecting an Aim- or Charge-gated option without the declaration makes the roll spend the prerequisite. The dialog keeps those options disabled until the declaration is ticked, so the dialog path never reaches the spend. |
| Confirmed behavior | The dialog labels the boxes as declarations. Nothing is spent for a declared Aim/Charge; the GM adjudicates the honesty of the declaration. |
| Unresolved question | Should the dialog let the player select Careful Shot / Deadeye / Powerful Charge / Charging Fire without the declaration and have the roll pay the prerequisite (the production design), or keep the declaration gate? |
| Options | (a) keep the declaration gate (current). (b) offer those options as selectable with a visible "spends Aim (2 swift actions) unless already aimed" note, so the existing auto-spend applies. Both are supported by existing code. |
| Recommended ruling | None |
| Implementation impact | (b) changes dialog gating that the round-8 tests pin and affects action spending; not implemented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 58 (2026-11-10):** appended MODAL-001.

### MODAL-001 — resolution addendum (2026-11-10; the original entry above is preserved)
- **Direction received:** the project owner's 2026-11-10 message: allow players to select Aim- and Charge-dependent options and have the existing action-economy authority pay the prerequisite when needed; an already-completed prerequisite is not charged again; the ordinary attack's Standard must not also be charged when a Charge workflow has already paid for it.
- **Implemented as option (b):** see "Aim / Charge and stances" in `docs/audits/combat-tab-ux-convergence.md`. Implementing commit: `f677498a8` (adds `attackStandardCoveredByCharge`; the dialog promotion is in `deriveAttackModalState`).
- **Residual question for the owner (not guessed):** whether a Charge-gated option combined with Double/Triple Attack or Full Attack should pay the Charge in addition to the full-round action. Not implemented; those executors are untouched.
- **Status:** implemented per owner direction; the residual question above stays `DEFERRED_RULES_REVIEW`.

- **Revision 59 (2026-11-10):** appended the MODAL-001 resolution addendum.

### MODAL-001 residual — resolution addendum (2026-11-10; earlier entries preserved)
- **Question (from the MODAL-001 addendum):** should a Charge-gated option combined with Double/Triple Attack or Full Attack pay the Charge in addition to the full-round action?
- **Owner ruling received:** no. An ordinary Charge (Standard action, one attack; Core Rulebook p. 152) is not combined with Double Attack, Triple Attack or Full Attack (full-round; p. 154) unless a specific, verified rule permits it. Charging Fire changes the kind of attack at the end of a charge; it does not authorize a Full Attack. Page references are the owner's, not independently verified in this repository pass.
- **Implemented:** `multiAttackChargeViolation` (see the convergence doc, "Final routing closure"); rejected before any spend. **Resolved rule:** Charge and multi-attack packages are mutually exclusive. **Future exceptions:** none source-certified; any verified exception (a specific feat, talent or weapon rule) is to be added to that function with its source.
- **Status:** resolved and implemented. MODAL-001 is closed; CAE-001, CAE-002 and CAE-003 remain `DEFERRED_RULES_REVIEW`.

- **Revision 60 (2026-11-10):** recorded the MODAL-001 residual ruling and its implementation.

---

## DROID-BUILD-001 — Re-installing the size-default locomotion after replacing it (shared droid construction quote)

| Field | |
|---|---|
| Rules domain | Droid construction (progression Droid Builder / Store custom droid pricing) |
| Feature | Credit charge for the chassis' size-default locomotion system |
| Source | Existing builder behavior in `droid-builder-step.js` (pre-change): the size-default locomotion starts free ("part of the baseline frame in chargen") and keeps its free flag only while it is the originally installed entry. No published page was consulted; this entry is about preserving existing builder behavior, not a sourcebook ruling. |
| Evidence | Before the shared construction-quote authority (`domain/droids/droid-build-quote.js`), free-ness was a flag on the installed entry. If a player replaced the default locomotion and later purchased the same default locomotion again, `purchaseSystem` priced it as an ordinary purchase. |
| Confirmed behavior | The default locomotion is free while it is the original entry; a different locomotion is charged at its quoted price; the heuristic processor and the first two hands are free grants. |
| Unresolved question | The shared authority reconstructs grants from component IDENTITIES only (it must not trust client flags). It therefore treats the size-default locomotion as free whenever it is installed, including after being replaced and re-installed. Is that the intended rule, or should re-installing the default after replacing it be charged (which cannot be derived from a build's identities alone and would need the build history to be part of the verified snapshot)? |
| Options | (a) identity-derived: size-default locomotion always free when installed (implemented as the engineering representation). (b) history-dependent: charge on re-installation (requires a verified build-history record). |
| Recommended ruling | None |
| Implementation impact | Affects the builder's displayed total and the Store custom-droid quote identically, in this one edge case only. A higher-priced Store quote is impossible via option (a); option (b) would raise it. |
| Status | `DEFERRED_RULES_REVIEW` (behavior implemented as option (a) pending owner confirmation) |
| Decision authority | Project owner |
| Resolution | |

- **Revision 61 (2026-11-10):** appended DROID-BUILD-001.

---

## RECON-001 — Multiclass talent entitlement: class-table talent choices vs heroic-level cadence

| Field | |
|---|---|
| Rules domain | Talent entitlement (progression reconciliation) |
| Feature | Number of talent choices a multiclass heroic actor is owed |
| Source | No published page consulted in this engineering audit. Repository evidence only: `packs/classes.db` `level_progression[].features[].type === 'talent_choice'` (per class level) and `TalentCadenceEngine.grantsHeroicTalent` (`scripts/engine/progression/talents/talent-cadence-engine.js:43`, odd character levels). |
| Evidence | The reconciler (`progression-reconciler.js` via `…entitlement-calculator.js:212`) counts talent slots from per-class `talent_choice` rows and creates **no** heroic-cadence slots whenever any class talent slot exists. The level-up manifest (`levelup-entitlement-manifest.js:364,389`) reports both the class-table choices and a heroic-cadence talent for the entering level. Harness case C14 (Soldier 3 / Scout 1, character level 4): reconciler = 3 class-table talent slots, cadence engine = 2. |
| Confirmed behavior | The two code paths produce different counts for the same actor; for single-class actors and for some multiclass splits they coincide. |
| Unresolved question | Which source defines the number of talents owed to a multiclass actor — the per-class table, the character-level cadence, or a combination — and how the two interact. |
| Options | (a) per-class table only. (b) character-level cadence only. (c) both, additive. (Repository evidence exists for each path; none is source-certified here.) |
| Recommended ruling | None |
| Implementation impact | Talent slot generation in the reconciliation evaluator; until ruled, multiclass talent entitlement beyond single-class cases must render as non-alerting `unverifiable`. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## RECON-002 — Ability-score increase count for droids and Nonheroic characters

| Field | |
|---|---|
| Rules domain | Ability-score increases (progression reconciliation) |
| Feature | Increases owed per fourth character level |
| Source | No published page consulted. Repository evidence only. |
| Evidence | Reconciler `_abilityIncreaseCountForActor` (`progression-reconciler.js:1581-1588`) returns 1 for droids and Nonheroic, else 2. The level-up manifest (`levelup-entitlement-manifest.js:387`) returns 2 at every 4th level with no droid/Nonheroic branch. Harness C13: droid L4 → reconciler count 1. |
| Confirmed behavior | The reconciliation path and the level-up manifest disagree for droids. |
| Unresolved question | The intended count for droids, for Nonheroic characters, and for an actor with both heroic and Nonheroic levels. |
| Options | Two code paths exist (1 vs 2); neither is source-certified here. |
| Recommended ruling | None |
| Implementation impact | Ability-increase slot counts in the evaluator; until ruled, droid/Nonheroic/mixed ability-increase entitlement is `unverifiable`. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## RECON-003 — Which level drives entitlements for Nonheroic and mixed actors

| Field | |
|---|---|
| Rules domain | Feat / talent / ability entitlement basis |
| Feature | Total level vs heroic level as the cadence input |
| Source | No published page consulted. Repository evidence only. |
| Evidence | Reconciler: general feats and heroic talents use heroic level; ability increases use total level. Manifest: all three use the entering character level (`levelup-entitlement-manifest.js:386-389`). For a pure Nonheroic actor the calculator falls back to `totalHeroicLevel = totalLevel` (`…entitlement-calculator.js:205`), so harness C15 (Nonheroic 5) yields general-feat slots L1,L3 and heroic-talent slots L1,L3,L5 even though the synthetic Nonheroic model grants no talent choices (`nonheroic-class-model.js`: `bonus_talents: 0`). Harness C9: Nonheroic 3 / Soldier 2 reports `totalHeroicLevel 5`. |
| Confirmed behavior | The cadence basis differs between reconciliation and level-up, and the pure-Nonheroic fallback is an implementation default, not a sourced rule. |
| Unresolved question | Whether Nonheroic levels count toward feat, talent and ability cadences, and for a mixed actor which level applies to each. |
| Options | Total level; heroic level; per-class tables only (code evidence for each; none source-certified). |
| Recommended ruling | None |
| Implementation impact | Level input to all cadence-based slots; pure/mixed Nonheroic actors render `unverifiable` until ruled. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## RECON-004 — Hit-point bounds under campaign HP-generation modes

| Field | |
|---|---|
| Rules domain | Hit points (derived-stat reconciliation) |
| Feature | Whether current maximum HP above the audited upper bound is an error |
| Source | No published page consulted. Repository evidence only. |
| Evidence | The calculator flags HP above `starting + recorded + missing×maxGain` as an issue (`…entitlement-calculator.js:147-148`); the report builder then rewrites any HP at or above the lower bound to OK with the note that "campaign HP mode and rolled/custom HP may legally exceed this value" (`…report-builder.js:245-251`). Harness C6b/C6 show the contradiction (issue → ok). |
| Confirmed behavior | The two layers disagree; which one reflects the intended rule is not established. |
| Unresolved question | Whether HP above the maximum-die total can be legal under the project's HP-generation settings, and what the exact/lower/upper bounds should be per mode. |
| Options | Treat the maximum-die total as a hard upper bound; treat only the lower bound as enforceable; mode-dependent bounds. (Code evidence for the first two; none source-certified.) |
| Recommended ruling | None |
| Implementation impact | HP verdict classification (`invalid` vs `satisfied`/`unverifiable`) in the evaluator. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 62 (2026-11-12):** appended RECON-001 … RECON-004 from the Reconciliation V2 Phase 0 audit (`docs/audits/reconciliation-v2-phase0-findings.md`). No rulings made; no recommended ruling given.

- **Revision 63 (2026-11-12):** RECON-001…004 implementation note (no ruling). The reconciliation evaluator now renders the slots affected by RECON-001 (multiclass talents), RECON-002 (droid ability increases) and RECON-003 (Nonheroic/mixed actors) as `unverifiable`/`rulesDeferred` and never as missing; RECON-004 (HP above the audited maximum) is `unverifiable`, neither OK nor an error. Existing cadence code paths are unchanged and not endorsed as rules. See `docs/audits/reconciliation-v2-implementation-report.md`.

## RECON-005 — Talent cadence under "Talent Every Level" and how heroic-cadence talents combine with class-table talents

| Field | |
|---|---|
| Rules domain | Talent entitlement / house rule `talentEveryLevel` (+ `talentEveryLevelExtraL1`, `talentDoubleLevels`) |
| Feature | Number of talents owed per level with the house rule off and on |
| Source | No published page consulted. Repository evidence only. |
| Evidence | (a) `TalentCadenceEngine.grantsClassTalent` returns a class talent at EVERY class level when `talentEveryLevel` is on, but `packs/classes.db` `talent_choice` rows exist only at odd class levels and are not house-rule aware. (b) `buildLevelUpEntitlementManifest` requires a heroic-cadence talent (`grantsHeroicTalent`: odd levels RAW, every level with the rule) AND the class-table talent choices, so level-ups can owe both at an odd level, while L1 chargen (`calculateL1TalentCount`, `TalentSlotCalculator`) owes one RAW (two with the rule + extra-L1). (c) The reconciler derives class-table talents only and suppresses heroic-cadence slots whenever a class-table talent slot exists. (d) `talentDoubleLevels` is registered and listed as `wired` in the manifest but no engine code reads it. |
| Confirmed behavior | The extra level-1 talent under `talentEveryLevel` + `talentEveryLevelExtraL1` is established by `TalentCadenceEngine.calculateL1TalentCount` and `TalentSlotCalculator` (source `houserule:talentEveryLevelExtraL1`); reconciliation now represents it as its own entitlement. |
| Unresolved question | How many talents are owed at each level, with and without `talentEveryLevel`, when both heroic-cadence and class-table talents exist; what `talentDoubleLevels` is intended to do; whether the class-table talents should follow the house-rule cadence. |
| Options | Class table only; heroic cadence only; both stacking; class table made house-rule aware (code evidence for each; none source-certified). |
| Recommended ruling | None |
| Implementation impact | Reconciliation does NOT derive talent entitlements from the house-rule cadence at levels 2+ (an informational note is shown instead); `talentDoubleLevels` is not audited. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 64 (2026-11-12):** appended RECON-005 from the house-rule coverage audit (`docs/audits/reconciliation-v2-house-rule-coverage.md`). No ruling made.

## HP-001 — CON change in the same transaction as a level-up

| Field | |
|---|---|
| Rules domain | Hit points / Constitution |
| Feature | Order of a CON modifier change relative to the new level's HP gain |
| Source | No published page consulted. Repository evidence only. |
| Evidence | The finalizer records each level gain with the CON modifier in effect when generated; `ActorEngine.recomputeHP` applies later CON changes as a retroactive delta (modifier change x recorded levels) over `system.progression.hpLedger.level`. |
| Confirmed behavior | Owner decision (2026-11-12): historical HP is preserved; CON changes and HP feats apply verified deltas without rerolling or double counting. |
| Unresolved question | When a level-up and a CON increase are committed together, whether the new level's gain uses the old or the new modifier. The ledger keeps the pre-transaction modifier, so a later recompute applies the difference over all recorded levels including the new one. |
| Options | None source-certified. |
| Recommended ruling | None |
| Implementation impact | Only the combined level-up + CON-change transaction; each alone is fully specified. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## RECON-006 — Force Training: power entitlement count, retroactivity and source attribution

| Field | |
|---|---|
| Rules domain | Force abilities / feat-derived entitlements |
| Feature | Force Training (number of Force powers it grants) |
| Source | No published page consulted. Repository evidence only. |
| Evidence | `FeatGrantEntitlementResolver` DOES compute Force Training entitlements: `getForceTrainingSlotsPerInstance` = `max(1, 1 + configured ability modifier)`, `resolveForFeat` returns `forcePowerSlots` grants marked `repeatable` and `dynamic` (they follow the CURRENT modifier). The gaps are attribution and history: owned Force power items do not reliably record which feat instance granted them; repeated instances must not be double-counted; class-granted powers overlap; and it is not established whether a later modifier change is retroactive. |
| Confirmed behavior | The resolver defines the number of selections a Force Training instance opens in the progression flow. |
| Unresolved question | Whether a later change to the governing ability modifier changes an already-taken Force Training instance's entitlement, and how owned powers are attributed to a specific instance when provenance is absent. |
| Options | Entitlement fixed when the feat is taken; entitlement tracks the current modifier (code evidence for the resolver only; none source-certified). |
| Recommended ruling | None |
| Implementation impact | Only an informational diagnostic (possible unspent selections, a lower bound) consumes the existing resolver; no attribution, no confirmed finding. Class-derived Force choices remain covered. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## RECON-007 — Trained-skill entitlement under the skill house rules

| Field | |
|---|---|
| Rules domain | Skills / training entitlement |
| Feature | How many skills a character may have trained and from which sources |
| Source | No published page consulted. Repository evidence only. |
| Evidence | No synchronous canonical trained-skill entitlement calculator was found. Training is written through progression builders and `SkillEngine`, and `SkillRules` exposes several skill house rules (training points, caps, cross-class training, focus variants, consolidation). |
| Confirmed behavior | `SkillRules` setting readers exist; `DerivedCalculator` computes skill totals (prepared, so not independently verifiable). |
| Unresolved question | The authoritative formula that combines class, ability modifier, species, feat and house-rule sources into an entitlement, and whether it is retroactive to later ability changes. |
| Options | None source-certified. |
| Recommended ruling | None |
| Implementation impact | No trained-skill count / eligibility reconciliation (Domain 10). Skill totals are not checked (prepared values, D-1). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## RECON-001 — PROJECT OWNER RULING (appended 2026-11-14; the original question above is preserved unchanged)

| Field | |
|---|---|
| Decision | **Option (a), per-class table only, is canonical and the default.** Ordinary talents are awarded by the progression table of the class being advanced (Core Rulebook p. 15 starting talent as a class feature; pp. 37-39 class tables, e.g. Jedi talents at class levels 1, 3, 5 … 19; pp. 54-55 multiclassing distinguishes character level from class level). A character does not gain a talent because the character level becomes odd. A class-granted talent is chosen from the granting class's talent trees; earlier classes do not widen it. Force-sensitive characters may spend a class-granted talent on an eligible Force talent tree (p. 100). Prestige classes use their own tables and tree permissions. Example given by the owner: Jedi 1 / Soldier 1 has two talents, one per granting class. |
| Previous behavior | Option (c), class-table talents **plus** a heroic talent at every odd character level, is preserved unchanged as the optional house rule **Talent Wiki** (`talentWiki`, default OFF). The owner named the house rule; the SWSE Wiki is not the authority for canonical progression. |
| Scope | Future progression events only. Existing characters' talents and histories are not rewritten, deleted or re-awarded when the setting changes. |
| Implementation | `TalentCadenceEngine` (single policy authority) gates the heroic lane on `talentWiki`; `ActiveStepComputer` opens no Heroic Talent step in canonical mode; `TalentStep` adds Force talent trees to a class slot for a Force-sensitive character in canonical mode and labels the entitlement by granting class and class level; reconciliation no longer defers multiclass talent slots under RECON-001 in canonical mode (still deferred under Talent Wiki). Class data `level_progression[].features[].type === 'talent_choice'` remains the RAW authority. |
| Tests | `tests/talent-progression-policy.test.mjs` (Talent Wiki pinned to the pre-refactor baseline; canonical single-class, multiclass, prestige, pools, labels, toggling, reconciliation); `tests/reconciliation-house-rules.test.mjs` (updated: `talentEveryLevel` scenarios run under Talent Wiki; canonical counterpart added) |
| Implementing commit | recorded in the next appended line |
| Status | `MECHANIC_SPECIFIED`, `IMPLEMENTED`, `OFFLINE_TESTED`; not `FOUNDRY_TESTED` |

## RECON-005 — PROGRESS NOTE (appended 2026-11-14; the original entry above is preserved unchanged)

The RECON-001 ruling narrows this question but does not answer it. `talentEveryLevel` and `talentEveryLevelExtraL1` are implemented only as modifiers of the heroic-lane cadence, and that lane now exists only under Talent Wiki. **Open question:** with Talent Wiki OFF (canonical), should `talentEveryLevel` / `talentEveryLevelExtraL1` / `talentDoubleLevels` grant anything, and if so how do they compose with class-table talents? **Interim behavior (fail closed, no ruling made):** with Talent Wiki off they grant nothing; the setting hints say so, and reconciliation shows the informational note `house-rule-talent-cadence-requires-talent-wiki`. With Talent Wiki on, their previous behavior is unchanged. Status remains `DEFERRED_RULES_REVIEW`. Recommended ruling: none.

## TALENT-RD-001 — Which trees are "Force talent trees" for the canonical class-slot substitution

| Field | |
|---|---|
| Rules domain | Talent selection / Force talents |
| Feature | Force talent trees a Force-sensitive character may choose with a class-granted talent |
| Source | Core Rulebook p. 100 (owner citation, 2026-11-14). Printed tree list not re-verified in this pass. |
| Evidence | The owner ruling establishes that Force-sensitive characters may select eligible Force talents in place of ordinary class-granted talents. The repository's existing list (`FORCE_TALENT_TREES` in `talent-step.js`: Alter, Control, Dark Side, Sense, Light Side, Guardian Spirit) was already used for the Talent Wiki heroic lane and for Force-using classes' class slots. |
| Confirmed behavior | Substitution exists, subject to each talent's prerequisites (unchanged prerequisite authority). |
| Unresolved question | Whether every tree in the existing list (notably Light Side and Guardian Spirit, which are not Core Rulebook trees) qualifies for the canonical substitution, and whether Dark Side access is limited by `enableDarkSideTreeAccess` or other rules here. |
| Options | (a) the existing project list as is; (b) the Core p. 100 trees only, other books' Force trees per their own text. No preference given. |
| Recommended ruling | None |
| Implementation impact | Canonical mode reuses the existing list unchanged (no new tree list was invented). A ruling changes one constant. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

- **Revision 65 (2026-11-14):** appended the RECON-001 project owner ruling (canonical class-based talents; Talent Wiki house rule), a RECON-005 progress note, and TALENT-RD-001.

**RECON-001 — implementing commit:** `e38026aac93d2926fa7bc6c4e0e2eeca5ed02f7d` (ruling above; recorded after the commit existed, per the append-only rule).

---

# Galactic Profiles v3 — rulings (project owner review of PR #1152, 2026-11-17)

Source document: `docs/audits/SWSE_Galactic_Profiles_v3_Unification_Audit.md`. Each entry preserves the original question; the owner's disposition is recorded in the Resolution field. Printed-book citations are as recorded by the repository (the printed books were not available in the build environment).

## GP-RD-001 — Wolf — "Pack Tactics (advantage on melee attack rolls if ally is within 5 squares)"

| Field | |
|---|---|
| Decision ID | GP-RD-001 |
| Rules domain | Beast |
| Feature | Wolf — "Pack Tactics (advantage on melee attack rolls if ally is within 5 squares)" (profiles: `beast-wolf`) |
| Source | see Evidence |
| Evidence | none located; the string exists only in `data/nonheroic-templates.json` (v2 template). No pack, species trait or other V2 data contains it. |
| Confirmed behavior | Wolf has no species document; "advantage" is not SWSE terminology. |
| Unresolved question | Whether any SWSE-printed trait is intended. |
| Options (source-supported) | none source-supported |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Wolf profile blocked (`rulingBlocks`); trait never applied. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: keep blocked.** Authored advantage mechanic is not established as an SWSE rule. |

---

## GP-RD-002 — Commanding Presence (Mercenary vs Leadership)

| Field | |
|---|---|
| Decision ID | GP-RD-002 |
| Rules domain | Talent identity |
| Feature | Commanding Presence (Mercenary vs Leadership) (profiles: `soldier_rifleman`) |
| Source | see Evidence |
| Evidence | Force Unleashed Campaign Guide p.28 (tree Mercenary, no prerequisites, doc `438e13c99c7b53a6`); Galaxy at War p.19 (tree Leadership, prerequisites Born Leader + Tactical Savvy, doc `d442508aa9d9bdf6`). Page numbers are as recorded by the repository. |
| Confirmed behavior | Soldier's V2 trees include Mercenary, not Leadership; the profile's own tree label is Mercenary. |
| Unresolved question | Which publication's talent is intended. |
| Options (source-supported) | A) Mercenary-tree talent; B) Leadership-tree talent |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Authoring correction pins `sourceIds` to `438e13c99c7b53a6`; V2 access/prerequisite still decide legality. |
| Status | `RESOLVED_BY_OWNER` (IMPLEMENTED; OFFLINE_TESTED) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: approved A (Mercenary-tree identity)**, subject to V2 entitlement validation. |

---

## GP-RD-003 — Jedi Force powers without Force Training

| Field | |
|---|---|
| Decision ID | GP-RD-003 |
| Rules domain | Force |
| Feature | Jedi Force powers without Force Training (profiles: `jedi_guardian`, `jedi_consular`, `jedi_defender`) |
| Source | see Evidence |
| Evidence | Force Training (Saga Edition Core Rulebook p.85 as recorded): prerequisites Force Sensitivity + trained Use the Force; adds 1 + WIS modifier powers. Guardian authors 2 powers (Force Training would give 3 at WIS 14). |
| Confirmed behavior | Profiles list Force powers but select no Force Training feat. |
| Unresolved question | Whether to add/swap a feat or leave powers to the player. |
| Options (source-supported) | (a) swap a selected feat; (b) leave powers unselected; (c) other legal source (none located) |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Compiler preserves feats and powers as authored intent, withholds powers from the draft until V2 reports the entitlement, and opens the feat step. |
| Status | `DEFERRED_RULES_REVIEW` (intent preserved; powers withheld) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: keep blocked pending legal choices.** Do not replace feats or silently discard powers. |

---

## GP-RD-004 — Wealth talent vs authored net wallet

| Field | |
|---|---|
| Decision ID | GP-RD-004 |
| Rules domain | Credits |
| Feature | Wealth talent vs authored net wallet (profiles: `noble_aristocrat`) |
| Source | see Evidence |
| Evidence | Authored wallet 465; legacy note "6,500 starting credits with Wealth talent"; V2 adds lineageLevel × 5000 for Wealth. |
| Confirmed behavior | Whether 465 is inclusive or exclusive of the Wealth grant. |
| Unresolved question | Inclusive vs exclusive. |
| Options (source-supported) | inclusive / exclusive |
| Recommended ruling | none (owner ruled) |
| Implementation impact | `wallet.mode = exactFinalBalance`; the economy builder writes the authored balance exactly and never adds Wealth. |
| Status | `RESOLVED_BY_OWNER` (IMPLEMENTED; OFFLINE_TESTED) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: approved — 465 is the exact post-grant final balance;** no second Wealth grant. |

---

## GP-RD-005 — "Athletics"

| Field | |
|---|---|
| Decision ID | GP-RD-005 |
| Rules domain | Skills |
| Feature | "Athletics" (profiles: `laborer-worker`) |
| Source | see Evidence |
| Evidence | V2 skills have no Athletics (Climb, Jump, Swim, Endurance, … are separate skills). |
| Confirmed behavior | Which skill(s) were intended. |
| Unresolved question | Which V2 skill(s). |
| Options (source-supported) | none source-supported |
| Recommended ruling | none (owner ruled) |
| Implementation impact | `choices.unresolved` blocks the profile. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: keep blocked;** replacement needs selection. |

---

## GP-RD-006 — Surveillance (Spy) and Sizing Up (Espionage)

| Field | |
|---|---|
| Decision ID | GP-RD-006 |
| Rules domain | Talent identity |
| Feature | Surveillance (Spy) and Sizing Up (Espionage) (profiles: `scout_sniper`, `scout_engineer`) |
| Source | see Evidence |
| Evidence | Surveillance: Force Unleashed Campaign Guide p.28, tree Spy, doc `f23b63464e0aeff7`; Sizing Up: Galaxy of Intrigue p.23, tree Espionage, doc `95579a44ff466f19` (as recorded). Authored tree labels differ. |
| Confirmed behavior | Unique talent documents; authored tree assertions contradict them. |
| Unresolved question | Intended identity. |
| Options (source-supported) | resolve by talent document / different talent intended |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Authored `sourceTree` retained as evidence only; identity and prerequisites come from the talent authority. |
| Status | `RESOLVED_BY_OWNER` (IMPLEMENTED; OFFLINE_TESTED) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: approved published talent identities** (Surveillance → Spy; Sizing Up → Espionage). |

---

## GP-RD-007 — Mechanized Rider / Mobile Scout tree for Scouts

| Field | |
|---|---|
| Decision ID | GP-RD-007 |
| Rules domain | Talent access |
| Feature | Mechanized Rider / Mobile Scout tree for Scouts (profiles: `scout_pistoleer`) |
| Source | see Evidence |
| Evidence | The Unknown Regions p.22 (as recorded; tree document tagged `scout`): Mobile Scout is a Scout talent tree; Mechanized Rider requires trained Pilot and Ride (profile has both). V2 Scout `talent_trees` omitted the tree. |
| Confirmed behavior | Printed text not available in the build environment; the owner states the tree applies to Scouts. |
| Unresolved question | Whether Scout may use Mobile Scout (owner: yes). |
| Options (source-supported) | — |
| Recommended ruling | none (owner ruled) |
| Implementation impact | V2 data corrected: Mobile Scout added to Scout in `packs/classes.db` and `data/fixes/class-talent-tree-bindings.json`; profile selection unchanged. |
| Status | `RESOLVED_BY_OWNER` (IMPLEMENTED; OFFLINE_TESTED; printed source owner-attested) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: revised — the profile choice is legal; correct the V2 tree registration.** Printed-source verification remains owner-attested. |

---

## GP-RD-008 — Zabrak ability modifiers

| Field | |
|---|---|
| Decision ID | GP-RD-008 |
| Rules domain | Species |
| Feature | Zabrak ability modifiers (profiles: `jedi_defender`) |
| Source | see Evidence |
| Evidence | V2 Zabrak (Core) `abilityMods` are all 0; a legacy note says "Zabrak CON bonus". |
| Confirmed behavior | Legacy note vs canonical species data. |
| Unresolved question | Which is right. |
| Options (source-supported) | V2 data / legacy note |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Legacy note kept only in evidence; basis for `jedi_defender` is moot. |
| Status | `RESOLVED_BY_OWNER` (no data change needed; V2 already has no Zabrak modifiers) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: approved — Core Rulebook Zabrak have no ability-score adjustments;** the legacy CON-bonus note is incorrect. |

---

## GP-RD-009 — Authored score basis (base vs post-species)

| Field | |
|---|---|
| Decision ID | GP-RD-009 |
| Rules domain | Attributes |
| Feature | Authored score basis (base vs post-species) (profiles: 17 organic profiles (see the generated certification matrix) plus `beast-wolf`/`beast-bear`; `jedi_defender` became moot with GP-RD-008) |
| Source | see Evidence |
| Evidence | Point-buy fit is non-discriminating; two Duros profiles disagree; 12 profiles are moot (species has no ability modifiers), 1 has an explicit authored note (`soldier_brawler`). |
| Confirmed behavior | Authoring fact per profile. |
| Unresolved question | base or final per profile. |
| Options (source-supported) | base / final |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Compiler `ATTRIBUTE_BASIS_UNRESOLVED`; no number is ever rewritten. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: unresolved profiles stay blocked; no blanket conversion.** |

---

## GP-RD-010 — Beast creation authority (Wolf/Bear)

| Field | |
|---|---|
| Decision ID | GP-RD-010 |
| Rules domain | Beast |
| Feature | Beast creation authority (Wolf/Bear) (profiles: `beast-wolf`, `beast-bear`) |
| Source | see Evidence |
| Evidence | No species documents, no beast draft/finalization destination (`flags.swse.beastData` is written by nothing in progression); `BeastSubtypeAdapter` rules exist in code. |
| Confirmed behavior | Which source defines Wolf/Bear stat blocks. |
| Unresolved question | Source identity. |
| Options (source-supported) | none source-supported |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Beast profiles blocked; shared infrastructure and readiness hardened. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: keep blocked** until source identities and a V2 draft/finalization path exist. |

---

## GP-RD-011 — Beast readiness must block

| Field | |
|---|---|
| Decision ID | GP-RD-011 |
| Rules domain | Beast |
| Feature | Beast readiness must block (profiles: all beast sessions) |
| Source | see Evidence |
| Evidence | `BeastSubtypeAdapter.validateReadiness` only warned, read the actor's stale Int, and defaulted 0 to 1. |
| Confirmed behavior | The adapter's own contract states Intelligence 1–2 at creation; its validation only warned and nothing corrected a bad value at finalization. |
| Unresolved question | Whether invalid beast builds must block finalization. |
| Options (source-supported) | — |
| Recommended ruling | none (owner ruled) |
| Implementation impact | Readiness throws on missing context, missing/invalid draft Int (creation: 1–2); draft is authoritative. |
| Status | `RESOLVED_BY_OWNER` (IMPLEMENTED; OFFLINE_TESTED) |
| Decision authority | Project owner |
| Resolution | **Owner 2026-11-17: approved — strict blocking using the draft, not stale actor attributes.** |

---

- **Revision 66 (2026-11-17):** appended GP-RD-001 … GP-RD-011 from the project owner's review of the Galactic Profiles v3 unification audit. Implementing commits are recorded in the next appended line.

---

## GP-RD-012 — "Simple Weapon Proficiency" (legacy alias)

| Field | |
|---|---|
| Decision ID | GP-RD-012 |
| Rules domain | Feat identity |
| Feature | "Simple Weapon Proficiency" (legacy alias) (profiles: `soldier-guard`, `scout-pathfinder`, `laborer-worker`) |
| Source | repository data (Galactic Profiles v3 evidence) |
| Evidence | Authored feat `Simple Weapon Proficiency` (ids `weapon-proficiency-simple` / `simple-weapon-proficiency`) matches no V2 feat document by id, exact name, or punctuation-normalized name. V2 has the parameterized `Weapon Proficiency` feat and Jedi/Scout/Scoundrel/Noble/Soldier class grants named `Weapon Proficiency (Simple Weapons)`. |
| Confirmed behavior | The authored name is not a V2 identity. |
| Unresolved question | Whether `Simple Weapon Proficiency` is intended to be `Weapon Proficiency (Simple Weapons)`. |
| Options (source-supported) | map to `Weapon Proficiency (Simple Weapons)` / different feat intended |
| Recommended ruling | none |
| Implementation impact | Three nonheroic profiles blocked (`FEAT_UNRESOLVED`); no alias is guessed. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## GP-RD-013 — Items with no canonical V2 identity

| Field | |
|---|---|
| Decision ID | GP-RD-013 |
| Rules domain | Equipment identity |
| Feature | Items with no canonical V2 identity (profiles: `scoundrel_brigand`, `soldier_rifleman` ("Clips" x2 / x10); `scout_pistoleer` ("FC-20 Speeder Bike (Used)")) |
| Source | repository data (Galactic Profiles v3 evidence) |
| Evidence | "Clips" authored with id null and no pack/type; no V2 item named Clips exists. The speeder bike is a vehicle actor document (`foundryvtt-swse.vehicles`, absent as a pack; vehicles live in vehicle packs), not an item V2 can place in `add.items`. |
| Confirmed behavior | Neither maps to a V2 item. |
| Unresolved question | Which item Clips means; whether a starting vehicle is an owned-vehicle actor and how V2 should materialize it. |
| Options (source-supported) | — |
| Recommended ruling | none |
| Implementation impact | Those profiles blocked (`ITEM_WITHOUT_ID`, `ITEM_UNRESOLVED`); never substituted or dropped. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## GP-RD-014 — Backgrounds not present in V2

| Field | |
|---|---|
| Decision ID | GP-RD-014 |
| Rules domain | Background identity |
| Feature | Backgrounds not present in V2 (profiles: `soldier-guard` (Military Academy), `scout-pathfinder` (Frontier Settler), `laborer-worker` (Common Worker), `beast-wolf`/`beast-bear` (Feral Creature)) |
| Source | repository data (Galactic Profiles v3 evidence) |
| Evidence | No background document exists with those names or ids in `packs/backgrounds.db`. |
| Confirmed behavior | Not V2 backgrounds. |
| Unresolved question | Whether to author new backgrounds, map to existing ones, or drop the background for these profiles. |
| Options (source-supported) | — |
| Recommended ruling | none |
| Implementation impact | Those profiles blocked (`BACKGROUND_UNRESOLVED`); not defaulted. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## GP-RD-015 — Weapon group choice labels

| Field | |
|---|---|
| Decision ID | GP-RD-015 — Weapon group choice labels |
| Rules domain | Feat/talent choice |
| Feature | Weapon Focus (Light Melee) on noble_duelist; Weapon Proficiency (Advanced Melee) on soldier_brawler |
| Source | Galactic Profiles v3 authored data |
| Evidence | The authored labels are not option values V2's FeatChoiceResolver accepts for those feats. |
| Confirmed behavior | The profiles name those feats. |
| Unresolved question | Which V2 option corresponds to the authored label (or whether the selection is to be changed). |
| Options (source-supported) | — |
| Recommended ruling | none |
| Implementation impact | Those two selections fail closed (feat choice unresolved); nothing was mapped by guess. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## GP-RD-016 — Weapon Finesse prerequisite on scoundrel_knuckledragger

| Field | |
|---|---|
| Decision ID | GP-RD-016 — Weapon Finesse prerequisite on scoundrel_knuckledragger |
| Rules domain | Feat prerequisites |
| Feature | Weapon Finesse |
| Source | V2 feat data (prerequisite check by AbilityEngine) |
| Evidence | V2 evaluates the printed prerequisite (BAB +1) against the compiled level-1 draft. |
| Confirmed behavior | V2's authority decides the result. |
| Unresolved question | Whether the profile's authored selection is legal at level 1 under V2's prerequisite; profile data is not altered to pass. |
| Options (source-supported) | — |
| Recommended ruling | none |
| Implementation impact | Profile blocked with FEAT_PREREQUISITES_UNMET if V2 rejects it. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

## GP-RD-017 — Name-keyed talent prerequisite authority collision

| Field | |
|---|---|
| Decision ID | GP-RD-017 — Name-keyed talent prerequisite authority collision |
| Rules domain | Talent prerequisites |
| Feature | Commanding Presence (two talents, same name) |
| Source | V2 `TALENT_PREREQUISITE_AUTHORITY` (name-keyed) |
| Evidence | V2 collapses same-name talents to one prerequisite entry; GP-RD-002 pins the Mercenary-tree document by id. |
| Confirmed behavior | Profile pins the Mercenary-tree id (GP-RD-002). |
| Unresolved question | Whether V2's name-keyed authority should be re-keyed by document id (engineering change to a canonical authority; not applied). |
| Options (source-supported) | — |
| Recommended ruling | none |
| Implementation impact | Prerequisite result for soldier_rifleman follows V2's name-keyed entry; flagged for review. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank until approved) |

---

**GP-RD-005 evidence note:** V2 carries an Athletics consolidation house-rule relevant to the pending Athletics ruling; evidence only, no ruling implied.

---

- **Revision 68 (2026-11-17):** appended GP-RD-015 … GP-RD-017 and a GP-RD-005 evidence note from the hardening pass.

- **Revision 67 (2026-11-17):** appended GP-RD-012 … GP-RD-014, found while implementing Galactic Profiles v3 (identity gaps in authored data; nothing was guessed).
## Mentor Survey V2 register (`MSV-RD-###`) — appended 2026-11-15

Independent register for the survey cutover (see `docs/design/mentor-survey-v2/`). Append-only; resolutions are recorded in each entry's *Resolution* field with date and implementing commit. Decision authority: project owner. Recommended ruling: none.

## MSV-RD-001 — Level 1 Q2 career ranking (which careers fill A/B/C/D/E and page order)

| Field | |
|---|---|
| Rules domain | Mentor survey / L1 Q2 ranking |
| Feature | Level 1 Q2 career ranking (which careers fill A/B/C/D/E and page order) |
| Source | L1 rolling design v0.19 §12 (branch `docs/l1-adaptive-mentor-survey-q1-q5-20261113`) |
| Evidence | Approved: A/B come preferentially from the class's four listed anchor careers; C/D/E are the three highest-ranked remaining parents irrespective of class route; F pages the next five never-shown parents. The design states that ranking coefficients, tie-breaks and Q1/species/attribute weighting are not approved. |
| Confirmed behavior | Layout, anchors, no-repeat paging, zero intent from browsing. |
| Unresolved question | How candidates are ranked: the relative weight of class, Q1 answer, species, attributes, and which two anchors become A/B. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Implemented ordering uses **no relevance claim**: A/B are the first two anchors in the printed §12.1 table order; C/D/E and all later pages follow ascending canonical parent ID. Replacing the ordering function is a one-function change; page/anchor/no-repeat logic is unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-002 — Level 1 Q4 child-specialization ranking driven by the Q3 answer's semantic tags

| Field | |
|---|---|
| Rules domain | Mentor survey / L1 Q4 personalization |
| Feature | Level 1 Q4 child-specialization ranking driven by the Q3 answer's semantic tags |
| Source | L1 rolling design v0.19, v0.18 checkpoint (P0) |
| Evidence | Owner-approved: when a parent has more than five applicable children, the Q3 answer and its certified tags are the strongest ranking signal, matched to child primary then supporting tags. Blocking prerequisite P0: all 150 Q3 responses must first be mapped to members of the frozen 190-tag ontology; "Do not enable tag-based Q4 child personalization until this gate passes." |
| Confirmed behavior | Q4 scenario selection by exact Q2 parent; Q3 never changes it; five-per-page composition; no repeats; no intent from paging. |
| Unresolved question | How to rank >5 children before the P0 mapping exists. Answer-to-tag mapping is excluded from the current work by owner directive. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Tag-driven Q4 child ranking is **blocked**. Children and method backfill are ordered by canonical ID (no relevance claim). Nine parents have more than five children and are paged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-003 — Multiclass Q5 (Next Milestone) content and mapping of the five milestone purposes

| Field | |
|---|---|
| Rules domain | Mentor survey / Multiclass Q5 |
| Feature | Multiclass Q5 (Next Milestone) content and mapping of the five milestone purposes |
| Source | Multiclass rolling design v0.11, Q5 sections (branch `design/multiclass-mentor-survey-q1-q6-v011`) |
| Evidence | Q5 is recorded as "PROPOSAL, NOT YET OWNER-APPROVED". 500 first-person templates (100 Q1 routes × 5 purposes) were authored as editorial drafts. The `career_continuity` and `prepare_future_route` purposes depend on declared-goal and verified-route facts. |
| Confirmed behavior | Question purpose (a realistic next step, not a career election); undecided carries no weight; unselected alternatives are not goals. |
| Unresolved question | Whether the Q5 design and its 500 templates are approved for players. |
| Options | Approve as written; approve with edits; replace. |
| Recommended ruling | None |
| Implementation impact | Q5 content is imported as `draft_text` and is playable only under the editorial-preview setting. The multiclass survey is withheld for players until the owner releases it. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-004 — Which origin class keys the Q1/Q2 banks when a character already holds two or more other foundation classes

| Field | |
|---|---|
| Rules domain | Mentor survey / Multiclass Q1 origin keying |
| Feature | Which origin class keys the Q1/Q2 banks when a character already holds two or more other foundation classes |
| Source | Multiclass rolling design v0.11 (Q1 origin-variant banks) |
| Evidence | Q1 answers are authored per directed (origin, destination) pair: 20 transitions. The document states that multiclass with 3+ existing foundation classes must still work but does not say which origin class selects the bank. |
| Confirmed behavior | 20 directed pairs, destination Mentor narrates. |
| Unresolved question | Which origin (most recent, highest level, all, a blended set, or none) is used for characters with 2+ other foundation classes. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | The multiclass survey is withheld (skipped, fail-closed) for characters with 2+ other foundation classes. No origin is chosen by the implementation. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-005 — Prestige Q1 initial answer count, rotation, history-aware ordering and weights

| Field | |
|---|---|
| Rules domain | Mentor survey / Prestige Q1 slate policy |
| Feature | Prestige Q1 initial answer count, rotation, history-aware ordering and weights |
| Source | Prestige rolling design v0.26 §39.2, §39.4-D, §39.5 |
| Evidence | Q1 is a class-discovery conversation drawn from per-class banks (1,293 route IDs). The design states: "No answer count, rotation, weighting, archetype target, or tag transformation is approved" and lists the slate/browse policy as requiring owner approval; also that the complete bank is not a mandate to render hundreds of controls. |
| Confirmed behavior | Class-discovery purpose; neutral and capstone options exist for every class; selection never grants a mechanic or goal. |
| Unresolved question | The initial number of answers shown, whether/how they rotate, and any ordering by history. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Implemented as a neutral, complete, deterministic browse (five per page in canonical ID order, no repeats, every route reachable) with no ordering claim. Prestige remains withheld for players pending sign-off (§39.5). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-006 — Class talent-tree access for Charlatan, Jedi Master, Sith Lord and Independent Droid

| Field | |
|---|---|
| Rules domain | Prestige class / talent tree access |
| Feature | Which talent trees each class may select class talents from |
| Source | Scum and Villainy (Charlatan, printed pp. 30-31); Core Rulebook pp. 219-220 (Jedi Master) and 223-224 (Sith Lord); The Force Unleashed Campaign Guide pp. 46-47 (Independent Droid) |
| Evidence | The prestige design record states that printed Charlatan access includes the Fortune tree while the repository lists Disgrace and Trickery only; that Jedi Master and Sith Lord may select from an eligible general Force talent tree under their class text while the repository lists Duelist and Sith only; and the repository's class pack lists three Independent Droid trees (Autonomy, Specialized Droid, Elite Droid) while the class-tree bindings file lists two. The sourcebook OCR for these pages is unreadable in this environment and the PDFs are not in the repository, so these statements could not be re-verified against print. |
| Confirmed behavior | The repository's class pack, bindings file and generated registry are internally recorded as listed above. `packs/classes.db` is a frozen protected baseline. |
| Unresolved question | What the printed tree list is for each class, and which repository authority (class pack, bindings file, registry) is to be corrected. |
| Options | Source-supported options depend on the printed pages; none can be stated here. |
| Recommended ruling | None |
| Implementation impact | Survey answer records that depend on a Fortune-tree, general-Force-tree or Elite Droid talent are `unverified_mechanic` and are never offered as mechanics-driven options. No pack edit was made. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-007 — Multiclass Q2 (Build Integration) inputs

| Field | |
|---|---|
| Rules domain | Mentor survey / Multiclass Q2 |
| Feature | Multiclass Q2 (Build Integration) inputs |
| Source | Multiclass rolling design v0.11 (Q2 contract, 625-answer library) |
| Evidence | Q2 is specified as: four answers each joining a current-build strength (read from the existing Suggestion Engine's top four scores) with a certified `q1_focus` noun phrase for the player's Q1 answer, plus an E (alternate direction) and an F (not sure) answer. The committed design contains the 625 sentence templates with a `{{q1_focus}}` slot, but no `q1_focus` phrase for any of the 100 Q1 answers, only illustrative E/F text, and it states that a ready-made top-four accessor was not verified. |
| Confirmed behavior | Q2 purpose and structure; answers must be grounded in verified current-build evidence; the neutral answer adds no evidence. |
| Unresolved question | The certified `q1_focus` phrases, the Q2 E and F answer text, and which existing Suggestion Engine surface supplies the top four scored strengths. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Q2 is skipped (source-blocked) in the V2 multiclass survey. Nothing is invented. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-008 — Q4/Q5 routing when the player chooses "I'm not sure yet" in Q1

| Field | |
|---|---|
| Rules domain | Mentor survey / Multiclass Q4 and Q5 for an undecided Q1 |
| Feature | Q4/Q5 routing when the player chooses "I'm not sure yet" in Q1 |
| Source | Multiclass rolling design v0.11 (Q4 route table note; Q5 library) |
| Evidence | The design says an undecided Q1 should receive a "low-assumption scenario in the same destination class" for Q4 and "five extra destination-class fallback banks" for Q5, but no scenario is marked low-assumption and the Q5 fallback banks are not in the committed document (only in an uncommitted JSON). |
| Confirmed behavior | Q4 and Q5 for the 100 substantive Q1 routes are fully routed. |
| Unresolved question | Which authored Q4 scenario counts as low-assumption for each destination, and the content of the Q5 fallback banks. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Q4 and Q5 are skipped for an undecided Q1; Q3 depth still works. No route is guessed. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## MSV-RD-009 — Q5 `career_continuity` milestone and its `{declared_goal}` slot

| Field | |
|---|---|
| Rules domain | Mentor survey / Multiclass Q5 career continuity |
| Feature | Q5 `career_continuity` milestone and its `{declared_goal}` slot |
| Source | Multiclass rolling design v0.11 (Q5 library) |
| Evidence | 100 of the 500 Q5 templates contain a `{declared_goal}` slot that requires a grammatically suitable phrase for the player's declared goal, and the design says that when no goal exists a truthful exploration alternative should replace it. Neither a certified goal-phrase source nor the alternative text is authored. |
| Confirmed behavior | The other four milestone kinds and the neutral answer need no goal. |
| Unresolved question | How a declared goal becomes a grammatical phrase, and what text replaces the slot when there is no declared goal. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | The career-continuity option is withheld; players see four milestone options plus the neutral one. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-006 — PROGRESS NOTE (appended 2026-11-16; the original entry above is preserved unchanged)

An independent primary-source audit was ingested: branch `audit/prestige-cross-class-tree-access-20261115` @ `76962662be0962a7b5424e57f7a6207e31b9287b`, file `docs/audits/prestige-cross-class-talent-tree-access-source-audit-2026-11-15.md`. It reports, against the printed books, that: Charlatan may select Trickery, Disgrace or Fortune (Scum and Villainy p.31) and the repository omits Fortune; Jedi Master (Core p.220), Sith Lord (Core pp.224-225) and Force Disciple (Core p.215) may take their named tree OR any eligible Force talent tree, and the repository lists only the named tree (Lightsaber Forms is not granted to Jedi Master by that sentence); Independent Droid's Elite Droid tree is printed expansion content (Scavenger's Guide to Droids pp.28-29), not spurious, and its `talentTreeIds` and `talentTreeSourceIds` arrays are positionally misaligned; Assassin and Infiltrator each hold one raw display-name string in `talent_trees`. This note changes no entry status: the correction belongs to the protected class-pack baseline owner and the project owner's ruling, and no pack was edited by the survey work. Survey content that depends on these trees remains `unverified_mechanic` until the class authority is corrected. The audit also lists open items it does not assert (additional Jedi Knight/Sith Apprentice expansion trees, Martial Arts Master and Elite Trooper supplemental trees, the Teras Kasi encoding identity), and it preserves the Sith Dark Side Score house rule as a separate owner decision.


## MSV-RD-010 — Prestige Q5 "another career" conversation and goal declaration

| Field | |
|---|---|
| Rules domain | Mentor survey / Prestige Q5 and declared future goals |
| Feature | The Discover -> Explore -> Affirm conversation that follows the "another career" purpose, and what it may declare |
| Source | Prestige Q5 rolling editorial (conditional future career exploration authored as a proposal for Ace Pilot only); shared design v0.9 section 13 |
| Evidence | The design says browsing another career is not a declaration and that a typed goal is declared only on an explicit affirmative choice (with separate confirmation to replace an earlier goal). The conditional branch dialogue is authored for one class (Ace Pilot) as a proposal, and no career picker content or typed target resolver is specified for the other 31 classes. |
| Confirmed behavior | Browsing, exploring and declining declare nothing; a declared goal is never inferred; replacement needs separate confirmation. |
| Unresolved question | How the conversation is presented for every class, which typed targets may be affirmed, and the approved wording. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Choosing the "another career" purpose records that purpose only. No prestige answer declares a goal. The goal-declaration lane exists in the ledger and is ready for the approved conversation. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-011 — Multiclass Q6 calibration answer B is not first person

| Field | |
|---|---|
| Rules domain | Mentor survey / shared Q6 reflection, calibration answers A-E |
| Feature | Q6 answer B, the second calibration statement of the five-answer set |
| Source | Shared design v0.9, Q6 section 9.3 (answer table); imported verbatim as `mc.q6.choice.b` |
| Evidence | The authored sentence "Much of what you see is true, though some of it is not quite right." addresses the Mentor in second person; every other player answer is first person. |
| Confirmed behavior | The A-E stages and their targeted B/C corrections are owner-confirmed; the answer text is design draft. |
| Unresolved question | The owner-approved first-person wording of answer B. |
| Options | None derivable from the sources (rewriting it would be an editorial decision). |
| Recommended ruling | None |
| Implementation impact | The record is flagged `editorialIssue: not_first_person` and withheld: the calibration question cannot be offered until the wording is supplied. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-012 — Prestige Q1 openings and questions: which authored candidate is the player-facing text

| Field | |
|---|---|
| Rules domain | Mentor survey / Prestige Q1 (class discovery) |
| Feature | The fixed Mentor opening and the Q1 question for each of the 32 prestige classes |
| Source | Prestige rolling design v0.26, the per-class Q1 sections (for example section 13.2 Bounty Hunter, 15.2 Elite Trooper, 18.2 Gunslinger); commit `228a7dc01` |
| Evidence | Each class section authors one "preferred" or "proposed" opening, often alternatives labeled A/B or "shorter", and a question; the design marks all of it DRAFT and states that no Mentor-specific Q1 wording is approved. |
| Confirmed behavior | Every candidate is preserved with its source line (44 openings, 35 question lines across 32 classes). |
| Unresolved question | Which candidate is shown to players, per class. |
| Options | Only the candidates the sources themselves list. |
| Recommended ruling | None |
| Implementation impact | No candidate is chosen. Players get no Q1 until a candidate carries `selection: owner_selected`. The GM-only editorial preview shows the first candidate in source order purely so a GM can review the flow; that preview convenience is an engineering default and never reaches a player. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-013 — Prestige Q1 slate presentation and per-route quarantine flags (extends MSV-RD-005)

| Field | |
|---|---|
| Rules domain | Mentor survey / Prestige Q1 and Q3 |
| Feature | How many Q1 answers are shown, which, and which routes are mechanically quarantined |
| Source | Prestige rolling design sections 12 (slate proposal, not approved) and the Q3 library statement "specific flagged routes are preserved in the JSON" |
| Evidence | The rolling design proposes a 6 substantive plus 1 neutral first render for one class only and marks it a proposal. The Q3 library says 24 routes in one batch carry explicit restriction or quarantine notes in a companion JSON that is not committed. |
| Confirmed behavior | All 1,293 Q1 answers and 160 Q3 scenes are imported and their routes validate exactly. 35 rows carry quarantine or restriction markers in their own text and are never offered. |
| Unresolved question | (a) The approved slate policy. (b) The per-route flags that exist only in the uncommitted JSON. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Q1 browses every offerable answer in source order, eight per page, with no relevance claim. Routes flagged only in the missing JSON cannot be detected and stay `unverified_mechanic`; every prestige scope stays `withheld`. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-014 — Prestige Q2 answer authoring path

| Field | |
|---|---|
| Rules domain | Mentor survey / Prestige Q2 (The Achievement) |
| Feature | Per-class evidence-gated answer text for all 32 prestige classes |
| Source | `SWSE_Prestige_Survey_Q2_Character_Synthesis.md` (v0.8), sections 3, 5, 60 |
| Evidence | The source supplies the contract, Mentor introductions, questions, route inventories and hypothetical six-answer fixtures. It states it is not 1,293 personalized answer sets and that production readiness cannot be declared. Q2 also replaces an older Q2 design and needs owner sign-off. |
| Confirmed behavior | A-D come only from verified observed strengths, E is an alternative emphasis, F is undecided, nothing is padded or inferred. |
| Unresolved question | Whether to author per-class key stems, or reuse the 125 shared stems with a per-class connective line, and the approved wording; plus sign-off on replacing the older Q2. |
| Options | The two authoring paths named in the source audit only. |
| Recommended ruling | None |
| Implementation impact | Prestige Q2 stays `blocked_source` and is skipped. The observed-strength accessor and the evidence projection already exist. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## RESOLUTIONS (appended 2026-11-16; the original entries above are preserved unchanged)

Owner rulings received 2026-11-16 ("Owner Decisions and Source-Recovery Corrections"). Status of each decision after the ruling:

| ID | Ruling | Status | Implementing commit |
|---|---|---|---|
| MSV-RD-011 | Answer B becomes: "I recognize much of what you've described, but I want to correct one or two details." Id, B meaning and provenance preserved. | RESOLVED, owner_approved_text | milestone A (see git log, "Owner rulings A") |
| MSV-RD-012 | Per class: the opening labeled preferred (else first primary proposed) and its same-section question are the provisional editorial default; alternatives preserved; not release approval. Review table: `14-PRESTIGE-Q1-OPENING-SELECTION-REVIEW.md`. | RESOLVED as provisional default; wording approval still pending | milestone A |
| MSV-RD-013 / MSV-RD-005 | Six substantive answers per page plus a separate always-reachable neutral answer; stable source order; no rotation, weighting or ranking; bank never truncated; quarantined rows excluded; unknown per-route flags stay unresolved. | RESOLVED (presentation); per-route flags remain open | milestone A |
| MSV-RD-014 | Approve the newer Character Synthesis design; shared verified stems plus class-specific reviewed connective text; authoring pass authorized; text stays draft. | RESOLVED (approach); wording approval pending | milestone C |
| MSV-RD-004 | Explicit origin selection when two or more foundation classes are owned; other classes stay in Q2/Q6 evidence. | RESOLVED | milestone B |
| MSV-RD-008 / -009 | Import the existing Q5 fallbacks and no-goal replacements; neutral Q4 uses a curated low-assumption scenario with a recorded gap if none fits. | RESOLVED | milestone B |
| MSV-RD-010 | Discover, Explore, Affirm preserved; only an explicit affirmation of a valid target declares a goal. | RESOLVED (rule); conversation text not authored beyond Ace Pilot | milestone C |
| MSV-RD-007 | `q1_focus` catalog and E/F authorized as drafts; approved E and F statements. | RESOLVED (approach); phrases are draft | milestone B |


## MSV-RD-015 — Implementation choices made under the 2026-11-16 rulings, flagged for editorial review

These are engineering or drafting choices the rulings delegated. None sets a game rule. Each is draft text or a reversible mapping and is withheld from players until reviewed.

| Field | |
|---|---|
| Rules domain | Mentor survey / editorial implementation choices |
| Feature | (a) Multiclass Q5 `{declared_goal}` slot phrase; (b) curated neutral Q4 families; (c) six curated neutral Q1 ids; (d) 100 `q1_focus` phrases; (e) 32 prestige Q2 connective sentences; (f) origin-lens wording |
| Source | Owner rulings of 2026-11-16 (sections 5, 6, 4, 7); multiclass design lines 7142-7194 and 2142-2172 |
| Evidence | (a) The ruling says substitute only the verified player-affirmed content; no certified grammatical phrase exists, so the slot is filled with the pointer phrase "the goal I have already declared" (`mc.q5.goalphrase`), never the goal text. (b) noble `leadership`, jedi `consular`, scout `recon`, soldier `tactics`, scoundrel `opportunist`, each judged understandable without specialist training (rationale in `multiclass.json` `q4Neutral`). (c) FD-UN00, JK-ID03, JM-ID03, OF-ID03, SA-ID03, SL-ID03 are the authored undecided answers in classes whose neutral id is not named NEUTRAL. (d)(e)(f) drafted wording. |
| Confirmed behavior | Declaring or not declaring a goal never creates or replaces one; undecided is never a negative preference. |
| Unresolved question | Editorial approval of each item above; whether (a) should instead name the goal once a reviewed phrase catalog exists. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | All items are `draft_text` or marked `curated_pending_editorial_review`; players see nothing until approved. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-015 / 016 — PROGRESS NOTES (appended 2026-11-16; originals preserved)

- **MSV-RD-015(c), six curated neutral Q1 ids: CLOSED** by the owner after checking the source rows (FD-UN00, JK-ID03, JM-ID03, OF-ID03, SA-ID03, SL-ID03). Classification only; the line wording stays draft.
- **MSV-RD-015(a), Q5 goal slot: superseded.** The pointer phrase was replaced by a typed goal display (canonical label or the player's exact words) inside one reviewed alternative; the alternative's wording is draft and pending approval.
- **MSV-RD-015(b), neutral Q4 families:** kept for GM preview; a presumption scan excluded three scenes (`q4.soldier.tactics.seed01`, `q4.scoundrel.opportunist.seed01`, `q4.scoundrel.opportunist.seed07`); the remaining scene text is not yet owner-reviewed.
- **MSV-RD-015(e), Prestige Q2 connectives:** revised after review (no units, position, employer, arena or crew assumed).

## MSV-RD-016 — Prestige Q6 delivered by the shared reflection with a neutral frame

| Field | |
|---|---|
| Rules domain | Mentor survey / Prestige Q6 |
| Feature | The neutral, non-character-specific reflection frame used until the authored 32-class Prestige Mentor dialogue is committed |
| Source | Owner direction 2026-11-16: Multiclass and Prestige Q6 are one shared component; missing dialogue is an editorial dependency, not a blocker |
| Evidence | The reflection engine, A-E contract, B/C corrections, D/E NOT then AM stages, 297-archetype authority and ledger persistence are shared; only milestone, class and Mentor presentation differ. |
| Confirmed behavior | No dialogue is invented for or attributed to an established Mentor; the original package is preserved as a future asset. |
| Unresolved question | Approval of the neutral frame wording (draft) and of each class Mentor script once imported. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Prestige Q6 runs in GM preview with the neutral frame; players see nothing until the draft text is approved. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-017 — Q6 method and theme inference (resolutions appended 2026-11-16; MSV-RD-016 original preserved)

| Field | |
|---|---|
| Rules domain | Mentor survey / shared Q6 identity inference |
| Feature | Method-preference and mechanical-theme assessment clauses; legacy class-archetypes crosswalk; `past_to_present_trend` |
| Source | `docs/design/mentor-survey-v2/17-Q6-IDENTITY-INFERENCE-AUDIT-AND-PROPOSAL.md`; owner decisions 2026-11-16 |
| Evidence | The canonical 297 SSOT has no mechanical-bias field and audits its mechanics sections `draft`; `ArchetypeRegistry.get()` is the legacy 141-entry map and `getArchetype()` is the SSOT. |
| Confirmed behavior | Approved shared wording for the method and theme clauses; method claims need two independent verified sources; the legacy crosswalk is **rejected**; trend claims stay deferred. |
| Unresolved question | Review of the 125 draft method phrases; a certified source for theme claims. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Method claims are produced (draft phrases, preview only); theme claims are not produced; the unresolved identity reading is preserved. |
| Status | Crosswalk and clause wording: RESOLVED. Phrase review and theme source: `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | Clause wording approved; legacy crosswalk rejected; trend deferred (2026-11-16). |


## MSV-RD-018 — Q6 method-key ledger review (progress note, 2026-11-16; MSV-RD-017 preserved)

| Field | |
|---|---|
| Rules domain | Mentor survey / shared Q6 method inference |
| Feature | Which of the 125 canonical mechanical-bias keys may be spoken as a `method_preference`, and in what words |
| Source | `docs/design/mentor-survey-v2/18-Q6-METHOD-KEY-LEDGER.md`; owner review 2026-11-16 |
| Evidence | Automatic camelCase phrases exposed mechanics shorthand and implied acts or affiliations; 48 of the 125 keys describe capabilities, roles, affiliations or unresolved concepts rather than approaches. |
| Confirmed behavior | Only genuine, grounded method concepts may produce a claim; canonical identifiers are never renamed; the method correction is source-neutral (draft). |
| Unresolved question | Owner approval of the 77 proposed method phrases and the 48 exclusions (notably `forceDC`, `tacticalVerse`, `unarmeddMastery` wording; `socialManipulation`, `biologicalControl`, `skillUtility` unresolved). |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Method claims are made only for ledger methods, with draft phrases, in GM preview only. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## MSV-RD-018 — OWNER DECISION (appended 2026-11-16; original entry preserved)

- The 48 currently excluded keys are **accepted as a conservative runtime boundary** for Q6 method inference. This is not a permanent prohibition, and the concepts may be used elsewhere.
- Twelve phrases were replaced by owner direction (`burstDamage`, `conditionTrack`, `accuracy`, `pilotMastery`, `knowledgeMastery`, `biotechMastery`, `surgicalMastery`, `wildernessLore`, `weaponMastery`, `medicalKnowledge`, `technicalMastery`, `tacticalVerse`).
- Exclusion categories were corrected: legitimate techniques and areas of expertise are now `technique` (22), not `affiliation`; `affiliation` is limited to an actual tradition, allegiance or relationship (4).
- The 77 method phrases remain `draft_text`; additional wording exceptions are reported in `19-Q6-METHOD-REVIEW-REPORT.md` section 3 (not applied). Status: phrase approval `DEFERRED_RULES_REVIEW`.


## MSV-RD-018 — OWNER REVIEW OUTCOME (appended 2026-11-17; earlier entries preserved)

The owner reviewed the method ledger and recommended four final wordings, applied here: `forceSecret` "refining the use of Force techniques"; `brutalForce` "applying overwhelming force"; `moraleImpact` "undermining an opponent's morale"; `dualistTechnique` "applying specific dueling techniques". The other 73 phrases were judged editorially acceptable; the overlapping medical, stealth and survival phrases stay distinct and are to be re-checked in live testing. The 48 exclusions are preserved. The recommendation covers player-facing phrase wording only (not mechanical certification, tags, Mentor dialogue or release). The 77 records remain `draft_text` in the data until the owner confirms the approval of the wording itself (a recommendation is not a ruling, `CLAUDE.md` section 9).


## MSV-RD-018 — OWNER APPROVAL (appended 2026-11-17; earlier entries preserved)

The owner approved the 77 method phrases as player-facing wording ("They are approved the text"), after the four final refinements of 2026-11-17. Scope: phrase wording only. Not approved by this ruling: mechanical certification, tag assignments, Mentor dialogue, the source-neutral correction line (still draft), or release of any scope. Status: phrase wording RESOLVED. The 77 records in `reflection-q6.json` carry `editorialStatus: owner_approved_text` and `ownerApproval`. The question as a whole remains gated by the other draft Q6 text and the withheld manifest.


## MSV-RD-018 — FINAL EDITORIAL APPROVAL (appended 2026-11-17; earlier entries preserved)

Owner wording approval (stated 2026-11-16, recorded 2026-11-17) of: the 77 method phrases in their final wording (including `forceSecret` "refining the use of Force techniques", `brutalForce` "applying overwhelming force", `moraleImpact` "undermining an opponent's morale", `dualistTechnique` "applying specific dueling techniques") and the source-neutral method correction "I recognize that training, but I don't think it necessarily describes how I prefer to approach problems." (stable id `mc.q6.not.method_preference.1`, original text preserved in `originalText`). The shared positive method sentence was already approved. Scope: wording only. Unchanged: the 48 exclusions, canonical keys, evidence requirements, ranking, correction persistence, answer-to-tag mappings (uncertified), the neutral Q6 frame and every Mentor script (draft), and all 42 release scopes (withheld). Phrase wording and correction wording: RESOLVED.


---

# NPC Creator & Progression — Rules Decision Register (SWSE-NPC-RD-###)

Appended 2026-11-17 by the NPC V2 convergence pass. Append-only; the species (`SPECIES-RD-###`), modification (`D-###`) and mentor (`MSV-RD-###`) registers above are untouched. Decision authority: project owner. Claude's recommended ruling: none.

## SWSE-NPC-RD-001 — Heroic NPC adding Nonheroic levels

| Field | |
|---|---|
| Rules domain | Nonheroic advancement / multiclassing |
| Feature | Taking a Nonheroic class level after one or more heroic class levels |
| Source | Saga Edition Core Rulebook, "Nonheroic Characters", p.277 (MULTICLASSING paragraph); Core "Heroic Level", p.38 |
| Evidence | The Core text states a nonheroic character can multiclass into a heroic class under the normal multiclassing rules. It says nothing about a character with heroic levels taking nonheroic levels. |
| Confirmed behavior | Nonheroic -> heroic multiclassing is permitted (implemented: Nonheroic 3 -> Soldier 1, Nonheroic 3 / Soldier 2 -> Soldier 3 all allowed). |
| Unresolved question | Whether a character that already has heroic class levels may take further Nonheroic levels. |
| Options | None derivable from the sources (silent). |
| Recommended ruling | None |
| Implementation impact | Preserved the repository's pre-existing behavior (ClassStep already refused the Nonheroic option once heroic levels existed) and made the NPC level-up entry enforce the same policy via `evaluateNonheroicTransition()` (`nonheroic-class-model.js`). The entry previously offered a route ClassStep could not complete. If the owner rules the reverse direction legal, change only that one function. |
| Status | `DEFERRED_RULES_REVIEW` (current behavior = blocked, unchanged from before this pass) |
| Decision authority | Project owner |
| Resolution | |

## SWSE-NPC-RD-002 — Nonheroic class skill list differs from the printed list ("Ride")

| Field | |
|---|---|
| Rules domain | Nonheroic class data |
| Feature | Nonheroic class skills |
| Source | Saga Edition Core Rulebook, Nonheroic class skills line following the Nonheroic BAB table, p.277 |
| Evidence | The printed list is: Acrobatics, Climb, Deception, Endurance, Gather Information, Initiative, Jump, Knowledge (all, individually), Mechanics, Perception, Persuasion, Pilot, Stealth, Survival, Swim, Treat Injury, Use Computer. `NONHEROIC_CLASS_SKILLS` in `nonheroic-class-model.js` additionally lists `ride`. |
| Confirmed behavior | Trained skills = 1 + Int modifier, minimum 1 (implemented and unchanged). |
| Unresolved question | Whether `ride` should remain a Nonheroic class skill (it is absent from the printed list; it may be intentional house data). |
| Options | Remove `ride` to match the printed list; or keep as project data. Both are source-supported readings of "repository is data authority" vs. "printed text is authority". |
| Recommended ruling | None |
| Implementation impact | Not changed in this pass (out of the seven scoped issues; changing it alters selectable skills). |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SWSE-NPC-RD-003 — Level-1 general feat for Nonheroic characters (verification note)

| Field | |
|---|---|
| Rules domain | Nonheroic feat entitlement |
| Feature | Ordinary level-dependent feat at Nonheroic level 1, separate from the three starting feats |
| Source | Core Rulebook p.277 ("they gain feats normally as they advance in level, as shown in Table 3-1") and Table 3-1 "Feats" column description (p.38): level-dependent feats are in addition to class bonus feats |
| Evidence | The prose is explicit. The repository's OCR of the Table 3-1 level-1 cell is not legible, so the exact level-1 count was not independently read from the table. |
| Confirmed behavior | Level-dependent feats exist and are separate from class starting feats. The existing synthetic class model already records one level-dependent feat at level 1. |
| Unresolved question | None blocking; owner may wish to confirm the level-1 table cell against the printed book. |
| Options | n/a |
| Recommended ruling | None |
| Implementation impact | Nonheroic chargen now keeps the ordinary `general-feat` step (previously suppressed, which silently dropped it) in addition to the three-pick `nonheroic-starting-feats` step. |
| Status | `SOURCE_VERIFIED` (prose); table cell awaiting visual confirmation |
| Decision authority | Project owner |
| Resolution | |

## SWSE-NPC-RD-004 — Galactic Profile Nonheroic profiles vs. the three starting feats

| Field | |
|---|---|
| Rules domain | Nonheroic starting feats / Galactic Profiles |
| Feature | `nonheroic_worker` and the other Nonheroic profiles in `data/galactic-profiles/v3/galactic-profiles.json` |
| Source | Core Rulebook p.277 (three starting feats from the nine printed options) vs. profile data |
| Evidence | `nonheroic_worker` supplies a single feat, entered in the legacy name form "Skill Focus (Mechanics)" rather than a scoped Skill Focus selection. A profile-applied session bypasses the starting-feat step. |
| Confirmed behavior | Profile sessions apply and finalize as before; the Nonheroic adapter does not impose the three-feat check on them (`session.profileStepsComplete`). |
| Unresolved question | Whether Nonheroic profiles must be completed to three starting feats (and whether the legacy "Skill Focus (X)" form should map to a scoped selection). |
| Options | None derivable from the sources; profile data is project-authored. |
| Recommended ruling | None |
| Implementation impact | Profile data not modified. Manual (non-profile) Nonheroic chargen enforces exactly three starting feats. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SWSE-NPC-RD-001..004 — INDEPENDENT REVIEWER RECOMMENDATIONS (appended 2026-11-18; earlier entries preserved)

Recorded from the independent review of PR #1158. **These are reviewer recommendations, not owner-approved rulings.** All four entries above remain `DEFERRED_RULES_REVIEW` with a blank Resolution until the project owner accepts or rejects them. No code or data was changed on the strength of these recommendations.

| Entry | Reviewer recommendation | Reviewer's stated basis | Implementation status |
|---|---|---|---|
| RD-001 Heroic -> Nonheroic | Keep blocked unless the owner authorizes a house rule | Core p.278 permits Nonheroic -> heroic multiclassing and does not authorize the reverse | Current behavior already blocks it (unchanged) |
| RD-002 Ride as a Nonheroic class skill | Remove Ride | The printed Nonheroic class-skill list (p.278) does not include it | **Not changed.** `ride` is still in `NONHEROIC_CLASS_SKILLS` pending an owner ruling |
| RD-003 Level-1 general feat | One general feat at level 1, separate from the three class starting feats | Table 3-1 (Core p.37) grants the first general feat at 1st level | Already implemented (general-feat step kept for Nonheroic chargen); table cell still to be owner-confirmed |
| RD-004 Galactic Profile Nonheroic feats | Require mechanically complete profiles: three legal starting class feats with canonical scopes plus the general feat entitlement, with no validation bypass | Profiles should not bypass legality validation | **Not changed.** The starting-feat check is still skipped for profile-applied sessions and `data/galactic-profiles/**` is untouched |

Page numbering note: the reviewer cites the printed Nonheroic page as p.278; this repository's earlier entries cite p.277 from the OCR layer. Both refer to the same Nonheroic class write-up; the owner may wish to normalize the citation when ruling.


---

# Transaction-integrity register (TI4)

**A third, independent append-only register.** It records rules rulings that arise from the transaction-integrity (TI-4) work. It is **not** part of the species register (`SPECIES-RD-###`) or the machine-parsed modification register (`D-###`, `tools/lib/modification-runtime.mjs`), edits and renumbers neither, and uses its own `TI4-` identifiers and its own row labels. Entries here carry no ledger scope, no blocker lift and no review-classification row, so they do not participate in the modification ledger. Policy and design decisions that are **not** rules rulings (recovery prerequisites, outcome vocabulary, receipts, reconciliation) are recorded in `docs/audits/transaction-integrity/ti-4/ti4-decision-register.md`, not here.

## TI4-OD-5 — Lightsaber construction: printed sequence, persistence-failure policy, and component expenditure

| Field | |
|---|---|
| Rules domain | Lightsaber construction (a Force-sensitive character building a lightsaber) |
| Feature | "Building a Lightsaber" and "Advanced Lightsaber Construction" |
| Source | Star Wars Saga Edition Core Rulebook, printed p. 40 ("Building a Lightsaber"); Jedi Academy Training Manual, printed p. 54 ("Advanced Lightsaber Construction"), including Table 3-2. **Supplied by the project owner (2026-10-20); the implementer does not hold these books and has not independently re-read the pages.** |
| Evidence | As relayed in the owner directive and paraphrased: construction requires at least 7 heroic levels, Force Sensitivity and Weapon Proficiency (lightsabers); the components are acquired first (a standard lightsaber needs 1,500 credits of components and a double-bladed one 3,000, and published modifications may change the requirement); the character then spends 24 uninterrupted hours constructing; then makes a Use the Force check (standard DC 20; taking 20 is prohibited; the Jedi Academy Training Manual gives alternate base DCs and modifiers for specialised sabers, crystals and accessories); a successful check completes the lightsaber, a failed check requires another 24 hours dismantling and rebuilding the flawed weapon before another check; attunement is a separate later step (a Force Point and a full-round action, normal benefit +1 to the creator's attack rolls, subject to the published crystal rules). |
| Confirmed behavior | **Owner-approved policy (2026-10-20):** preserve the printed sequence — establish eligibility and obtain the components; perform the 24 hours of construction; resolve the Use the Force check with the applicable DC and modifiers; if the check fails, require the published additional 24-hour rebuild before another check; if it succeeds, complete the lightsaber; perform Force Point attunement separately, only after successful construction. Preserve the prohibition on taking 20. **Engineering policy stated by the owner (not a printed rule):** a software persistence failure is not a rules-defined failed construction check; the original roll and transaction identity are preserved through recovery; the system never silently rerolls, recharges, duplicates or grants a weapon after an uncertain commit. |
| Unresolved question | How to model component ownership and expenditure so that components are treated as obtained before construction, without charging twice, without improperly refunding purchased materials, and without altering the published consequences of a failed check. The construction engine currently rolls first and deducts the component cost only when the roll succeeds, whereas the Core Rulebook places acquisition of components before construction. |
| Options | None derivable from the sources provided. |
| Recommended ruling | None |
| Implementation impact | `LightsaberConstructionEngine.attemptConstruction` (`scripts/engine/crafting/lightsaber-construction-engine.js`) is blocked from any mechanical change until a rules-preserving design for component ownership/expenditure is independently reviewed (transaction-integrity design item DI-1). This entry authorizes the rules policy, **not** a code change. |
| Status | `DEFERRED_RULES_REVIEW` for the component-expenditure model. The construction sequence and the persistence-failure policy are `OWNER_APPROVED`; nothing is `IMPLEMENTED` or `FOUNDRY_TESTED`. |
| Decision authority | Project owner |
| Resolution | Sequence and persistence-failure policy: approved by the project owner on 2026-10-20 (owner directive "TI-4 — All six owner decisions approved"; implementing commit: none). Component-expenditure model: open (DI-1). |
---

## FORCE POINT TRANSACTION RULES — Checkpoint 03B implementation batch (appended 2026-11-18; append-only)

Status of every entry: `DEFERRED_RULES_REVIEW`. Decision authority: project owner. Resolution: blank until approved. No recommended ruling is given.

### FP-RD-001 — JATM Sparring Practice, Training Remote, Vo'ren's Third Cadence (Block/Deflect round-limit exemptions and temporary restricted FPs)

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-001 |
| Rules domain | Force Points / source-restricted bonus points |
| Feature | JATM Sparring Practice, Training Remote, Vo'ren's Third Cadence (Block/Deflect round-limit exemptions and temporary restricted FPs) |
| Source | JATM pp.11-13 (per 03B policy; source PDFs local-only, not re-read this batch) |
| Evidence | Printed exemptions apply only to FP added to the Block (Sparring Practice) or Deflect (Training Remote) activation UTF check, or off-turn Block/Deflect bonus spends (Third Cadence); qualifying tiers grant 1-2 temporary FPs restricted to that use. |
| Confirmed behavior | The exemptions exist and are use-specific. |
| Unresolved question | Which runtime event/domain constitutes 'the Block activation UTF check' vs 'Deflect activation UTF check' for entitlement purposes, and how the granting regimen links its restricted entry to that exact event. The current regimen producers write restricted entries with free-text restrictions and no event-linked entitlement receipt. |
| Options | None derivable without the owner confirming the event mapping. |
| Recommended ruling | None |
| Implementation impact | Every restricted bonus entry is refused (fail closed); no Block/Deflect round-limit exemption is granted. Blocks: restricted-entry spending, exemption from the one-per-round ledger. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FP-RD-002 — Guardian Spirit source-restricted bonus Force Point

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-002 |
| Rules domain | Force Points / Guardian Spirit |
| Feature | Guardian Spirit source-restricted bonus Force Point |
| Source | Source page not re-verified (03B policy caveat) |
| Evidence | Code creates a restricted bonus FP; the policy audit did not re-verify the talent's printed text. |
| Confirmed behavior | Only that the code grants a restricted entry. |
| Unresolved question | Printed restriction, expiry and which uses it may pay for. |
| Options | None. |
| Recommended ruling | None |
| Implementation impact | Entry is refused for every spend (fail closed) until the page is reviewed. Blocks: Guardian Spirit bonus FP spending. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FP-RD-003 — All talent, feat and Force-power options that cost 1 Force Point (about 28 call sites cut over to use kind 'ability-option')

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-003 |
| Rules domain | Force Points / ability options |
| Feature | All talent, feat and Force-power options that cost 1 Force Point (about 28 call sites cut over to use kind 'ability-option') |
| Source | Each ability's own printed text (not re-verified in this batch) |
| Evidence | Core p.93: one FP per round unless an exception is printed. The service applies exactly that universal rule, the helpless guard, single point, replay protection. |
| Confirmed behavior | Round-limit default; helpless guard. |
| Unresolved question | Whether each ability's own timing (free/swift/reaction, own turn or off turn) must be enforced centrally. The service deliberately enforces NO per-ability timing and grants NO exception, preserving pre-branch behavior for timing. |
| Options | None. |
| Recommended ruling | None |
| Implementation impact | Per-ability timing is not centrally verified. Blocks: certification of any individual ability's FP timing. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FP-RD-004 — Djem So (reaction, previously passed allowOncePerRoundOverride) and Greater Focused Force Talisman (description claims it does not count against a one-per-turn restriction)

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-004 |
| Rules domain | Force Points / per-ability round-limit exceptions |
| Feature | Djem So (reaction, previously passed allowOncePerRoundOverride) and Greater Focused Force Talisman (description claims it does not count against a one-per-turn restriction) |
| Source | Not re-verified in this batch |
| Evidence | The code asserted these exceptions through unverified caller flags. |
| Confirmed behavior | None certified. |
| Unresolved question | Whether either exception exists in print and whether it exempts the Core p.93 one-FP-per-round limit or a different (ability-local) limit. |
| Options | None. |
| Recommended ruling | None |
| Implementation impact | Both flags were removed; both spends now count against the round limit. Blocks: any exemption for either ability. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FP-RD-005 — Avoiding death by Force Point (Core p.93: a reaction)

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-005 |
| Rules domain | Force Points / death avoidance |
| Feature | Avoiding death by Force Point (Core p.93: a reaction) |
| Source | Core p.93; 03B policy |
| Evidence | It is a reaction and may be used off turn while helpless. |
| Confirmed behavior | Reaction; not blocked by the helpless condition; requires a lethal damage event. |
| Unresolved question | Whether the rescue reaction counts toward the one-FP-per-round limit. The implementation counts it (the 03B policy states reactions do not waive the round limit). |
| Options | Count it (implemented per 03B policy default) / do not count it (no printed text located). |
| Recommended ruling | None |
| Implementation impact | Implemented as counted. If the owner rules otherwise, flag one countsTowardRoundLimit field for the avoid-death kind. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## FP-RD-001 to FP-RD-005 — OWNER RULINGS (appended 2026-11-18; original entries preserved)

Rulings communicated by the project owner after independent source review of PR #1165 (Core pp.93/146/218, JATM pp.12-13/16, Clone Wars p.40). Implementing commit: the commit that adds this section (see PR #1165 history).

| ID | Ruling | Implementation state |
| --- | --- | --- |
| FP-RD-001 | Sparring Practice and Training Remote give specific non-counting Block/Deflect Force Point bonuses on the actual activation UTF check; Vo'ren's Third Cadence additionally permits those spends off turn. Force Readiness independently authorizes off-turn spending without waiving other restrictions. Entitlement must come from a verified reaction event, canonical talent identity, active regimen and achieved tier, never a client string. | NOT implemented. Blocked on a verified Block/Deflect reaction-event producer and typed regimen-tier entitlement receipts. Restricted entries remain refused. |
| FP-RD-002 | Guardian Spirit: one bonus FP per day after at least six hours' rest, usable only to improve a Force Power or activate a Force Technique or Force Secret; expires at the start of the next day. Must be a typed, independently expiring entry. | NOT implemented. Blocked on (a) a day-boundary authority for "start of the next day" in Foundry time and (b) typed use kinds for power improvement and Technique/Secret activation. Entry remains refused. See FP-RD-006. |
| FP-RD-003 | Each ability's printed timing must be enforced; a nonempty source string is not authorization. Unsupported abilities stay unavailable to automation; verified GM adjudication is allowed. | Implemented as a gate: `ability-option` needs a typed contract in `ABILITY_OPTION_CONTRACTS` (currently empty) or a live-verified GM user. Contracts for the ~28 sources remain to be written one by one. |
| FP-RD-004 | Djem So: reaction after a qualifying melee hit, once per round; counts against the round limit. Greater Focused Force Talisman (Clone Wars p.40): its qualifying immediate recovery spend is exempt from the global round cap, scoped to the verified worn talisman and selected power copy. Source-text mismatch ("one per turn" vs Core "one per round") documented; the exemption is interpreted as exempting the global round cap, narrowly. | Djem So: counts against the cap (no exemption), but its hit-event proof is not implemented, so it is GM-adjudicated only. Talisman exemption NOT implemented: equipment state is manual (no worn-talisman data), so it cannot be verified. |
| FP-RD-005 | Core p.146: death avoidance is allowed even if a Force Point was already spent this round. | Implemented: bypasses the prior-counted-spend check only; recorded as counted; both orders tested. |

### FP-RD-006 — Guardian Spirit day boundary and Power-improvement use kinds (appended 2026-11-18)

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-006 |
| Rules domain | Force Points / Guardian Spirit expiry |
| Feature | Guardian Spirit bonus FP expiry ("start of the next day") |
| Source | JATM p.16 (via FP-RD-002 ruling) |
| Confirmed behavior | Expires at the start of the next day. |
| Unresolved question | Which Foundry clock defines a "day" and its start (world calendar time, GM-triggered rest, real time), and which concrete in-system actions count as "improve a Force Power". |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Guardian Spirit bonus entries stay refused. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## FP-RD-001 / 003 / 006 — OWNER FOLLOW-UP RULINGS (appended 2026-11-18; earlier entries preserved)

| ID | Ruling | Implementation state |
| --- | --- | --- |
| FP-RD-006 | One GM-controlled campaign-day identity. Read a configured world-calendar day when available; otherwise require an explicit GM Advance Day event; never infer a day from browser wall time or from an individual rest. Rest of at least 6 hours is the acquisition gate, not the expiry gate. One Guardian Spirit grant per campaign day; an unused grant expires at the start of the next campaign day. Store issuedDay, expirationDay, rest evidence, ability source and typed eligible use. A naked `floor(worldTime/86400)` is a chosen convention, not RAW midnight: respect any configured calendar epoch/day boundary; if world time is unavailable, fail closed. No `Date.now` expiry. Eligible uses are exact Force Power enhancement / Technique / Secret activation, not a generic UTF check. | NOT implemented (scheduled last in the owner's sequence). |
| FP-RD-003 | Implement all per-ability typed contracts in source-certified batches with a mapping ledger. No blanket GM-user bypass: GM adjudication must be a separate, intentional, attributable action; the actor must still own the source, have eligible FP and satisfy common caps unless a printed exception proves otherwise. | Blanket `isGM` bypass REMOVED: adjudication now requires `context.gmAdjudication.reason` from a verified GM, recorded on the receipt. Mapping ledger scaffold created (39 rows); contracts not yet written. |
| FP-RD-001 | Build the Block/Deflect reaction-event producer next: reuse `LightsaberTalentActions.promptBlock/promptDeflect` -> `rollSkillCheck` (`skillUse.key` block/deflect); attach an authenticated triggering attack/reaction event and owned talent identity; prove an active Sparring Practice / Training Remote (DC18/23/28) or Vo'ren's Third Cadence (DC33) including the 24-hour lifecycle; source-scoped expiring restricted grants for DC23/28; separate behavioral cases for Block-only, Deflect-only, off-turn, counted/non-counting. | NOT implemented (second in the owner's sequence). |

Sequence ordered by the owner: (1) verify rescue finality and shared transaction integrity [done in 22ea28e]; (2) Block/Deflect event + restricted-point tests; (3) per-ability contracts in batches; (4) Guardian Spirit day/use-kind handling and the talisman blocked state. No certification or merge before the real Node suites and Foundry v13 interaction/two-client tests.


## FP-RD-001 — IMPLEMENTATION PROGRESS: Block/Deflect event producer (appended 2026-11-18; earlier entries preserved)

Implemented (offline-tested only): authoritative incoming-attack event minted in `combat/rolls/attacks.js` after the roll outcome is known (single and full-attack paths); attacker-side pending record, defender-side single-use claim (each side writes only its own Actor); verification (`AttackEventAuthority.verify`) re-reads the record at reaction time; reroll supersedes; melee/ranged eligibility; ownership; round expiry; `ReactionEngine.resolveReaction` verifies Block/Deflect, takes the DC from the event, and its direct Force Point debit is replaced by `ForcePointsService.authorizeSpend` + `ActorEngine` receipt lifecycle; the registry Block/Deflect handlers (previously empty placeholders) now call `LightsaberTalentActions.promptBlock/promptDeflect` with the verified event; a manually typed DC is tagged `manualAttackDc` and unlocks nothing.

NOT implemented (still `DEFERRED_RULES_REVIEW` for the entitlement half): Sparring Practice / Training Remote (DC18/23/28) and Vo'ren's Third Cadence (DC33) qualification, their 24-hour lifecycle, source-scoped expiring restricted grants, non-counting and off-turn spends, and the adjacent-ally paid reaction (errata p.41) which needs a verified adjacency/ally event. Restricted bonus entries remain refused.


## FP-RD-001 — IMPLEMENTATION PROGRESS: JATM regimen entitlements and Core p.41 Block/Deflect frequency (appended 2026-11-18; earlier entries preserved)

Implemented from the printed text (JATM pp.11-13, Core p.41; source text in `reference/sourcebooks/`), offline-tested only:
- Sparring Practice (Block) and Training Remote (Deflect), DC18/23/28: Force Point spent on the Use the Force check that activates the talent does not count toward the one-per-round limit; DC23 grants 1 and DC28 2 temporary Force Points usable only on that talent's activation check.
- Vo'ren's Third Cadence DC33: the same non-counting exemption for Block and Deflect, plus off-turn spending; DC23/28 grant only the Redirect Shot bonus (no Force Point entitlement).
- Lifecycle in campaign time (`game.time.worldTime`): 24 hours from completion, one regimen in effect per 24 hours, a failed regimen grants nothing for that regimen for 24 hours while another may be attempted. No world clock: nothing is granted. Regimens are keyed by normalized printed name (no fabricated canonical ids).
- Entitlements apply only to a verified Block/Deflect reaction event (attacker-side record re-read inside `ForcePointsService.authorizeSpend`); a manual DC, a forged claim, or an unrelated roll unlocks nothing; one paid spend per attack event; non-counting and counted spends coexist in a round in either order.
- Core p.41: the per-round frequency cap on Block/Deflect in the reaction registry is removed; the cumulative -5 (shared by Block and Deflect, accruing only after a roll) and the one-reaction-per-attack-event rule remain.

### FP-RD-007 — Do regimen temporary Force Points count toward the one-per-round limit?

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-007 |
| Rules domain | Force Points / JATM regimens |
| Feature | Temporary Force Points from Sparring Practice, Training Remote (DC23/28) |
| Source | Jedi Academy Training Manual p.12-13 |
| Evidence | The printed tiers say the ordinary Force Point spent on the check "does not count toward the one Force Point per round limit", then separately say "You also gain 1 (or 2) temporary Force Points, which can only be used to add to the result of a Use the Force check made to activate the Block (Deflect) talent". The non-counting sentence is not repeated for the temporary points. |
| Confirmed behavior | Temporary points are usable only on the named talent's activation check. |
| Unresolved question | Whether a temporary point's spend is also exempt from the round limit. |
| Options | (A) Counts (the exemption sentence attaches to the ordinary spend); (B) does not count. Both are readings of the same printed text. |
| Recommended ruling | None |
| Implementation impact | Implemented as Option A (the Core p.93 default) until ruled; one flag (`countsTowardRoundLimit` in the temporary-entry branch of `authorizeSpend`) changes it. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |


## FP-RD-007 — OWNER ADJUDICATION (appended 2026-11-18; original entry preserved)

Owner adjudication of ambiguous source wording (not a separately printed sentence): the Sparring Practice / Training Remote non-counting exemption attaches to the qualifying Block/Deflect activation expenditure, not to the pool supplying the point. A temporary point spent under a valid DC23/28 grant on the matching talent is therefore non-counting, as is an ordinary point on the same event; unrelated checks and abilities count under the Core default. No two Force Points on one activation check. Status: RESOLVED (owner). Implemented in commit "feat(force): FP-RD-007 owner ruling" with both spending orders tested.

## FP-RD-003 / lightsaber batch 1 — IMPLEMENTATION PROGRESS (appended 2026-11-18)

Four lightsaber contracts implemented (see the contract ledger, Batch 1). Open sub-item (not a rules ruling, a missing runtime): Improved Lightsaber Throw has no canonical thrown-lightsaber area-attack resolution to finalize against; the standard-action cost and ownership are enforced, finalization is at talent-card publication.


## FP-RD-008 / FP-RD-009 — Force power suite recovery timing (Checkpoint 03C; appended 2026-11-18)

Source (Core Rulebook, "Regaining Force Powers"): (a) "When combat is over and you have a chance to rest for 1 minute, you regain all of your Force powers"; (b) "If you roll a natural 20 on a Use the Force check, you regain all spent Force powers at the end of your turn."

Implemented from the printed text: natural 20 on any Use the Force check records a pending regain tied to the actor's own combatant and performs it at the end of that actor's turn (never a Force Point); the regain-all authority is `ForceExecutor.regainAllSpentForcePowers` (suite state = `system.discarded`).

| ID | Question | Status |
| --- | --- | --- |
| FP-RD-008 | Natural 20 on a Use the Force check OUTSIDE combat: there is no "end of your turn". The pending regain stays recorded and is cleared by the next regain-all (the rest). Does the owner want an immediate regain, or a different trigger? | `DEFERRED_RULES_REVIEW` (implemented conservatively: no automatic out-of-combat regain) |
| FP-RD-009 | Ending combat (the GM deletes the combat) is treated as "combat is over and you rest 1 minute" (existing behavior kept, now through the single authority). Should regain instead require an explicit rest action? | `DEFERRED_RULES_REVIEW` (existing behavior preserved) |

Both: Decision authority: project owner. Recommended ruling: none. Resolution: blank.


## FP-RD-010 / FP-RD-011 / FP-RD-012 — Maintained Force power instances (Checkpoint 03D; appended 2026-11-18)

Implemented from printed text only (`scripts/engine/force/force-power-maintenance.js`, contract table `MAINTENANCE_CONTRACTS`): each activation is an independent instance (own id, own effects, stored on the caster); a recovered/deleted/duplicate Power copy never ends an instance; Resist Force = ONE chosen defense (two only when the Force Point option was paid), bonus against Force powers only; Valor = Will Defense only, target one ally, no attack bonus, against mind-affecting and fear (all Will-targeting effects when the Force Point option was paid); maintenance action types, "fresh Use the Force check each round" (Force Whirlwind), Force Whirlwind and Kinetic Combat special terminations, and "DC = 15 + damage taken" concentration are encoded per the printed text of the power.

| ID | Source | Question | Status |
| --- | --- | --- | --- |
| FP-RD-010 | KOTOR Campaign Guide (Energy Resistance, Force Whirlwind, Resist Force, Valor); Force Unleashed Campaign Guide (Kinetic Combat) | Damage taken while the caster maintains MORE THAN ONE instance (Resist Force and Valor explicitly allow several): does each maintained instance require its own Use the Force check (DC 15 + damage), or one check covers all? Printed text states the check per power, not per instance. Implementation only resolves a check for the single instance the caller names and never fans out. | `DEFERRED_RULES_REVIEW` |
| FP-RD-011 | Core Rulebook (Force Grip, Move Object) | The repository's Core Rulebook scan is OCR-damaged for the maintenance action type of Force Grip, and the damage-concentration rule is not printed for Force Grip / Move Object. Their maintenance action cost and whether the 15 + damage concentration rule applies are not encoded; `maintain`/`resolveConcentration` return `deferred` for both. The official errata PDF is not in the repository. | `DEFERRED_RULES_REVIEW` |
| FP-RD-012 | KOTOR Campaign Guide (Resist Force, Valor) | Not a rules question but a recorded engineering limit: the modifier engine has no defense call site that knows the attacking source (Force power / mind-affecting / fear). The conditional defense bonuses are therefore stored as reminder-only gated effects (effect-intent `filterType: 'custom'`) and do NOT change defense math automatically; previously they were an unconditional all-defense bonus, which over-granted. A defense call site that supplies the attack source is the missing runtime. | Engineering follow-up (no ruling needed) |

FP-RD-010/011: Decision authority: project owner. Recommended ruling: none. Resolution: blank.


## FP-RD-013 — Temptation of the Dark Side, Force Unleashed Campaign Guide p.85 (Checkpoint 03E; appended 2026-11-18)

Implemented (`scripts/engine/force/temptation-of-the-dark-side.js`) as two SEPARATE optional pathways, each an explicit GM adjudication (the rule is GM-optional; no standing setting) paid with 1 Force Point through the shared ForcePointsService/ActorEngine transaction (exact rollback if the item cannot be created):
- Power pathway (printed): Force Sensitivity required; one Force power with the [dark side] descriptor added to the active suite; it goes away entirely when used or at end of encounter; never recoverable.
- Talent pathway (printed): Force Sensitivity required; talent from the Dark Side, Dark Side Devotee or Sith tree; ALL prerequisites must be met (checked by `AbilityEngine.evaluateAcquisition`, with temporary talents counted as held); several Force Points may buy several talents; at end of encounter the talents are lost and the Dark Side Score rises by the Force Points spent.

| ID | Question the printed text does not answer | Status |
| --- | --- | --- |
| FP-RD-013a | Does a Force Point spent on Temptation count toward the one-Force-Point-per-round limit (Core p.93)? Implemented as the default for any Force Point spend (counts) because the text is silent. | `DEFERRED_RULES_REVIEW` |
| FP-RD-013b | Power pathway: is an unsuccessful activation "used" (power removed)? Implemented: any use attempt removes it. Also: does the existing optional "Dark Side power increases Dark Side Score" house rule apply to a Temptation power? Not changed by this code. | `DEFERRED_RULES_REVIEW` |
| FP-RD-013c | Does the added power need a free slot in the suite, and does it count against suite capacity? Not enforced. | `DEFERRED_RULES_REVIEW` |
| FP-RD-013d | "End of the encounter": implemented as combat deletion. Out-of-combat encounters have no end signal here, so GM must end them manually (`endEncounter`). | `DEFERRED_RULES_REVIEW` |
| FP-RD-013e | Dark Side Score increase counts talents held at the end; the printed "Force Points spent in this manner" could also count points spent on a talent that was later removed or lost. | `DEFERRED_RULES_REVIEW` |

Also in 03E (engineering, no ruling): Core Rulebook, Force Powers ("you can select the same Force power more than once") and Starships of the Galaxy (Starship Tactics: "You can add the same maneuver more than once") are printed rules, so name-based "already known" filters were removed from `ForcePowerEngine.applySelected` and `StarshipManeuverManager.getAvailableManeuvers`; the progression suite sync matches the exact copies a session created (per-copy markers) instead of every same-name maneuver; owned-copy removal accepts an exact `itemId`.

Decision authority: project owner. Recommended ruling: none. Resolution: blank.


## Game-night hardening (appended 2026-11-18; earlier entries preserved)

### FP-RD-011 — OWNER RULING RECORDED (original question preserved above)
Resolution: the project owner (PR #1165 owner directive, 2026-11-18) supplied the Core Rulebook errata for **Force Grip and Move Object (Core pp.97-98): maintaining requires a standard action and a fresh Use the Force check each round.** Implemented in `MAINTENANCE_CONTRACTS` (both: `maintainAction: 'standard'`, `freshCheckEachRound: true`). The errata PDF itself is still not in the repository; the owner's statement is the authority. Still open within FP-RD-011: whether damage while maintaining forces a concentration check for these two (not printed) — remains `DEFERRED_RULES_REVIEW`; no automatic concentration prompt is raised for them.

### FP-RD-014 — When does an unmaintained instance end? (new)
| Field | Value |
| --- | --- |
| Feature | Maintenance timing for Energy Resistance, Force Whirlwind, Kinetic Combat, Resist Force, Valor, Force Grip, Move Object |
| Source | KOTOR Campaign Guide / FUCG / Core: "You can maintain X from round to round, extending the normal duration" (durations "until the beginning of your next turn") |
| Confirmed | Maintenance costs the printed action on the caster's turn and extends the duration. |
| Unresolved | Exactly when an unmaintained instance ends: at the START of the caster's next turn (strict reading of the duration) or at the END of that turn (the caster's chance to spend the maintenance action). |
| Implementation (engineering default, reversible) | Lapse at the END of the caster's turn (`updateCombat` turn change → `lapseUnmaintained`), so the caster always gets the turn in which to maintain; maintenance at most once per round. Out-of-combat instances have no turn clock and never auto-lapse (end them with the End control). One function changes it. |
| Recommended ruling | None |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FP-RD-013d — fail-closed applied (original question preserved above)
Temptation acquisition is refused (and not charged) unless a combat is started, and end-of-encounter removal is scoped to that combat. Outside combat the optional rule is unavailable until the owner rules on what ends an out-of-combat encounter.

### FP-RD-012 — engineering follow-up progress
Resist Force / Valor conditional bonuses remain reminder-gated effects (no automatic defense math). New table-facing pathway: when a Force power is activated against a target, the Force power card lists the target's applicable conditional defense bonuses (Resist Force vs any Force power; Valor vs mind-affecting/fear, or all Will-targeting effects when its Force Point option was paid). Force power defense comparison is still adjudicated at the table (the executor has no automated target-defense comparison).

### Defects fixed during the game-night pass (engineering, no ruling needed)
- `ForceExecutor.executeForcePower` referenced an undefined `telekineticPowerRepeatAction`; every activation threw after rolling, spending and applying effects, then a runtime wrapper restored the power to ready (present on `main` too).
- Duplicate Force power selections in V2 progression shared ONE item object, so every copy received the last copy's identity (`countIndex`); each copy is now its own object.
- Rest proofs: honored only on a GM client and only with an explicit unit (GM services emit minutes).

## Decision A cutover (appended 2026-11-23; earlier entries preserved)

### FP-RD-015 — Vehicle Emergency Patch / Last Grasp: Force Point charge when the effect does not occur (new)
| Field | Value |
| --- | --- |
| Feature | `ThresholdEngine.attemptEmergencyPatch` (Force Point charged "regardless of outcome") and `ThresholdEngine.executeLastGrasp` |
| Source | Pre-existing engine behavior and comments; no printed page has been verified for either option in this pass |
| Confirmed | The engine has charged one Force Point on a failed Emergency Patch check since before the V2 cutover. That is an implementation fact, not rules authority. |
| Unresolved | (a) Whether a failed Mechanics check consumes the Force Point at all; (b) whether either option has a certified V2 `ability-option` contract (FP-RD-003). Until (b) is ruled, non-GM spends fail closed. |
| Options | None source-supported yet |
| Implementation | Both now pay via `ActorEngine.spendForcePoints` (`threshold:lastGrasp`, `threshold:emergencyPatch`) and finalize immediately, preserving the prior charge-regardless behavior without deciding it. A denial charges nothing and does not mark the patch used. Both APIs are `NOT_FOUND_STATIC` (no textual caller) and are retained, not deleted. |
| Recommended ruling | None |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FP-RD-015 — classification correction (appended 2026-11-23; original entry preserved above)
Independent review (PR #1171 comment, relayed) notes `enableLastGrasp` and `enableEmergencyPatch` are optional house rules in `scripts/houserules/houserule-settings.js` (both default off); no printed-SWSE source is established. The earlier wording "printed text" was wrong and is corrected in code. Reviewer-proposed policy (NOT adopted, owner-review item): an enabled Emergency Patch costs 1 FP to attempt; a failed check still consumes it; a software/authorization failure that prevents the attempt applies V2 receipt settlement. Open: whether an enabled house-rule setting plus a typed HOUSE_RULE contract may authorize use without per-activation GM adjudication (must not bypass FP-RD-003 or the V2 cap). Status `DEFERRED_RULES_REVIEW`; Resolution blank.

### FP-RD-015 — OWNER RULING RECORDED (original question and classification correction preserved above)
Resolution (project owner, 2026-11-23): Last Grasp and Emergency Patch are configurable **house rules**, not published SWSE abilities; no printed-page citation exists or may be invented. **Emergency Patch:** a failed Mechanics check consumes the Force Point (owner-adopted house-rule policy, not RAW). A software/authorization failure before a valid Mechanics attempt is compensated or reconciled by V2 exact receipt rules (denied spends charge nothing). **Authorization:** once the GM enables the setting, a reviewed house-rule-specific typed contract authorizes normal use without per-activation GM adjudication, while V2 transaction controls (round cap, eligible points, ownership, receipts) still apply. Implemented as `kind: 'house-rule'` contracts `threshold:lastGrasp` / `threshold:emergencyPatch` that re-read the live setting. Still unverified/untouched: Last Grasp timing/cap exceptions (contract uses `ability-defined` timing and no exception). Status: resolved for Emergency Patch charge policy and authorization model; Last Grasp timing remains `DEFERRED_RULES_REVIEW`.

### FP-RD-015 — provenance note and hardening (appended 2026-11-23; earlier entries preserved)
Provenance: the Emergency Patch charge policy was affirmed by the project owner directly in the session chat (Decision A review message, 2026-11-23: "A failed Mechanics check consumes the Force Point … record it explicitly as an owner-adopted house-rule policy, not a sourcebook requirement"; and "a reviewed house-rule-specific typed contract should authorize its normal use"). An independent GitHub review (#1171, comment 7106786373) asks that it be labeled provisional until directly ratified; it is retained here as **owner-adopted per the chat message above**, and the owner may correct this record. Not RAW; no printed-page source.
Hardening after that review (all offline-tested, NOT FOUNDRY_TESTED): Emergency Patch validates a finite Mechanics result and the vehicle's crewed engineer BEFORE payment; the payment is finalized only after the once-per-encounter flag lands, a rejected flag write that did not apply returns exactly that receipt, and one that did apply is finalized (replay cannot double-charge); Last Grasp requires the vehicle at 0 hull with this actor as its crewed pilot before payment (direct calls without a vehicle fail closed). The Mechanics result remains a caller-supplied number (no verified roll-event infrastructure was found); that trusted-caller boundary is an open engineering item. Last Grasp timing/cap exceptions remain `DEFERRED_RULES_REVIEW`.

### FP-RD-015 — status amended per owner message (appended 2026-11-23; earlier entries preserved)
The owner's latest chat review states the failed-check charge policy was a *recommendation* and directs: retain the behavior **provisionally** and mark the formal ruling **awaiting owner confirmation**. This entry supersedes the "OWNER RULING RECORDED" and "owner-adopted" wording above (history preserved). Status: `REVIEWER_RECOMMENDED / OWNER_CONFIRMATION_PENDING` for (a) Emergency Patch failed-check charge and (b) the house-rule typed-contract authorization model; implemented as provisional integration behavior. Last Grasp timing/cap exceptions: `DEFERRED_RULES_REVIEW`. Resolution: blank until the owner confirms. The three correctness gaps raised (finalize-before-flag, unvalidated check, unbound Last Grasp event) were fixed in `bbd37b986`.

## Phase 3N-PRQ.0C — prerequisite text vs structure candidates (appended 2026-11-26; earlier entries preserved)

Generated by `node tools/prq-corpus-census.mjs` (section `textStructureComparison` in `docs/audits/architecture-census/prq-0a-corpus-census.md`). Heuristic: ability minimums and BAB only, for the 96 feats and 327 talents that carry `prerequisitesStructured`. These are source-verification questions; **no data was changed** and no ruling is recommended.

### PRQ-SRC-001 — Burst Fire: structured Strength 13 vs production text "Proficient with Heavy Weapons"
| Field | Value |
| --- | --- |
| Domain / feature | Feat — Burst Fire (`packs/feats.db`) |
| Source | Printed page not verified in this pass |
| Evidence | Production `system.prerequisites` = "Proficient with Heavy Weapons"; `prerequisitesStructured` (source `canonical-csv`) = attribute Strength min 13 |
| Confirmed | The two representations disagree; the name-keyed authority text for this feat has not been compared here |
| Unresolved | Which representation matches the published feat, and whether the printed prerequisite lists both |
| Options | None source-supported yet |
| Implementation impact | Blocks compiling this feat into the generated prerequisite index (PRQ.1B); the runtime currently honors whichever path the checker reads |
| Recommended ruling | None |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### PRQ-SRC-002 — Triple Attack: text BAB +11 vs structured BAB 9
| Field | Value |
| --- | --- |
| Domain / feature | Feat — Triple Attack |
| Source | Printed page not verified in this pass |
| Evidence | Production text states Base Attack Bonus +11; `prerequisitesStructured` encodes BAB min 9 |
| Confirmed | The two representations disagree |
| Unresolved | Which value is the published prerequisite |
| Options | None source-supported yet |
| Implementation impact | Blocks the prerequisite index entry for this feat; also a possible live eligibility discrepancy |
| Recommended ruling | None |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### PRQ-SRC-003 — Power Blast: structured Dexterity 13 vs production text "None"
| Field | Value |
| --- | --- |
| Domain / feature | Feat — Power Blast |
| Source | Printed page not verified in this pass |
| Evidence | Production text = "None"; `prerequisitesStructured` encodes Dexterity min 13 |
| Confirmed | The two representations disagree |
| Unresolved | Whether the published feat has a Dexterity prerequisite |
| Options | None source-supported yet |
| Implementation impact | Blocks the prerequisite index entry for this feat |
| Recommended ruling | None |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### PRQ-SRC-004 — Text states a checkable minimum that the structured data omits (5 records)
Improved Bantha Rush (BAB +1), Whirlwind Attack (Intelligence 13), Great Cleave (Strength 13), Wookiee Grip (Strength 13) and the talent Squadron Tactics (Charisma 13) state a minimum in their production text while their `prerequisitesStructured` omits it. Whether the structure is incomplete (text correct) or the text carries an extra requirement needs the printed source. Status `DEFERRED_RULES_REVIEW`; recommended ruling none; decision authority project owner; resolution blank.

### PRQ-SRC-005 — Production prerequisite text vs the name-keyed feat/talent authority tables: content (not wording) differences (appended 2026-11-26; earlier entries preserved)
- **Decision ID:** PRQ-SRC-005. **Rules domain:** feat and talent prerequisites (Phase 3N-PRQ.0C).
- **Source:** `docs/audits/architecture-census/prq-0c-authority-vs-production.md` (generated by `node tools/prq-corpus-census.mjs --diff-out`): 15 substantive feat rows and 82 substantive talent rows where production text and `scripts/data/authority/{feat,talent}-prerequisite-authority.js` still differ after dropping punctuation, case, filler words and clause order. Printed book and page for each record is in the certified feat/talent provenance; the printed text is not in this repository.
- **Evidence (feats, paraphrased from the generated comparison):** Staggering Attack — one production record states a Base Attack Bonus +1 requirement, another the Sneak Attack / Rapid Shot / Rapid Strike alternatives (the two share a name key); the authority lists the alternatives only. Force Training — production adds "Trained in Use the Force" to Force Sensitivity. Acrobatic Dodge — production adds Dodge to Dexterity 13, Mobility, Skill Focus (Acrobatics). Superior Tech — "9th Character Level" vs "9th level". Recall — "Trained in at least one Knowledge skill" vs "Trained in Knowledge (Any)". Powerful Charge — wording only on the size clause, listed because the census could not prove equivalence. Tool Frenzy, Ion Shielding, Slammer, Instinctive Attack/Defense, Unleashed, Implant Training, Force Sensitivity — differ in phrasing ("Droid with …" vs "Droid, …", "Non-Droid" vs "Cannot be a Droid"); equivalence was not assumed.
- **Confirmed behavior:** none of these rows has been resolved against a printed page; neither table is treated as proof of identity or content. The structured production data is unchanged by this entry.
- **Unresolved question:** for each listed record, what the printed prerequisite is (the production text, the authority table, or something else). For the talent rows, the same question for each of the 82 substantive rows in the generated report.
- **Options (source-supported only):** production text correct; authority table correct; both incomplete. No evidence in-repo selects among them.
- **Recommended ruling:** none.
- **Implementation impact:** blocks compiling these records' prerequisites into the generated canonical prerequisite index (3N-PRQ.1B) as `compiled`; they stay `unresolved`/`source review required` and are never treated as eligible. No runtime behavior changes now.
- **Status:** `DEFERRED_RULES_REVIEW`. **Decision authority:** project owner. **Resolution:** (blank)

## Phase 3N-DC — half-level helper (appended 2026-11-27; earlier entries preserved)

### DC-RULE-001 — Block house rule: which half level does its attack bonus use?
- **Decision ID:** DC-RULE-001. **Rules domain:** house rule (Block mechanic). **Feature:** `scripts/houserules/houserule-block-mechanic.js` `executeBlock`, attack bonus = BAB + half level + ability modifier + weapon bonus + block penalty.
- **Source:** the project's own house-rule module; no printed source cited in the module.
- **Evidence (paraphrased):** the module added a "half level" from the pre-3N-DC ambiguous helper `getEffectiveHalfLevel` (heroic-based for characters, published total for statblock NPCs). Under the owner's 3N-DC level rules, skills use one-half character level and personal weapon damage uses one-half heroic level; an attack roll is neither.
- **Confirmed behavior:** nothing about this house rule's intended half level is documented.
- **Unresolved question:** should the Block attack bonus use one-half heroic level, one-half character level, or no half level.
- **Options (source-supported only):** none in the repository.
- **Recommended ruling:** none.
- **Implementation impact:** the deprecated `getEffectiveHalfLevel` stays solely for this caller (behavior unchanged) until ruled; every other caller was migrated to `getHalfCharacterLevel` (skills) / `getHalfHeroicLevel` (damage).
- **Status:** `DEFERRED_RULES_REVIEW`. **Decision authority:** project owner. **Resolution:** (blank)

### DC-RULE-001 — OWNER RULING RECORDED 2026-11-27 (original question above preserved)
- **Ruling:** the optional alternative Block house rule (`BlockMechanicalAlternative`; **not** the published Jedi Block talent) rolls a weapon attack using the authoritative attack calculation (BAB + applicable ability modifier + legitimate weapon/situational modifiers + the existing house-rule repeat-attempt penalty) and appends **no** half-level bonus (neither half heroic nor half character level). The published Jedi Block talent (Core Rulebook p.41: a reaction resolved with a Use the Force check, subject to its conditions and cumulative penalties) is unchanged and is a different mechanic. Eligibility, reaction rules and the configured cumulative penalty are unchanged.
- **Source:** Core Rulebook pp. 41 and 145. **RAW vs house rule:** the alternative Block is an optional house rule informed by the published attack formula; it is not claimed as RAW.
- **Implementation:** `houserule-block-mechanic.js` no longer adds a half level; the ambiguous `getEffectiveHalfLevel` helper has no callers and was removed. Tests: `tests/houserule-block-no-half-level.test.mjs` (heroic, multiclass, Nonheroic), `tests/derived-authority-semantic-guards.test.mjs`.
- **Status:** RESOLVED (owner ruling). **Resolution commit:** recorded in the tracker/ledger.

## Phase 3N-DC — owner rulings of 2026-11-27 (appended; earlier entries preserved)

### F-CMB-003 — Damage Threshold: OWNER RULING RECORDED
- **Sources:** Saga Edition Core Rulebook pp. 145–146 and 168–169. **Published RAW:** DT = Fortitude Defense (or the permitted substitute defense, e.g. Strength-based Fortitude for droids/nonliving creatures without Constitution) + size bonus; characters/creatures/droids: Fine–Medium +0, Large +5, Huge +10, Gargantuan +20, Colossal +50; vehicles use the vehicle size progression (Colossal frigate +100, cruiser +200, station +500). No heroic-level term under RAW (heroic level is already in a heroic character's Fortitude Defense). Published exceptions (Improved Damage Threshold +5, rules substituting another defense) stay effective. Challenge Level is not a RAW DT bonus.
- **Ruling:** DerivedCalculator's canonical DT is the single mechanical authority for character-scale actors; ThresholdEngine consumes it and no longer reconstructs the optional formula. Event-specific adjustments (stun-specific equipment bonuses, attack-specific threshold reductions) stay contextual and are never written into the actor's normal DT.
- **Optional house rule (not RAW):** `enableEnhancedMassiveDamage` + `modifyDamageThresholdFormula` (settings and saved configuration preserved, never auto-enabled): add the level modifier ONCE to the correctly calculated RAW DT — `fullLevel`: + heroic level; `halfLevel`: + floor(heroic level / 2). Size is not added a second time; published feat/talent modifiers are kept; the authoritative heroic level is used (zero heroic levels contribute 0, never total character level). The existing vehicle enhanced formula remains an isolated house-rule compatibility path (Fortitude + challenge level or half + vehicle size), unchanged and documented/tested.
- **Implementation:** the double size bonus in `derived-calculator.js` (enhanced branch) and the independent character formula in `ThresholdEngine.calculateDamageThreshold` are removed. Tests: `tests/damage-threshold-single-authority.test.mjs` (Medium/Large/Huge/Gargantuan/Colossal, Improved Damage Threshold, full/half-level house rule, both settings required, Nonheroic, derived-vs-applied agreement, contextual adjustments, vehicles). Failing-before confirmed (32 vs 27 for a Large heroic-6 actor under the full-level rule).
- **Status:** RESOLVED (owner ruling). **Not changed:** the published defense-substitution plumbing (`MetaResourceFeatResolver.getDamageThresholdRules`) and vehicle derived builders.

---

### F-CMB-007 — Double Attack / Triple Attack sequence authority — RESOLVED (owner ruling, 2026-11-27)
- **Domain:** combat (full-round multi-attack). **Source:** Saga Edition Core Rulebook pp. 84, 89, 154–155.
- **Ruling (RAW):** Double Attack is a full-round action making two attacks at a base −5; Triple Attack requires Double Attack and Triple Attack for the weapon, makes three attacks at a base −10 (cumulative, not −5 plus −10); source-supported penalty reductions apply.
- **Original question (preserved):** two independent attack-plan generators existed — `buildFullAttackSequence` and a fallback plan (in `combat-feature-handlers.js` and again in `combat-ui-behavior-hotfix.js`) that rebuilt a legal −5/−10 sequence whenever the authority refused it for a non-entitlement reason (e.g. weapon-form firing constraints).
- **Resolution / implementation:** `buildFullAttackSequence` is the sole sequence calculator. Both fallback generators and the hotfix's duplicate Double/Triple click route are removed; the legacy action bridge → `executeCombatFeatureMultiattack` is the single UI route. Charge-combination prohibition (`multiAttackChargeViolation`) unchanged.
- **Tests:** `tests/multiattack-single-sequence-authority.test.mjs` (two at −5, three at −10, scoped feat eligibility, Triple requires Double, missing feat, prohibited weapon form refused by the executor — failing before the change, no fallback/duplicate route in source).
- **Status:** RESOLVED; IMPLEMENTED, OFFLINE_TESTED; not FOUNDRY_TESTED.

---

### F-NPC-003 — Follower defenses — RESOLVED (owner ruling, 2026-11-27)
- **Domain:** NPC followers. **Source:** Clone Wars Campaign Guide pp. 32–34; Core Rulebook pp. 145–146.
- **Ruling (RAW):** follower defense = 10 + owner's heroic level + relevant ability modifier (Reflex DEX; Fortitude CON for living, STR for droid/nonliving; Will WIS) + legal bonuses. Templates: +2 Fortitude (aggressive), +2 Reflex (defensive), +2 Will (utility). Armor affects Reflex under the nonstacking rule (the higher of the armor bonus and the owner's heroic-level contribution). No Nonheroic class benefits; no generic max(STR, CON).
- **Original question (preserved):** a monkey-patched wrapper re-computed follower defenses after `DefenseCalculator.calculate` (forced CON for Fortitude even for droids, re-derived totals), a second authority for the same numbers.
- **Implementation:** `DefenseCalculator.calculate` is the only authority (owner-level lookup incl. owner flag fallback, class save bonuses 0 for followers, template bonus via `scripts/domain/followers/follower-defense-rules.js`, follower armor = max(level, armor)). Wrapper removed; the sheet helper re-exports the shared template rule.
- **Tests:** `tests/follower-defense-single-authority.test.mjs` (organic and droid, unequal STR/CON, three templates, ability mods, armor below/above level, owner advancement, Nonheroic class, single-result, wrapper retired).
- **Status:** RESOLVED; IMPLEMENTED, OFFLINE_TESTED; FOUNDRY_ACCEPTANCE_PENDING (follower sheet vs rolls).

## Phase 3N-DC — independent calculator audit items needing rulings (appended 2026-11-27; status DEFERRED_RULES_REVIEW)

Source of these entries: the owner-supplied "Independent Mechanical Calculator Audit" (commit 4b840a5). The implementer has no rulebook text and has not verified the page citations; no interpretation is chosen and **no recommended ruling** is given.

### DC-A02 — Heuristic-processor droids and untrained skills
- **Domain:** droids / skills. **Feature:** derived `canUseUntrained` for droids (`derived-calculator.js` droid untrained restriction). **Source (per audit):** Core Rulebook pp. 187, 190.
- **Confirmed in code:** the four-skill untrained restriction is applied to every untrained droid without reading the installed processor.
- **Unresolved question:** exact published untrained-use rule for heuristic vs basic processors, and how processor type is recorded on droid actors (data shape not established by a source).
- **Implementation impact:** droid `canUseUntrained` derivation blocked. **Status:** DEFERRED_RULES_REVIEW. **Decision authority:** project owner. **Resolution:** (blank)

### DC-A03 — Nonheroic Force Point maximum and Second Wind eligibility
- **Domain:** resources. **Feature:** `force-points-service.js` maximum; `SecondWindRules.js` heroic eligibility (`actor.type === 'character'`). **Source (per audit):** Core Rulebook pp. 146, 277.
- **Confirmed in code:** both treat any positive total level / any `character` actor as eligible without checking heroic level.
- **Unresolved question:** the exact published Nonheroic Force Point / Second Wind exceptions and whether any house-rule allowance applies.
- **Implementation impact:** eligibility predicates blocked. **Status:** DEFERRED_RULES_REVIEW. **Resolution:** (blank)

### DC-A05 — Skill Focus house-rule variants (scaled / delayed)
- **Domain:** skills (house rule, default off). **Feature:** `skillFocusVariant`, `skillFocusActivationLevel`. **Source:** project house-rule manifest (no published source).
- **Confirmed in code:** the derived skill pass always uses +5; the variant logic exists only in `HouseRuleMechanics.getSkillFocusBonus`, in a module no runtime entry point imports, so the variants are inert today.
- **Unresolved question:** which level "½ Level" means (character vs heroic; rounding) and whether delayed activation compares character or heroic level.
- **Implementation impact:** wiring variants into the derived pass blocked. RAW +5 is unchanged. **Status:** DEFERRED_RULES_REVIEW. **Resolution:** (blank)

## Phase 3N-PRG — mannequin Stages A-C (appended 2026-11-27; earlier entries preserved)

Discovered while building the parity harness (`tests/prg-mannequin-parity-stage-c.test.mjs`). The mannequin introduces no rule: it mirrors the existing finalizer + `hp-accounting` behavior exactly, so a ruling here changes those authorities and the mannequin follows. The implementer has no rulebook text; no interpretation is chosen.

### PRG-RD-001 — Current HP when an HP-affecting feat raises maximum HP in the same progression transaction

| Field | |
|---|---|
| Rules domain | Hit points (character creation / level-up) |
| Feature | Toughness (and any feat with `abilityMeta.resourceRules.hitPoints`) acquired during chargen or level-up |
| Source | Core Rulebook, Toughness feat and starting hit points (character creation). Page not verified by the implementer (no rulebook text available). |
| Evidence | The finalizer's chargen plan sets `system.hp.value = system.hp.max = starting HP` (class base + CON modifier). The hp-recompute hooks then run `ActorEngine.recomputeHP`, whose planner (`hp-accounting.js#planHpRecompute`) adds the feat bonus to `system.hp.max` only. Offline result for a Level 1 Soldier (CON 13) taking Toughness: current 31 / maximum 32. At level-up the same path raises the maximum by the HP gain plus the feat delta while current HP follows `levelUpHpRecoveryMode` (default `none`). |
| Confirmed behavior | Maximum HP is additive and history-preserving (existing owner decision recorded in `hp-accounting.js`). Current HP is never raised by the recompute. |
| Unresolved question | Whether a character who gains maximum HP from a feat taken during character creation (or level-up) should also gain current HP, i.e. whether a newly created character starts at its full maximum including the feat bonus. |
| Options | None supplied from a source by the implementer. |
| Recommended ruling | None |
| Implementation impact | `hp-accounting.js` / `ActorEngine.recomputeHP` (current-HP write) and the finalizer's chargen HP block; the mannequin's `currentHp` projection follows whichever is ruled. Not blocking Stages A-C. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## Transaction & Progression SSOT addendum — published-rule questions (appended 2026-11-27; status DEFERRED_RULES_REVIEW)

### TPS-RD-001 — Droid construction allowance, restricted/expiring grants, class/talent credit timing
- **Domain:** progression economy. **Features:** droid construction credits; starting-class credits; Wealth talent credits; Wealth timing/availability. **Source:** the owner addendum gives illustrative amounts only and says the exact SWSE sourcebook rules must be verified; no printed page is established here.
- **Confirmed (code):** the allowance is a setting-backed single pool (`ProgressionRules.getDroidConstructionCredits`); grants carry only display labels; no restriction/expiry exists in code.
- **Unresolved:** the printed amounts, which purchases a droid allowance may fund, whether unspent allowance expires or becomes usable credits, and when Wealth/class credits are available relative to the droid-building step.
- **Options:** none source-supported yet. **Recommended ruling:** none.
- **Implementation impact:** the provisional-ledger mechanism is built rule-neutral (grant attributes are supplied by callers); wiring concrete restricted/expiring grants for droid construction, and any change to current amounts, is blocked on this ruling. **Status:** `DEFERRED_RULES_REVIEW`. **Decision authority:** project owner. **Resolution:** (blank)

### TPS-RD-001 — source evidence recorded 2026-11-27 (original question above preserved; status remains DEFERRED_RULES_REVIEW until the owner approves a mapping)
Evidence supplied by the project owner from the uploaded rulebooks (page numbers as supplied; the implementer has no rulebook text and has not independently verified them):
| Creation method | Published rule (paraphrased) | Source as supplied |
| --- | --- | --- |
| Custom droid | Up to 1,000 credits may be spent on additional locomotion systems, appendages and accessories; the unspent allowance is lost; normal class starting credits are granted separately | Core Rulebook p. 186 |
| Standard droid model | The model's final cost may not exceed 5,000 credits; an unspent budget is not retained; class starting credits are separate | Core Rulebook p. 187 |
| Stock droid chassis | Starting credits come from the character's class and may buy droid systems, weapons and other equipment; no separate 1,000-credit allowance is specified for this method | Scavenger's Guide to Droids p. 10 |
| Wealth talent | Grants 5,000 credits × Noble class level whenever the character gains a level, including the level at which Wealth is taken; the credits are freely spendable; their stated location affects when they are accessible | Core Rulebook p. 44 |
- **Confirmed distinction (as supplied):** a construction allowance (custom droid), a model cost cap (standard model) and ordinary class/Wealth credits are three different mechanisms and are not one universal droid credit pool. The 5,000 standard-model figure is a cap on the model, not a transferable wallet grant.
- **Still unresolved (owner):** (a) the mapping of each creation method onto ledger grants and eligible categories; (b) how credits with a stated accessible location are presented and when they become spendable; (c) any optional house rule overriding the published construction methods. The ledger carries a restricted persistent remainder as `retainedRestricted` and never converts it to liquid credits; whether any carry-over is allowed is part of (a).
- **Implementation impact:** no droid/Wealth grant mapping is implemented. **Recommended ruling:** none. **Status:** `DEFERRED_RULES_REVIEW`. **Resolution:** (blank)

---

## WEALTH-RD-001 — Wealth talent payout: RAW default plus optional Expanded Wealth — OWNER-APPROVED HOUSE RULE (2026-11-27; RESOLVED, not pending)
- **Domain:** progression economy / talents. **Feature:** Wealth talent credit payout. **Decision authority:** project owner (approved in the directive "Wealth Talent Rules Decision and Continued SSOT Integration"). **Status:** `RESOLVED` — IMPLEMENTED, OFFLINE_TESTED; FOUNDRY_ACCEPTANCE_PENDING.
- **Sourcebook (as supplied by the owner):** Saga Edition Core Rulebook p. 44 — whenever a character with Wealth gains a character level (including the level at which Wealth is acquired) it receives 5,000 credits × its Noble class levels.
- **Mode A — RAW (DEFAULT, setting value `noble-levels`):** 5,000 × total **Noble** class levels only. Another class's level still triggers Wealth but does not raise the multiplier (Noble 3 gaining Noble → 20,000; gaining Soldier → 15,000; gaining a prestige level → 15,000; Wealth with no Noble levels → 0).
- **Mode B — Expanded Wealth (OPTIONAL HOUSE RULE, `lineage-levels`):** 5,000 × total levels in **Lineage-eligible classes** (the existing implementation's mapping: classes whose talent trees include Lineage, plus Noble and Corporate Agent by name). Total character level is never substituted for eligible class levels. Behaviorally equivalent to the previous implementation (tests pin it).
- **Setting:** `wealthPayoutMode` (world scope, registered with the other house rules, manifest, GM house-rules surface and legacy house-rules app; read only through `ProgressionRules.getWealthPayoutMode()` → `HouseRuleService`). Missing, empty, legacy or unknown values resolve to RAW.
- **Architectural authority:** `ProgressionEconomyPlanBuilder` is the single Wealth calculation (`computeChargenWealthGrant`, `computeLevelupWealthGrant`); the chargen grant is summed through the provisional ledger (grant `chargen:wealth-talent`, `ruleRef: wealth-payout:<mode>:levels=<n>`); the summary previews and the finalizer call the builder and carry no multiplier of their own. Eligibility to ACQUIRE the Wealth talent is unrelated to the class levels counted for the payout.
- **Existing-actor preservation:** switching the setting never recomputes or rewrites history or wallets. New grants use the mode in force when they are awarded and record it (`system.progression`-adjacent history `flags.swse.progressionHistory['swse.talent.wealth']`: `lastMode`, `lastClassLevelBasis`, and an append-only-per-level `grantLog` of `{characterLevel, mode, classLevelBasis, credits, source}`; existing `characterLevelsGranted`/`levelsGranted` duplicate protection is unchanged). Past grants with no recorded mode are left as they are; the system does not invent a historical mode.
- **Regression requirements (all in `tests/wealth-payout-mode.test.mjs`, plus `progression-wealth-single-calculation`, `progression-credit-grants-ledger`):** Noble gaining Noble; Noble→Soldier; Noble→Lineage-eligible prestige; Wealth with no Noble levels; multiple eligible classes and non-eligible classes under Expanded; Wealth acquired during chargen; preview/builder parity in both modes; mode switching without wallet or history rewrite; no duplicate grant on replay; RAW when the setting is absent; provenance for both modes. Failing-before: `ProgressionRules.getWealthPayoutMode` did not exist.
- **Not decided by this ruling (kept open):** TPS-RD-001's droid construction allowance/model-cap questions and the timing/location restrictions on access to Wealth credits.
- **Clarification question (not a reopening of this ruling): WEALTH-Q1.** Higher-level character creation keeps the existing single payout evaluation (multiplier at the starting level × 5,000). Whether creation at level N should instead award the per-level payout for every level gained (cumulative) is not stated in the ruling and is not changed here. Owner to confirm if desired.

### DC-A06-RATE — rate-only BAB estimates disagree across implementations (recorded 2026-11-28; `BLOCKED_PENDING_OWNER_DECISION` only if a rate-only class is ever added)
- **Domain:** BAB (data/engine consistency). **Evidence (code):** when a class has no exact `levelProgression` table, `BABCalculator._estimateBabFromProgression` treats `slow` as ×0.75, whereas `ActorPrerequisiteSnapshot`, `PrerequisiteChecker` (class-state BAB) and `class-suggestion-utilities` treat `slow`/`poor`/`low` as ×0.5 (and fall back to a Jedi/Soldier name table). **Impact today: none** — all 37 shipped classes carry an exact per-level BAB table and only the `medium`/`fast` rates occur (pinned by `tests/class-bab-table-completeness.test.mjs`).
- **Unresolved question:** which multiplier (if any) is authoritative for a hypothetical rate-only `slow` class. This is a published-progression question, not decided here. **Options:** none source-supported (no shipped class uses it). **Recommended ruling:** none.
- **Handling:** a class added without an exact table fails the completeness test; no estimate is blessed. Consolidating the four copies onto one synchronous `BABCalculator` read remains technical follow-up (PRG/PRQ debt). **Status:** informational; **Decision authority:** project owner; **Resolution:** (blank).

---

## Audit-surfaced rules questions entered in the register (appended 2026-11-28, closes F-X-005)

Source: `docs/audits/architecture-census/rules-questions-for-register.md` (generated at `f734b4d`). **Recording only: nothing here is decided, no ruling is recommended.** Each stub is `DEFERRED_RULES_REVIEW` unless an owner ruling already in this register resolved it (marked). Decision authority: project owner. Resolution: (blank unless marked).

### AUD-RQ-01 — abilities-effects: F-ABL-005
- **Question (as recorded by the domain contract):** DerivedOverrideEngine computes HALF_LEVEL and ability mod independently of actor-core helpers — _getHalfLevel uses floor(system.level/2); level-split provides getHeroicHalfLevel/getEffectiveHalfLevel. _getAbilityMod recomputes from attributes as fallback. HALF_LEVEL is referenced only by orphan phase-3-feat-definitions.js and the contract, so no live feature uses it.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-02 — combat: deferredRules (ref none found — new entry required (DEFERRED_RULES_REVIEW))
- **Question (as recorded by the domain contract):** House-rule (enhanced massive damage) damage-threshold formula: DerivedCalculator adds size twice and keeps feat/Will-base/flat adjustments; ThresholdEngine uses fort+level+size only. Which is intended?
- **Status:** `RESOLVED`. Resolution: owner ruling F-CMB-003 (2026-11-27): DerivedCalculator is the single DT authority; the optional enhanced rule adds the level term once.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-03 — combat: deferredRules (ref none (UNVERIFIED, report only))
- **Question (as recorded by the domain contract):** Whether poison damage must be excluded from the half-heroic-level bonus (not in ELEMENTAL_HALF_LEVEL_EXCLUSION_KEYS); not traced
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-04 — combat: F-CMB-003
- **Question (as recorded by the domain contract):** House-rule damage threshold computed independently by DerivedCalculator and ThresholdEngine with different formulas — RAW mode: ThresholdEngine reads system.derived.damageThreshold (single authority). With enableEnhancedMassiveDamage+modifyDamageThresholdFormula, DerivedCalculator stores base(incl. size, feat Will-base, flat/modifier adjustments)+level+size again, while ThresholdEngine.calculateDamageThreshold (used by evaluateThreshold on the live ActorEngine.applyDamage path) returns fort+leve
- **Status:** `RESOLVED`. Resolution: owner ruling F-CMB-003 (2026-11-27): DerivedCalculator is the single DT authority; the optional enhanced rule adds the level term once.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-05 — customization: deferredRules (ref none found — candidate DEFERRED_RULES_REVIEW)
- **Question (as recorded by the domain contract):** Whether removing an item upgrade refunds credits (droid removal refunds resale; item removal does not)
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-06 — customization: F-CUS-002
- **Question (as recorded by the domain contract):** Two live installed-upgrade representations; inconsistent removal refunds — UpgradeService writes system.installedUpgrades (paid via TE; removal writes without refund); workbench writes flags.swse.*Upgrades/gearMods and flags.foundryvtt-swse.customization via TE. Readers of one do not see the other (TX-02, still open). Droid removal refunds resale through DroidCustomizationEngine.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-07 — droids: deferredRules (ref none (new; to be registered by owner))
- **Question (as recorded by the domain contract):** Whether a constructed droid requires an Armor component and at least one appendage for readiness (code paths disagree)
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-08 — droids: deferredRules (ref docs/audits/droids/droid-component-mechanical-certification-closeout.md)
- **Question (as recorded by the domain contract):** 23 component source HOLDs
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-09 — droids: F-DRD-001
- **Question (as recorded by the domain contract):** Two droid readiness validators disagree on armor — DroidValidationEngine (sheet readiness and issues list) requires locomotion, >=1 appendage, processor and armor; the chargen droid builder requires locomotion, processor, >=1 appendage and resolved quotes but not armor; reconciliation notes the Store path does not require armor. A droid built legally in chargen/store shows 'not ready' on its sheet.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-10 — feats: deferredRules (ref NONE — new entry required (owner))
- **Question (as recorded by the domain contract):** Confident Success (Rebellion Era Campaign Guide p.31): is "FP gained upon reaching current level" the same as the system FP maximum? Second cap not enforced.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-11 — feats: deferredRules (ref NONE — owner decision; may not be a rules question)
- **Question (as recorded by the domain contract):** Meaning of a feat "per day" limit in a VTT (campaign day vs real-world day) for skill-feat daily uses
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-12 — feats: F-FEA-007
- **Question (as recorded by the domain contract):** Skill-feat daily uses keyed on real-world UTC date — todayKey() = new Date().toISOString().slice(0,10); Force Point receipts record game.time.worldTime for once-per-day contracts (actor-engine.js spendForcePoints). Two incompatible "day" clocks. Note the module register function is never called, so only directly imported helpers run.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-13 — feats: F-FEA-008
- **Question (as recorded by the domain contract):** Confident Success: second published cap not enforced; counter write not atomic — Canonical text: no more than 3 FP per level and cannot have more FP than gained upon reaching current level; canonical automation note says "Needs ... both Force Point caps". Code enforces maxPerLevel (default 3 when rule missing) and relies on ActorEngine.gainForcePoints max cap; capToLevelStartMax is written by the hook but never read.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-14 — force: deferredRules (ref NONE — new entry required (owner))
- **Question (as recorded by the domain contract):** Whether the base-6/7 Force Point base persists after a prestige class is removed
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-15 — force: F-FRC-009
- **Question (as recorded by the domain contract):** scripts/data/force-points.js: write-in-calculation functions with no callers; stale header — The 6 A-02 probe hits are un-awaited actor.setFlag calls inside getForcePointBase / hasPrestigeForcePointBonus (mutation inside a calculation, A-08), reachable only from calculateMaxForcePoints, updateActorForcePoints, initializeActorForcePoints and debug helpers, none of which has a caller. The live export is calculateMaxForcePointsForBuildPlan (read-only). Consequently the persistent prestige markers t
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-16 — npc-followers: deferredRules (ref none (new; owner to register))
- **Question (as recorded by the domain contract):** Ability modifier for follower Fortitude Defense (hotfix uses CON, NPC sheet display uses max(STR, CON))
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-17 — npc-followers: deferredRules (ref none (new; owner to register))
- **Question (as recorded by the domain contract):** Fidelity of MinionManager.MINION_TALENTS paraphrases to printed talents (no source/page)
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-18 — npc-followers: F-NPC-002
- **Question (as recorded by the domain contract):** Minion modules write owner/minion flags directly from a createItem hook; minion talent flags are write-only uncited rule text — MinionManager.applyTalent/removeTalent/_removeStaleFlags call owner.setFlag / minion.setFlag / unsetFlag directly (8 sites), triggered from the follower createItem/deleteItem hooks. The written flags (minionTacticalAbilities, minionTalentRegistry, minionTalentBenefits) have no reader outside the module. MINION_TALENTS holds hand-written rule paraphrases (e.g. Bodyguard
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-19 — npc-followers: F-NPC-003
- **Question (as recorded by the domain contract):** Three follower defense computations disagree; one installed by monkey-patching DefenseCalculator — The hotfix wraps DefenseCalculator.calculate for followers and rebuilds Fortitude with CON; the NPC sheet helper independently computes Fortitude as 10 + level + max(STR, CON) for display; the deriver applies template bonuses. A follower with STR > CON can show a different Fortitude than the one used by derived/rolls.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-20 — progression: deferredRules (ref none (new entry required))
- **Question (as recorded by the domain contract):** Hard-coded fallback starting credits by class when content lacks a value
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-21 — progression: deferredRules (ref RECON-001..RECON-007)
- **Question (as recorded by the domain contract):** Talent/feat/ability/skill entitlement cadence for multiclass, droid, Nonheroic, house rules
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-22 — progression: F-PRG-009
- **Question (as recorded by the domain contract):** Telekinetic Savant/Prodigy text and slot rule hard-coded in a runtime patch, diverging from canonical reference text — The patch replaces picker description/benefit/prerequisite text for two talents with in-code strings and filters the ForcePowerStep Prodigy resolution (suppressProdigyOnlyRetroactiveSlot). The in-code Prodigy text says the extra power must have the [Telekinetic] descriptor and adds a Wisdom-increase clause; the canonical reference (FUCG p.88) says it must be one of the powers af
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-23 — progression: F-PRG-019
- **Question (as recorded by the domain contract):** Hard-coded fallback starting credits by class — When neither content authority nor class/background records yield credits, a fixed table (soldier/scout/scoundrel 3000, jedi/force_adept 1200, noble 4800) is used - a default for missing published data (CLAUDE.md §3).
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-24 — rolls: deferredRules (ref none yet - to be registered by owner (DEFERRED_RULES_REVIEW))
- **Question (as recorded by the domain contract):** Custom skill bonus uses half of system.level (custom-skill-roller.js:35) while derived skills use actor-core level-split helpers; aligning changes results for multiclass/nonheroic actors
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-25 — rolls: F-ROL-001
- **Question (as recorded by the domain contract):** Local skill-total formulas in the rolls domain — getSkillTotal returns a locally rebuilt component total (ability + half level + trained + focus + misc) for useTheForce, and otherwise prefers derived totals with a component fallback. calculateCustomSkillBonus computes ability + 5 trained + 5 focus + floor(system.level/2) + misc. skills.calculateSkillModifier (exported, no importer) omits half level entirely. The derived skill pipeline (actor-core/ABL) is the authority for normal skills.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-26 — talents: deferredRules (ref FP-RD-001..FP-RD-013)
- **Question (as recorded by the domain contract):** Contracted Force Point talent uses
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-27 — vehicles: deferredRules (ref V-P6C-21)
- **Question (as recorded by the domain contract):** Stock launcher printed Payload as canonical ammunition pool
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-28 — vehicles: deferredRules (ref V-P5-03)
- **Question (as recorded by the domain contract):** Non-starship vehicles
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-29 — vehicles: deferredRules (ref V-P5-04)
- **Question (as recorded by the domain contract):** Derived statistics depending on crew quality
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-30 — vehicles: deferredRules (ref none (new; owner to register if a rules question))
- **Question (as recorded by the domain contract):** Whether a maneuver may be marked spent without the Pilot activation check (vehicle sheet path) — owner/rules question raised by F-VEH-003, not registered
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.

### AUD-RQ-31 — vehicles: F-VEH-003
- **Question (as recorded by the domain contract):** Two spend paths for starship maneuvers with different semantics — Vehicle sheet useManeuver writes system.discarded=true on the crew/vehicle item without a roll; the character sheet uses StarshipManeuverSuite.activateManeuver (Pilot activation check, then discarded). Regain on the vehicle sheet already delegates to the suite.
- **Status:** `DEFERRED_RULES_REVIEW`.
- **Options:** none source-supported in the audit. **Recommended ruling:** none.


## FP-RD-016 — Force power defense comparator when the certified definition does not state one (appended 2026-11-28; Force V2 resolver)

| Field | Value |
| --- | --- |
| Decision ID | FP-RD-016 |
| Rules domain | Force powers (attack against Reflex / Fortitude / Will) |
| Feature | `activation.check.defense` powers in the seven-book corpus (`data/force-v2/definitions.json`) |
| Source | Per power (printed pages in each definition's `source`); corpus principles: `mechanicalPrinciples` in the Core definitions file |
| Evidence | 28 Force powers are defense-gated. 9 carry an explicit printed comparator in `powerRules.defenseComparator`: Ballistakinesis [at-least], Combustion [at-least], Corruption [at-least], Force Blast [strictly-greater-than], Lightning Burst [at-least], Malacia [at-least], Morichro [at-least], Rend [at-least], Technometry [at-least]. Eight of those say "at-least" (check equals or exceeds the Defense); Force Blast (FUCG) says "strictly-greater-than". The remaining 19 state no comparator in the certified definition: Blind (Ref), Farseeing (Wil), Fear (Wil), Force Grip (For), Force Lightning (Ref), Force Scream (For), Force Slam (For), Force Whirlwind (For), Ionize (Ref), Memory Walk (Wil), Mind Shard (Wil), Mind Trick (Wil), Obscure (Wil), Plant Surge (For), Sever Force (Wil), Slow (For), Stagger (For), Thought Bomb (Wil), Wound (For). |
| Confirmed behavior | Where a comparator is stated the resolver (`scripts/engine/force/force-check-resolver.js`) applies it exactly, with printed target-size adjustments and Resist Force / Valor conditional bonuses. Force Blast equal-to-Reflex misses. |
| Unresolved question | Whether powers without a stated comparator use "equals or exceeds" or "exceeds". The corpus does not say, and the explicit entries disagree with each other (Force Blast is strict). |
| Options | (a) at-least for every unstated power (matches 8 of the 9 explicit entries); (b) strictly-greater for every unstated power; (c) per-power ruling after re-reading each printed entry. Only (c) is fully source-driven. |
| Recommended ruling | None. |
| Implementation impact | For the unstated powers the resolver returns `comparator-unspecified`: the chat card shows the check and the effective defense and says the GM adjudicates; no hit/miss is claimed and no effect is applied by the resolver. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank) |

### FP-RD-012 — progress (2026-11-28)
The executor now supplies the attack source: when the target holds a Resist Force / Valor bonus matching the power's defense, it is added to the effective defense in the comparison (`tests/force-executor-defense-resolution.test.mjs`). Damage / effect application is still not driven by the comparison.


## PZ-RD-001 … PZ-RD-008 — Pazaak match-lifecycle, ruleset-profile and card-policy questions (appended 2026-11-28; from the owner-supplied Pazaak reference and the repository comparison)

Source for all entries: the owner-supplied "Pazaak — Complete Rules and Implementation Reference" (research dated 2026-11-28), which cites the KOTOR I manual (Mini Games: Pazaak, printed pp. 34-35), the KOTOR II manual (printed p. 31), the KOTOR II StrategyWiki page and a contemporary Obsidian developer post. The reference itself states that there is no single edition-independent Pazaak ruleset and that this minigame is not an official SWSE d20 subsystem. Current behaviour below was verified in `scripts/games/games/pazaak/*`.

| Decision ID | Feature | Evidence (paraphrased) | Confirmed behavior | Unresolved question | Options (source-supported) | Implementation impact |
| --- | --- | --- | --- | --- | --- | --- |
| PZ-RD-001 | Who starts a set | KOTOR I: the human acts first every set. KOTOR II: the starter alternates by set number (manual-adjacent developer post, StrategyWiki). Legends prose sometimes says the set winner starts. | Current engine: a random high-card contest picks the first starter; the previous set's winner starts the next set; ties alternate. | Which starter policy the SWSE minigame uses. | (a) KOTOR I human-first; (b) KOTOR II alternate-by-set (ties consume a set slot); (c) keep the current contest + winner-starts as an explicit house profile. | `chooseNextFirstSeat`, `startNextSet`, the opening high-card contest. Not changed. |
| PZ-RD-002 | Opening deal | Reference: the active player draws one card when their own turn begins; no pre-dealt opening cards. | Current engine: both players receive an opening main card, then the starter draws another on their turn. | Whether to keep the pre-deal. | (a) remove the pre-deal; (b) keep it as a house profile. Changes bust odds and the value of acting first. | `startNextSet` opening-card events. Not changed. |
| PZ-RD-003 | Ruleset profiles | KOTOR I has no gold cards; KOTOR II has 1±2, Double, Tie Breaker, Flip 2&4, Flip 3&6. The reference recommends a KOTOR II default with a KOTOR I classic toggle (labelled a product recommendation, not canon). | One combined ruleset with every card; engine profile id `blackjack-20-repairable-bust`. | Whether to add edition profiles and which is default. | (a) KOTOR II default + KOTOR I classic; (b) single house ruleset. | Ruleset config, catalog filtering, lobby UI. Not changed. |
| PZ-RD-004 | Duplicate side cards and card ownership (previously PZ-08) | Reference: duplicate card types are allowed when the player owns separate copies; the side deck is selected from an owned collection; the starter collection is two each of +1..+5 (KOTOR I). | `validateSideDeck` requires 10 distinct catalog ids; every catalog card is selectable by every player; there is no collection. | Whether to adopt card-instance ownership with duplicates, and how a collection is acquired (store, rewards, GM grant). | (a) owned instances + duplicates, acquisition through the existing Store/item authority; (b) keep unique catalog selection. | `validateSideDeck`, deck builder UI, a new collection source. Not changed. This remains the PZ-08 owner decision; the reference supports (a) but a recommendation in a research document is not a ruling. |
| PZ-RD-005 | Tie Breaker when both players used one | The reference verifies only that a Tie Breaker wins a tied set when the opponent has stood; two competing Tie Breakers are unspecified. | Current engine: the later-played Tie Breaker wins; equal timing is a tie. | Precedence between two Tie Breakers. | (a) draw; (b) later played wins (current); (c) first played wins. | `comparePazaakSet`. Not changed; the current behaviour is a provisional implementation policy, not a verified rule. |
| PZ-RD-006 | Flip card with no matching positive card | Reference: a Flip converts the owner's own positive matching cards; whether a Flip with no target may be played only to occupy a board slot is not established. Board slots count toward the nine-card win. | Current engine refuses the play ("Flip requires a matching positive table card"). | Whether an ineffective Flip is legal. | (a) legal (occupies a slot); (b) illegal (current). | `canPlayPazaakSideCard`. Not changed. |
| PZ-RD-007 | Double: which card it targets after other effects | Reference: Double affects the last main-deck card dealt, not the board total; interaction with a later Flip/other mutation is unspecified. | Current engine doubles the last table card, which is normally the compulsory main draw. | Target identity when the table tail is not the latest main-deck card. | (a) latest main-deck card, stored explicitly; (b) last table card (current). | `applyPazaakSideCard` Double branch. Not changed. |
| PZ-RD-008 | Force-sensitive AI sees the next main card | Not a Pazaak rule; a SWSE addition. | Current AI may inspect the next main-deck card and adjust its decision (`forceIntuition`). | Whether this informational advantage is allowed outside an explicit house rule. | (a) remove; (b) keep as a labelled house rule. | `pazaak-ai.js` (`context.nextMainCard`). Not changed. |

For every entry: Recommended ruling: **none**. Status: `DEFERRED_RULES_REVIEW`. Decision authority: project owner. Resolution: (blank).

### Applied from the published rule text on 2026-11-28 (not deferred)
The following engine corrections follow directly from the printed rules the reference cites and the engine's own stated intent; they are recorded here so the owner can overrule them.
1. A finalized bust loses the set immediately (KOTOR I/II manuals): the un-busted opponent wins without taking further turns. Previously the opponent kept playing and a double bust was scored as a tie.
2. Nine cards on the board without busting win the set, checked before the exact-20 auto-stand (so a ninth card landing on 20 is also a full-board win). The reference lists "full board and 20 on the same action" as a low-confidence collision; the printed full-board rule does not carve out 20, so the rule text is applied.
3. A full board records its real total instead of an invented 20.
4. A locked side deck cannot be re-locked, and no lock is accepted after the match leaves setup.
Evidence: `tests/pazaak-set-resolution-rules.test.mjs` (fails against the previous engine, 6/6; passes 60/60 after).

### PZ-RD-002 — note (2026-11-28, second owner-supplied analysis)
A second owner-supplied analysis re-stated the recommendation to remove the opening pre-deal (each player drawing once when their own first turn begins). It confirms the main-deck draw distribution (values 1-10, four copies each, finite shuffled 40-card deck, no negative or special cards in the main deck) is correct and should be kept. It is a recommendation, not a ruling; the decision stays `DEFERRED_RULES_REVIEW` until the owner states which option applies. UI wording check: the Pazaak table already offers only End Turn and Stand (no "Hit" button), so no relabelling is needed.

## PZ-RD-009 — Main-deck exhaustion behaviour (appended 2026-11-28)

| Field | Value |
| --- | --- |
| Decision ID | PZ-RD-009 |
| Rules domain | Pazaak main deck |
| Feature | What happens when the 40-card draw pile is empty |
| Source | The Pazaak reference's own ledger: composition is verified, exhaustion/reshuffle timing is not (community reverse-engineering only). |
| Confirmed behavior | A fresh shuffled 40-card deck is built at the start of every set (`buildPazaakMainDeck`). A draw removes the top card, so odds shift as cards are used. |
| Current engine behaviour (verified) | `drawMainCard` on an EMPTY pile builds a brand-new shuffled 40-card deck, takes its top card and discards the other 39, so after exhaustion every draw is from a full deck (10% per value) rather than from a reshuffled remainder. Practically unreachable (two players, at most nine table cards each, per set). |
| Unresolved question | The intended exhaustion policy. |
| Options | (a) reshuffle the discard into a new draw pile; (b) build a fresh 40-card deck and keep it (rather than one card at a time); (c) keep the current behaviour. The reference supports none as verified. |
| Recommended ruling | None. |
| Implementation impact | `drawMainCard` in `pazaak-deck.js`. Not changed. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank) |


## Resolutions — Pazaak (project-owner rulings recorded 2026-11-29)
The original questions above are preserved unchanged; their status is superseded by the rulings below. Decision authority: project owner (explicit written approval in session, 2026-11-29).

| Decision ID | Ruling (owner) | Implemented in | Evidence |
| --- | --- | --- | --- |
| PZ-RD-002 — Opening deal | Remove the opening pre-deal for all matches. Each player receives their first main-deck card when their own turn begins. | `918ab8d7c` | `tests/pazaak-opening-sequence.test.mjs` (fails against the previous engine) |
| PZ-RD-001 — Starting player | Alternate the starting player between sets regardless of the previous winner; a tied set counts when determining the next starter. | `918ab8d7c` | same test: set 1 won by the starter, set 2 started by the opponent; set 2 won by the opponent, set 3 started by the human; tie advances the starter |
| Set 1 starter (added by the owner) | Solo PvE: the human starts. PvP: the starting seat is chosen at random with equal probability. No high-card contest. | `918ab8d7c` | same test: stubbed `Math.random` selects each seat; 600 real starts land near 50/50 |
| PZ-RD-003 — Rules profiles | One KOTOR II-inspired ruleset for now; no separate profiles. | no code (nothing introduced) | — |
| PZ-RD-009 — Deck exhaustion | An empty main deck is an invalid state under normal two-player rules. Do not silently generate a replacement deck or discard cards. Handle as an explicit error and investigate the inconsistency. Implemented separately. | `bfe1bd4af` | `tests/pazaak-deck-exhaustion.test.mjs` |

Implementation notes (engineering, no new rules):
- Removed `dealOpeningMainCardsForSet`, `determineOpeningFirstSeat` (the high-card contest), the `opening-main-card` / `opening-high-card` events, `comparePazaakInitiativeDraws` and the `openingDrawHistory` state. Set 1 emits a `starter-chosen` event stating the basis. `openingFirstSeatResolved` is kept as the "starter decided" flag.
- PZ-RD-009: `drawMainCard` throws `PazaakDeckExhaustedError` (code `PAZAAK_DECK_EXHAUSTED`) on an empty pile; `drawPazaakMainCardForState` adds match context (set, active seat, table counts, discard count). `submitAction` returns `{ ok: false, code, error, context }`, logs to the console and shows an error notification. The working state is a clone that is never persisted on this path, so the stored session is exactly as it was.
- Investigation of how the state could arise: a set rebuilds a full 40-card deck, each player holds at most nine table cards, so at most 18 draws occur per set and a valid match cannot reach 40. `tests/pazaak-deck-exhaustion.test.mjs` also asserts, through real play, that (cards left in the deck) + (main-deck cards on both tables) = 40 within every set. Reaching an empty deck therefore requires a corrupted or hand-edited session; no code path in the engine produces one. The error reports the context needed to trace such a session.

Still `DEFERRED_RULES_REVIEW` (unchanged by these rulings): PZ-RD-004 (duplicate cards / ownership, PZ-08), PZ-RD-005 (two Tie Breakers), PZ-RD-006 (Flip with no target), PZ-RD-007 (Double target identity), PZ-RD-008 (Force-sensitive AI next-card peek).


## HIN-RD-001 … HIN-RD-008 — Hintaro dice faces, ranking exactness and policy questions (appended 2026-11-29; from the owner-supplied Hintaro audit)

Source for all entries: the owner-supplied "Hintaro — Published Rules, Dice Mathematics, and SWSE Foundry V13 Audit" (2026-11-28), which cites Fantasy Flight Games, *Star Wars: Edge of the Empire — Fly Casual* (2015), printed pp. 87-88, cross-checked by the audit against two physical-edition rule sheets. The audit states that Hintaro is an FFG Edge of the Empire game, not a Saga Edition rule, so the SWSE implementation is a cross-system adaptation and that the audit approves no change. The IDs HIN-RD-001..008 were checked against this register: no collision. Current behaviour below was verified in `scripts/games/games/hintaro/hintaro-rules.js` (read-only; nothing changed).

| Decision ID | Feature | Evidence (paraphrased) | Confirmed behavior (current code) | Unresolved question | Options (source-supported) | Implementation impact |
| --- | --- | --- | --- | --- | --- | --- |
| HIN-RD-001 | Regular (player) die faces | Published model: two blank faces, Tukar, Tukar+Kulro, Kulro, Kulro+Kulro; each player rolls two such dice (0-4 symbols). | `REGULAR_FACES` is three Tukar and three Kulro; one die is produced by drawing two single symbols, so every player always has exactly four symbols (no blanks, no single or mixed faces). | Whether to adopt the printed six-face table. | (a) printed table; (b) keep the current adaptation as a labelled house rule. | `hintaro-rules.js` face table and `rollHintaroRegularDieSymbols`; AI reroll expectation (`hintaro-engine.js` ~376-396). Not changed. |
| HIN-RD-002 | Special Hintaro die faces | Published model: two blank, two Hin, two Taro, no combined face. | `HINTARO_FACES` has one blank, two Hin, two Taro and one combined Hin/Taro face. | Whether to remove the combined face. | (a) printed table; (b) keep as a house rule. | `HINTARO_FACES`. Not changed. |
| HIN-RD-003 | Ranked patterns are exact | The printed ranking table lists four results; any result not shown cannot win. | `evaluateHintaroRoll` ranks any remainder with `tukar >= 2` as Tukar Tukar and `kulro >= 2` as Kulro Kulro, so `T,T,K`, `T,K,K`, `T,T,T`, `T,T,T,T`, `K,K,K` all win. | Whether ranking uses exact final multisets only. | (a) exact multisets; (b) keep the permissive check as a house rule. | `evaluateHintaroRoll`. Not changed. |
| HIN-RD-004 | Casino dealer | Casino hintaron is generally the house dealer. | `casino` mode still makes a participating seat the hintaron. | Whether a non-competing dealer entity is supported. | (a) add one; (b) keep the participating seat. | Engine seat model. Not changed. |
| HIN-RD-005 | Wager policy details | The print rules fix no minimums, all-in handling or odd-credit split. | The engine has minimum bet/raise rules and carries an indivisible split remainder forward. | Whether to keep the current policy. | (a) keep and document; (b) choose another. | Engine betting and settlement. Not changed. |
| HIN-RD-006 | Talent / feat interaction | In the FFG rules Hintaro rolls are not skill checks; one FFG ability is an explicit exception. Nothing transfers automatically to Saga Edition. | No talent or Force Point modifies Hintaro dice. | Whether any SWSE ability may affect Hintaro dice. | none source-supported. | none. |
| HIN-RD-007 | Variants | The sources describe regional and simplified variants without a standard definition. | One symbolic ruleset only. | Whether variants are supported. | keep a single faithful ruleset first, variants only on request. | none. |
| HIN-RD-008 | Persisted live sessions | Not addressed by the source. | Saved sessions hold dice rolled under the current tables. | How in-flight sessions are handled if HIN-RD-001..003 change. | (a) finish old sessions under the old rules (version-gated); (b) migrate; never silently re-roll saved hands. | Session state version / migration. Not changed. |

Verified numerically (independent enumeration, 2026-11-29, no code changed): the audit's single-player pre-reroll tables reproduce exactly. Printed model: 216 cases, no rank 170 (78.70%), Kulro Kulro 32, Tukar Tukar 8, Quad Kulro 4, Tukar to Kulro 2. Current model: 96 cases, no rank 6 (6.25%), Tukar Tukar 42, Kulro Kulro 39, Tukar to Kulro 6, Quad Kulro 3. The two effects are separable: with the current dice but exact ranking, no rank would be 82.29%, so HIN-RD-001/002 and HIN-RD-003 can be ruled independently.

Also recorded, not rules decisions: the audit's HIN-RULE-13 (a GM-controlled AI seat is checked at the reroll but not at the betting step) is the Hintaro counterpart of the Pazaak `gmControlled` question and waits on the same owner answer; HIN-RULE-16 (socket-request seat ownership proof) is an authorization review that needs the Holonet relay inspected.

For every entry: Recommended ruling: **none**. Status: `DEFERRED_RULES_REVIEW`. Decision authority: project owner. Resolution: (blank).


## CT-RD-001 — Numeric penalty at the Helpless step of the condition track (appended 2026-11-29; found while reviewing F-CMB-006)

| Field | Value |
| --- | --- |
| Decision ID | CT-RD-001 |
| Rules domain | Condition track |
| Feature | The numeric penalty reported for condition step 5 (Helpless) |
| Source | The shared table `scripts/utils/condition-track-penalty.js` (header comment: Normal 0, -1, -2, -5, -10; the bottom step is the Helpless/unconscious STATE with no numeric penalty, its action-state effects handled separately) and `base-actor.js` ("Official SWSE: Normal(0), -1(1), -2(2), -5(3), -10(4), Helpless(5)"). |
| Confirmed behavior | Seven modules (defense calculator, base actor, combat utils, follower sheet parity, calc-conditions, schema adapters and, as of this change, the combat stats tooltip) read the shared table: step 5 = 0. |
| Unresolved question | `ConditionEngine.#getConditionPenalty` keeps its own table where step 5 = -999 ("effectively infinite"). That value is returned as `penalty` by `ConditionEngine.calculateConditionStep` and surfaced by `HouseRuleConditionTrack.getTrackPenalties` as the attack / AC / ability penalty. `scripts/core/constants.js` also holds a `CONDITION_PENALTIES` map with `helpless: -10` (no consumer found). Which value is intended for Helpless in the condition-engine / house-rule path? |
| Options | (a) 0 at Helpless everywhere (action state handled separately), matching the shared table; (b) keep -999 in the condition-engine path as a deliberate "cannot act" sentinel; (c) -10 as in the unused constants map. None is verified from a published source in the audit. |
| Recommended ruling | None. |
| Implementation impact | `ConditionEngine.#getConditionPenalty` and its `HouseRuleConditionTrack.getTrackPenalties` consumer. Not changed. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | (blank) |


## Resolutions — Hintaro (project-owner approval recorded 2026-11-29)
The original HIN-RD questions above are preserved unchanged; their status is superseded by this record. The owner approved "the Hintaro changes" proposed by the owner-supplied audit; this was applied to the three rules corrections the audit recommends. Decision authority: project owner.

| Decision ID | Ruling applied | Implemented in | Evidence |
| --- | --- | --- | --- |
| HIN-RD-001 — Regular die faces | Adopt the printed six-face table: two blank, Tukar, Tukar+Kulro, Kulro, Kulro+Kulro (0-2 symbols per die); each die is ONE face, two dice per player. | `4e0dfac8f` | `tests/hintaro-rules-primary-source.test.mjs` |
| HIN-RD-002 — Special die faces | Adopt the printed table: two blank, two Hin, two Taro; the combined Hin/Taro face is removed. | `4e0dfac8f` | same test |
| HIN-RD-003 — Exact ranking | Rank by exact final multisets only (T,T,K,K / K,K,K,K / T,T / K,K); anything else is No Rank. | `4e0dfac8f` | same test, including the audit's 216-case oracle (no rank 170, Kulro Kulro 32, Tukar Tukar 8, Quad Kulro 4, Tukar to Kulro 2) |

Implementation notes (engineering): the AI reroll expectation enumerates the six printed regular faces against the six special-die faces through the one rules evaluator (the invented four-face list is gone); blank dice display as "Blank" and still count as rolled; the player-facing rank help text now states exact patterns; the audit's "never silently re-roll saved hands" constraint holds (existing stored dice are never re-rolled and the evaluator reads any stored symbol set; only NEW rolls use the new faces and the corrected ranking applies when a round is evaluated).

Interpretation to confirm (the approval did not address it explicitly): HIN-RD-008, in-flight saved sessions. I applied the audit's minimal constraint above and did NOT add a version-gated legacy-ranking path. A round that was mid-play at upgrade time is therefore evaluated by the corrected exact ranking over its stored dice. If you prefer to finish old sessions under the old permissive ranking, say so and I will add a version gate.

Unchanged (the audit and the register entries say "keep current"): HIN-RD-004 casino dealer representation, HIN-RD-005 wager policy details, HIN-RD-006 no talent/Force Point effect on Hintaro dice, HIN-RD-007 single faithful ruleset (no variants). Their status stays `DEFERRED_RULES_REVIEW` only in the sense that no change was requested. Not addressed: the audit's HIN-RULE-05 (AI betting strategy), HIN-RULE-13 (GM-controlled AI at the betting step), HIN-RULE-16 (socket seat-ownership proof).


## Sabacc — two-ruleset task (opened 2026-11-29)

**Source-access blocker.** The ORSL v1.1 and WEG 1989 PDFs could not be fetched from this environment (HTTP 000, proxy). The owner-supplied audit paraphrases them, but a paraphrase is not a printed-page citation. Per CLAUDE.md, nothing below is implemented from memory, general lore, or another edition. Status of every item: `DEFERRED_RULES_REVIEW` (or source-blocked) until the owner supplies the page text or a ruling. Recommended ruling: none. Decision authority: Project owner. Resolution: (blank).

| Decision ID | Domain | Unresolved question | Source-supported options | Implementation impact |
| --- | --- | --- | --- | --- |
| SAB-RD-001 | Sabacc / variant | Which profile ids and labels are canonical, and is the existing `corellian-spike-holopad-wagered` profile frozen as a legacy house profile? | Keep legacy as-is and add `corellian-spike-orsl-v1.1` and `traditional-weg-1989` (task statement) | Ruleset registry; the legacy id is preserved untouched. |
| SAB-RD-002 | Sabacc / ORSL hand hierarchy and tiebreakers | Exact ORSL v1.1 hand chart, tiebreak order, jackpot eligibility — need printed pages | Not available without the PDF text | Corellian hand evaluator and showdown. |
| SAB-RD-003 | Sabacc / WEG 76-card deck | Special cards (Idiot/Queen of Air and Darkness/Endurance/Balance/Demise/Moderation/Evil One/Star, etc.), shift timing, hand calls, sudden demise, jackpot | Not available without the PDF text | Whole `traditional-weg-1989` profile. |
| SAB-RD-004 | Sabacc / discard pile vs Holopad market | Whether the legacy market house rule may coexist with a discard pile in the ORSL profile | Source-supported only | Corellian draw/discard flow. |
| SAB-RD-005 | Sabacc / hand-size cap | Legacy cap of 5 (house rule) versus printed rules | Needs printed rule | Hand limits per profile. |
| SAB-RD-006 | Sabacc / fold penalty and tie procedure | Printed procedure for folds and tied pots | Needs printed rule | Showdown and pot resolution. |
| SAB-RD-007 | Sabacc / Gambler integration | Whether talents/Gambler features modify Sabacc | Needs owner ruling | None (no integration exists). |
| SAB-RD-008 | Sabacc / finite deck exhaustion and spike conservation | What happens when the deck or spike-die supply runs out | Needs printed rule or ruling (SAB-CODE-003) | Draw and spike paths; not changed. |

**Established and implemented without a rules decision** (engine defects, ruleset-independent; commit `94e6b6e16`): SAB-CODE-001 a stand no longer closes the card round before every live seat has acted; SAB-CODE-002 action order starts at the seat after the dealer and the dealer rotates each hand; SAB-CODE-004 the combined ante is all-or-nothing. Evidence: `tests/sabacc-turn-order.test.mjs` (failing against the previous engine).


## Dejarik — rules decisions (opened 2026-11-29 from the owner-supplied Gameplay/AI/UX handoff)
No published source gives one complete Dejarik ruleset; the repository's two modes are a house adaptation (`holopad-skirmish`) and a classic-inspired partial adaptation (`classic-holochess`). Nothing below is implemented or changed. Recommended ruling: none. Decision authority: Project owner. Status of each: `DEFERRED_RULES_REVIEW`. Resolution: (blank). Code observations marked "seen" were verified in `dejarik-engine.js`/`dejarik-rules.js` in this session; the rest are from the handoff and are not yet re-verified.

| Decision ID | Question | Confirmed behaviour today | Implementation impact if ruled |
| --- | --- | --- | --- |
| DJ-RD-001 | Keep the 32-cell (4 rings x 8 rays, no centre) Skirmish board? | Board is 32 cells (handoff) | None if kept. |
| DJ-RD-002 | Which published source/version, if any, does Classic follow, or is it labelled "Classic-Inspired Holopad Adaptation"? | Label `classic-holochess`; no certified source | Labels, help text. |
| DJ-RD-003 | Classic board topology (e.g. 25-cell with centre) | Same 32-cell board as Skirmish (handoff) | Separate topology and renderer. |
| DJ-RD-004 | Classic action economy (label says two-action) | Seen: `move` and `attack` both call `endTurn()` immediately in both modes | Turn state machine, AI search. |
| DJ-RD-005 | Classic opposed-roll thresholds, equal-roll meaning, push/counter-push, blocked push | Margin-based lethal/push/counter (handoff) | Combat resolver, AI chance model. |
| DJ-RD-006 | Classic stats/abilities attribution and mode isolation | Partly shared catalogue (handoff) | Piece catalogue. |
| DJ-RD-007 | Draft: PvP second seat and solo-AI fairness | Seen: only the drafting seat may select; opponent team assigned by the engine (see also `DJ-PVP-DRAFT`) | Draft/deploy flow. |
| DJ-RD-008 | Mutual elimination outcome (draw?) | Seen: `winnerSeatId` returns null with zero living pieces, `endTurn` then simply passes the turn, so no terminal state is reached | Outcome resolver. |
| DJ-RD-009 | Stalemate/repetition/turn-limit/surrender | None defined | Terminal-state policy. |
| DJ-RD-010 | LOS geometry and the no-immediate-retreat duration | Range uses shortest-path distance and a single chosen path (handoff) | Rules, AI, highlights. |

**Engineering fix applied without a rules decision** (Dejarik AI loop, handoff T37): `processAi` ignored `applyAction`'s result. A rejected automated action is now not resubmitted; the AI falls back once to its own existing no-action response (`end-turn`), a GM-only `ai-fallback` event is recorded, and the loop stops if even that is refused. Evidence: `tests/dejarik-ai-rejected-action.test.mjs` (fails against the previous engine). Not changed: turn economy, combat, board, draft, drawn-match handling, AI search model, SVG/UX.


## Holopad games — owner-supplied proposed decision package (received 2026-11-29; NOT YET APPROVED)
The owner supplied a package of recommended rulings and wrote that they are "recommendations for your approval, not rulings issued on your behalf." No approval statement has been received, so every row below stays `DEFERRED_RULES_REVIEW`; nothing in it has been implemented. The original questions above are unchanged. Source claims in the package (ORSL v1.1 pp. 2 and 5; a later WEG-1989 reconstruction; Mike Kelly's Holochess rules) have not been read by this session (the hosts are blocked by the environment proxy), so they are SOURCE-unverified here; the package itself says the WEG reconstruction is not the 1989 original.

| ID | Proposed ruling (as supplied) | Notes for the decision |
| --- | --- | --- |
| DJ-RD-008 | Mutual elimination ends the match in a draw; AI stops; Rematch enabled; no winner-dependent payout. | Listed as ready for approval. |
| SAB-RD-001 | Approve `corellian-spike-orsl-v1.1` and `traditional-weg-1989`; freeze `corellian-spike-holopad-wagered` as legacy. | Ready for approval. |
| SAB-RD-002 | Adopt ORSL p.2 rules and the p.5 hierarchy; printed tie procedure; zero-total Sabacc pot. | Needs the page text transcribed and certified before implementation. |
| SAB-RD-003 | WEG 1989 as the Traditional target, developed from the later reconstruction; no certification until the original is checked. | Provisional only. |
| SAB-RD-004 | No Holopad Market in the ORSL profile; keep it in the legacy profile. | |
| SAB-RD-005 | Follow each printed ruleset's hand limits; Traditional must not inherit the 5-card cap. | The "Corellian reaches at most five cards" claim is unverified here. |
| SAB-RD-006 | ORSL 10-credit fold penalty to the hand pot (table-configurable); Traditional uses its own fold/bomb-out penalties; printed tie resolution. | |
| SAB-RD-007 | No Gambler/talent/Force Point effect on Sabacc. | |
| SAB-RD-008 | Card conservation mandatory; no replacement deck; if no legal draw exists and no printed recycle rule applies, stop the hand safely and report; dice unlimited. | |
| SAB-AI-010 | Remove biased simulated draws from `houseEdge`; keep `cheating` disabled until a GM-authorized mechanic is defined. | Ready for approval. |
| Sabacc AI bluffing | Bluffing allowed in every fairness mode. | |
| PZ-RD-004 | Duplicates via real side-card instances, limited by the player's collection; Practice may use a defined virtual collection. | |
| PZ-RD-005 | Two Tie Breakers with equal totals: the set is a draw. | Package marks this a house interpretation, not verified canon. |
| PZ-RD-006 | A Flip with no eligible card is legal, consumes the card and occupies a slot, with a warning first. | House interpretation. |
| PZ-RD-007 | Double targets the most recently dealt main-deck card, stored explicitly. | |
| PZ-RD-008 | Remove the Force-sensitive AI's next-card peek. | Ready for approval. |
| Pazaak AI C-F | Approve direction; review each checkpoint before authorizing. GM-controlled = fully manual. Droids allowed, not Force-sensitive by default. Thinking delay optional, 300-700 ms, presentation-only. | |
| HIN-RD-004 | Rotating participating hintaron by default; non-competing house dealer only as a labelled casino option. | |
| HIN-RD-005 | Keep current minimum wager and remainder policy; all-in only where side pots settle correctly, otherwise disallow partial calls. | Requires side-pot work if all-in is kept. |
| HIN-RD-006 | No talent/Force Point modifies Hintaro dice. | |
| HIN-RD-007 | One ruleset only for now. | |
| HIN-RD-008 | Version-gate: in-flight hands finish under the rules they started with; new sessions use the corrected rules; never re-roll saved results. | This replaces my earlier "no version gate" reading and needs explicit approval. |
| DJ-RD-001 | Keep the 32-cell Skirmish board. | |
| DJ-RD-002 | Classic = "Classic Holochess — Mike Kelly Adaptation", not marketed as canon. | |
| DJ-RD-003 | Separate Classic board of 25 spaces (12 outer, 12 middle, 1 centre); new SVG authorized. | |
| DJ-RD-004 | Classic: two consecutive actions of any mix, same or different pieces; Skirmish one action. | |
| DJ-RD-005 | Classic margin rules: >= +7 kills, +1..+6 pushes, 0..-6 counter-push, <= -7 counter-kill. | The earlier Dejarik audit stated community versions disagree (5 vs 7); the owner should confirm this source's numbers. |
| DJ-RD-006 | Classic uses the eight original creature ratings; Skirmish keeps its own profile; extra creatures Skirmish-only. | |
| DJ-RD-007 | Skirmish PvP: each human drafts; Classic: random 4/4 split of the eight creatures; solo Skirmish AI picks a strategic legal team. | Replaces the earlier `DJ-PVP-DRAFT` question for Skirmish. |
| DJ-RD-009 | Surrender; threefold repetition; no-progress draw after 20 full turns without damage/elimination; 100-turn hard limit (house rules). | |
| DJ-RD-010 | Classic: published adjacency movement/attacks. Skirmish ranged attacks need a valid unobstructed line (no bent shortest path); no-immediate-backtrack for the same piece's next move only, Skirmish only. | |
| Dejarik To-the-Death | Proposed addition: with one piece per side, both go to the centre and fight repeated contests until one survives. | New proposal, not previously registered. |
| CT-RD-001 | Defer to a dedicated SWSE sourcebook review; do not block the games. | |

Implementation policy proposed with the package: source-cited mechanics stay separate from explicit Holopad adaptations; every adopted ruling gets a deterministic regression test; offline test passes are not Foundry runtime certification.


## Resolution record — owner approval received 2026-11-29 ("Approved")
The owner approved the proposed package above as a whole (the package itself excepted WEG source certification). The original questions and the proposal table are preserved unchanged. Status per item as of this entry:
- **Implemented** (commits `3ccd419f4`, `31957e8a1`, `8eca93bfd`, `62727638c`; offline tests `tests/pazaak-approved-rulings.test.mjs`, `tests/sabacc-ai-correctness.test.mjs`, `tests/dejarik-draw-outcome.test.mjs`, `tests/hintaro-rules-version-gating.test.mjs`): PZ-RD-005, PZ-RD-006, PZ-RD-007, PZ-RD-008; SAB-AI-010 and Sabacc bluffing in every fairness mode; DJ-RD-008; HIN-RD-008 (per-round rules version; the Hintaro AI still estimates with the current faces even for a saved version-1 round, a known minor limitation).
- **Approved, no change needed** (matches current behaviour): HIN-RD-006, HIN-RD-007, DJ-RD-001, CT-RD-001 (deferred as proposed).
- **Approved, implementation pending:** SAB-RD-001/002/004/005/006/007/008 (blocked only by SAB-RD-009..016 below), SAB-RD-003 (provisional, WEG original not verified), PZ-RD-004, Pazaak AI phases C-F (each checkpoint to be reviewed before it is authorized), HIN-RD-004/005, DJ-RD-002..007 and DJ-RD-009/010 plus the To-the-Death rule.
- **New open points from the ORSL PDF**, now readable: SAB-RD-009..016 in `docs/games/sabacc-orsl-v1.1-rules-matrix.md`. SAB-RD-002's "adopt the p.5 hierarchy" is approved, but its reading (descending printed order, tie details) is not settled by the print; those mechanics stay `DEFERRED_RULES_REVIEW`.


## Sabacc ORSL open points SAB-RD-009..016 — owner-supplied proposed rulings (received 2026-11-29; NOT YET APPROVED)
The owner confirmed the committed ORSL matrix matches the PDF and supplied recommended rulings, stating they are "recommendations for your approval, not decisions I've recorded or authorized for implementation." No approval statement has been received, so all eight stay `DEFERRED_RULES_REVIEW` and the ORSL evaluator is not implemented.

| ID | Proposed ruling (as supplied) | Notes |
| --- | --- | --- |
| SAB-RD-009 | The 16 named hands rank highest to lowest in printed order (left column top to bottom, then right); named-hand rank takes precedence over the general ranking. | The print does not state this is descending; the proposal says it is a reasonable interpretation, not source-certified. |
| SAB-RD-010 | Use the hand's printed tiebreak first; where none is printed, apply the general ranking criteria; if still tied, the blind draw. | |
| SAB-RD-011 | "highest + sum" = sum of positive-valued cards; "highest + card" = highest single positive card; "positive sum" = a positive signed total beats a negative one at equal distance from zero; "highest + num." provisionally = the greater number of positive cards. | The last item is an explicit house ruling, not established by the text; document as project-authorized and give it specific tests. Flagged by the owner as the ruling most likely to produce subtle wrong outcomes. |
| SAB-RD-012 | Each tied player draws one unseen card from the remaining deck, revealed simultaneously; highest signed value wins; repeat while cards remain; if unresolved, split the pot equally, odd credit by dealer-relative turn order. | |
| SAB-RD-013 | Ordinary trades use the public discard pile; folded hands and Spike-doubles replacements go to a separate non-purchasable Junk pile; no recycling into the deck during the hand. | |
| SAB-RD-014 | Sabacc Pot only for a winning hand totalling exactly zero; Idiots' Array ineligible; a win by everyone else folding pays the ordinary Pot and the Sabacc Pot carries forward. | |
| SAB-RD-015 | Page 2 "ORSL Rules" is the exclusive gameplay authority for `corellian-spike-orsl-v1.1`; the other three variants stay separate. | |
| SAB-RD-016 | No all-in or side pots; a player unable to call must fold; reserve credits for the printed fold penalty; no negative balances; keep the approved safe-abort when the deck cannot complete a required operation. | |

Also recorded as a standing technical issue (no ruling needed): the Hintaro AI estimated a saved version-1 round with current-rules dice. Resolved in the commit that adds `tests/hintaro-ai-stamped-version.test.mjs`: the observation carries the round's stamped rules version and every AI estimate uses that version's faces and ranking.


## Resolution record — SAB-RD-009..016 approved by the project owner (2026-11-29: "I approve SAB-RD-009 through SAB-RD-016 using the latest recommendations")
The original questions and the proposal tables above are preserved unchanged. The approved rulings (latest recommendations, including the revised SAB-RD-011 definitions and the revised SAB-RD-016 policy). Source ambiguities are recorded as OWNER-APPROVED INTERPRETATIONS or HOUSE RULES, not printed mechanics.

| ID | Approved ruling | Nature |
| --- | --- | --- |
| SAB-RD-009 | The 16 named hands rank highest to lowest in printed order (left column top to bottom, then right column top to bottom); named-hand rank precedes the general ranking. | Owner-approved interpretation (the print does not state a direction). |
| SAB-RD-010 | Apply the hand's printed tiebreak first; where none is printed, apply the general ranking criteria; if still tied, the blind draw. | Owner-approved procedure. |
| SAB-RD-011 | "highest + sum" = greatest sum of positive-valued cards; "highest + card" = highest single positive-valued card; "positive sum" = a positive signed total beats a negative total at equal distance from zero; "highest + num." = greatest NUMBER of positive-valued cards. | Interpretations; "highest + num." is an explicit HOUSE RULE (not source-certified) and carries its own tests. |
| SAB-RD-012 | Each tied player draws one unseen card from the remaining deck, revealed simultaneously; highest signed value wins; repeat while cards remain; if no resolution is possible, split the relevant pot equally, odd credits in dealer-relative turn order. | Owner-approved procedure. |
| SAB-RD-013 | Ordinary trades use the public discard pile; folded hands and Spike-doubles replacements go to a separate non-purchasable Junk pile; no recycling into the deck during the hand. | Owner-approved interpretation. |
| SAB-RD-014 | The Sabacc Pot is awarded only when the winning hand totals exactly zero; Idiots' Array is ineligible; a win because everyone else folded pays the ordinary Pot and the Sabacc Pot carries forward. | Owner-approved interpretation. |
| SAB-RD-015 | Page 2, "ORSL Rules", is the exclusive gameplay authority for `corellian-spike-orsl-v1.1`; the other three variants in the PDF remain separate. | Owner-approved identity. |
| SAB-RD-016 | No all-in or partial calls; the mandatory fold penalty is reserved before a bet that could leave a player unable to pay it is allowed; never a negative balance; an optional draw is rejected before any mutation if the deck cannot supply it; if a mandatory Spike redeal cannot be completed, the hand is voided and that hand's contributions are refunded while a Sabacc Pot carried from earlier completed hands is preserved. | Implementation policies, not PDF rules. |

Implementing commits and tests are recorded below as they land.

Implementing commit for SAB-RD-009..016: `c6a1e8f69` (engine, evaluator, registry, tests) plus the follow-up commit that adds the composer selector and ORSL action buttons. New engineering readings that need owner confirmation, SAB-RD-017..021, are listed in `docs/games/sabacc-orsl-v1.1-rules-matrix.md` (empty-discard purchase refused; Dual Power Coupling X/Y; fixed-size named hands; Spike Dice composition; composer default). Status of those five: `DEFERRED_RULES_REVIEW` (the implementation is conservative: nothing was invented for 017).



## Implementation record — DJ-RD-009 and HIN-RD-005 (owner-approved package, 2026-11-29)
- **DJ-RD-009 implemented** (surrender; threefold repetition; draw after 20 consecutive turns without damage or an elimination; 100-turn hard limit), tests `tests/dejarik-house-limits.test.mjs`, in `dejarik-engine.js`/view-model/template. Engineering readings that need owner confirmation (`DJ-RD-022`, `DEFERRED_RULES_REVIEW`): a "turn" is one player's turn (not a full round of both players); the 100-turn limit ends the match as a draw (the package names no outcome); a position is counted as identical when the same pieces occupy the same spaces with the same hit points and the same player is to move, and the repetition table restarts after any damage or elimination; surrender is available to either player at any time, not only on their own turn.
- **HIN-RD-005 verified, no code change:** the Hintaro engine already refuses a call the player cannot cover (nothing is charged), so no all-in or side pot exists; the player may still drop and balances never go negative. Evidence: `tests/hintaro-no-partial-call.test.mjs`.

- **DJ-RD-010 implemented for Skirmish** (owner-approved 2026-11-29): a ranged attack (distance > 1) needs a straight line (same ray or same ring), so a target reachable only along a bent shortest path can no longer be attacked from range; an occupied space on the line still blocks; adjacent targets are always legal. The no-immediate-backtrack restriction now applies to Skirmish only (the same piece's next movement), not Classic. Code: `isStraightAttackLine`, `canAttackPiece`, `canMovePiece` in `dejarik-rules.js` (the AI and highlights consume the same functions). Tests: `tests/dejarik-skirmish-line-rules.test.mjs`. Engineering reading (`DJ-RD-023`, unconfirmed): "straight line" = same ray or same ring; two spaces that differ in both ring and ray are never in line, even at distance 2. Classic adjacency/movement geometry (the other half of DJ-RD-010) arrives with the Classic board work.

- **DJ-RD-007 partially implemented** (owner-approved 2026-11-29): the solo Skirmish AI now builds a legal, plausible team (`chooseDejarikAiTeam` in `dejarik-ai.js`: strength, role diversity, counter to the player's visible team; Hard and above insist on a balanced team when the pool allows; noise keeps matches varied; Easy stays random; only allowed creatures, none duplicated, none copied from the player when alternatives exist). Tests: `tests/dejarik-ai-team-draft.test.mjs`. NOT yet done: Skirmish PvP where each human picks their own team (the second human seat is still assigned a random team) and the Classic random 4/4 split, both of which need the draft state and view reworked. Status of those two: approved, implementation pending.

- **DJ-RD-007 Skirmish PvP implemented** (owner-approved 2026-11-29): each human drafts and deploys their OWN team (`selectionsBySeat`, `readySeatIds`); play starts only when both have locked in; a duplicate deploy is idempotent; a locked team cannot be edited; nobody is handed a random team. Tests: `tests/dejarik-pvp-gm-relay-draft.test.mjs` (rewritten from the old characterization of the random second team), plus the PvP fixtures in `dejarik-draw-outcome` and `dejarik-house-limits`. Engineering reading (`DJ-RD-024`, unconfirmed): the two players may pick overlapping creatures (the package states no cross-team uniqueness rule). Still pending from DJ-RD-007: Classic's random 4/4 split of the eight original creatures (with the Classic board work).
- **HIN-RD-004 and PZ-RD-004 not implemented; questions recorded** (`DEFERRED_RULES_REVIEW`; the approved rulings leave mechanics unspecified, so nothing was invented). HIN-RD-004 ("a non-competing house dealer only as an explicitly labelled casino option"): the dealer is the hintaron, who today antes, wagers and makes the final meet-or-raise decision; the owner must say what a house dealer does in each of those steps (does the house ante or cover payouts, who makes the final decision, how pots are settled). PZ-RD-004 ("owned side-card instances; Practice may use an explicitly defined virtual collection"): the owner must say what the Practice collection contains (the reference's starter is two each of +1..+5, not adopted) and how a player acquires cards for non-Practice play (store, rewards, GM grant) before collection ownership is built.



## AUD-RQ-FEA-003 — Feat normalization hooks vs shipped pack rules (F-FEA-003), registered 2026-12-03
- **Decision ID:** AUD-RQ-FEA-003 · **Rules domain:** feats · **Feature:** per-feat `system.abilityMeta.rules` (the machine-readable rule shape) for the 93 feats listed in `docs/audits/feat-normalization-vs-pack-diff-report.md`.
- **Source:** the shipped compendium `packs/feats.db` (127 of 353 feats ship `abilityMeta.rules`) versus the hard-coded rule tables in `scripts/engine/feats/*-normalization-hooks.js` (44 hook modules). Printed book/page for each feat is in `data/canonical/feats.json` (`certifiedPublications`); this entry does not interpret those pages.
- **Evidence (paraphrased):** a generated, reproducible diff (`tests/feat-normalization-diff-report.test.mjs`) fires every hook against every pack feat with the pack's own rules withheld and records the rules the hook would stamp on a character's embedded copy. For 93 feats both sides exist and none is identical: the encodings differ (for example the pack names a rule with `option` where the hook uses `id`, and some pairs describe different effects — the report lists the exact keys and values per feat). For 115 further feats the hook is the only source of rules (the pack ships none); 12 pack feats with rules have no hook.
- **Confirmed behavior:** at runtime the hook stamps its table onto a feat when the embedded copy lacks that feat's rule marker; otherwise the pack's rules stand. Which copy a given actor gets therefore depends on whether the pack record or the hook reached the item first.
- **Unresolved question:** for each of the 93 differing feats, which rule shape is the published/intended mechanic — the pack's, the hook's, or neither? Where they describe different effects (not just different encodings) this is a rules decision. Encoding-only differences (same effect, different key names) would need the owner to confirm they are the same effect.
- **Options:** none source-supported in the audit; the report gives raw differences only. **Recommended ruling:** none.
- **Implementation impact:** blocks deleting the hard-coded hook tables (PKG-E2, F-FEA-003) and any change to either source. Nothing was changed; the 76 hooks that stamp non-rule fields only, and the 115 hook-only feats, are untouched.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).


## Resolution record — AUD-RQ-FEA-003 (owner ruling 2026-12-03; original entry above preserved unchanged)
- **Ruling:** the 93 differing feats are NOT 93 independent rules decisions. Published SWSE rules are authoritative; neither the pack nor the hook automatically takes precedence. A second-pass semantic reconciliation classifies each feat as SEMANTICALLY_EQUIVALENT, CANONICALLY_RESOLVED, MECHANICAL_CONFLICT, SOURCE_VERIFICATION_REQUIRED or RUNTIME_CONSUMER_CONFLICT, preserving both sources and evidence, and produces a reduced owner-decision list. Neither representation is overwritten automatically; equivalent pairs get a proposed consolidation with parity tests; the 115 hook-only feats are a separate coverage review; the normalization hooks are not deleted until their unique functionality is accounted for.
- **Implementation:** `tests/helpers/feat-semantic-reconcile.mjs`, `tests/feat-semantic-reconciliation.test.mjs`, `docs/audits/feat-normalization-semantic-reconciliation.md`, `docs/audits/feat-normalization-owner-decisions.md` (this session; implementing commit recorded in the handoff).
- **Result:** 5 equivalent, 1 canonically resolved (numeric, text-cited, not applied), 14 mechanical conflicts, 14 source-verification-required, 59 runtime-consumer conflicts (representation/consumer questions, not rulings). Only the 28 mechanical/source-verification feats (29 with the canonically resolved one) remain genuine owner questions; they stay `DEFERRED_RULES_REVIEW` with decision authority: project owner.

## Resolution record — draft ability-score prerequisites (owner ruling 2026-12-03)
- **Question (from the sixth-session report):** should a pending draft score (`attributes.finalValues` / `values`) be authoritative when evaluating prerequisites?
- **Ruling: APPROVED.** Honor valid draft `attributes.finalValues` during active progression (chargen/level-up) prerequisite evaluation. Committed actor mechanics remain governed by canonical actor attributes. Finalization must validate the completed character against the legal final progression state and the applicable selection-order restrictions. Draft values never mutate committed ability scores. Draft-versus-committed regression tests are preserved.
- **Implemented:** `scripts/data/prerequisite-score-ledger.js` (`pendingDraftStatesScore` defers to the base reader), commit `66a0bf717`; tests `prerequisite-ability-score-authority.test.mjs` (draft wins) and `prerequisite-ability-authority-fold.test.mjs` (committed ledger / increases overlay unchanged). Finalization-time validation against selection order is NOT implemented by this change; it is recorded as a follow-up in the handoff.

## AUD-RQ-FEA-004 — Controlled Rage: end-of-rage timing representation (registered 2026-12-04)
- **Decision ID:** AUD-RQ-FEA-004 · **Rules domain:** feats / species trait Rage · **Feature:** Controlled Rage
- **Source:** The Force Unleashed Campaign Guide, Controlled Rage (canonical corpus page 33; OCR text under the feat heading, printed page to be confirmed against the PDF)
- **Evidence (paraphrased):** the feat lets the character enter a rage as a free action and states that the rage ends one round after the character declares it finished; the base rule it replaces requires a swift action to begin and does not allow ending at will. The certified shape also notes the feat cannot extend the number of rage rounds.
- **Confirmed behavior:** entry is a free action. The shipped pack rule (`RAGE_ACTION_MODE`, `activation: free`, `canEndAtWill: true`) and the engine (`RageEngine.getRageActionMode`, first matching rule wins) agree on the free-action entry.
- **Unresolved question:** `canEndAtWill: true` is stored as a flag and shown as text; the engine does not model the one-round delay between declaring the rage finished and the rage ending. Whether the flag name/semantic and the absence of a delay mechanic is an acceptable representation, or the delay must be modeled, is a rules-representation ruling.
- **Options:** none source-supported beyond the printed text; no interpretation is preferred. **Recommended ruling:** none.
- **Implementation impact:** blocks changing `RAGE_ACTION_MODE` semantics or retiring the duplicate hook rule in the rage normalization hook only as far as the representation changes; the dormant duplicate hook rule (`activation: swift`) is separately an authority-consolidation item.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## AUD-ROLL-PRES-001 — Natural 1 "failure" styling on generic and non-attack d20 rolls (registered 2026-12-07)
- **Decision ID:** AUD-ROLL-PRES-001 · **Rules domain:** roll presentation (chat card state) · **Feature:** holo roll card `isFumble` / `isNat1` styling
- **Source:** not verified in this audit (no rulebook page was read); this is a presentation question found in `SWSERollEngine.buildHoloRollData`, not a mechanics change.
- **Evidence (paraphrased):** the card marks a natural 1 on any d20 term as the failure state when the roll has no DC outcome (`isFumble = d20.result === 1`, any category), while a natural 20 is styled as a critical only for attack-category rolls. So a plain Dice Console `1d20`, a skill check or an ability check showing a natural 1 is styled as a failure even when no check was made against a DC.
- **Confirmed behavior:** attack-category natural 20 styling and DC-based success/failure outcomes are unchanged. This audit changed neither.
- **Unresolved question:** should natural-1 failure styling apply only to the roll types where a natural 1 has a published effect, or remain for every d20 roll? Which roll types those are is a rules question for the project owner.
- **Options:** none source-supported in this audit. **Recommended ruling:** none.
- **Implementation impact:** blocks any change to `isFumble` / the `part--nat1` styling for non-attack rolls. Nothing was changed.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Skill Engine Stage A — rules questions (registered 2026-12-07; all entries above preserved unchanged)

Source: `docs/audits/skill-engine-v2-stage-a-architecture.md`. These came up while tracing the skill path. They are recorded, not decided,
and nothing was changed for them.

### AUD-RQ-SKL-001 — Take 10 with Use the Force
- **Rules domain:** skills / Take 10 · **Feature:** Use the Force checks in Take 10 mode · **Source:** Core Rulebook skill chapter (Take 10;
  Use the Force). The exact page has not been recorded in the repository.
- **Evidence:** `getTake10State` (`scripts/rolls/roll-config.js`) labels Take 10 "usually unavailable for active Force power use in combat"
  and marks it unavailable for the `useTheForce` skill key. It cites no source.
- **Confirmed behavior:** the general rule (Take 10 is unavailable when threatened or distracted) is shown as a note only.
- **Unresolved question:** which Use the Force applications may be taken 10, and under what circumstances?
- **Options:** none recorded from source text (source not available in the repository). **Recommended ruling:** none.
- **Implementation impact:** step 3 (Take 10 legality) of the Skill Engine. The dialog's current behavior is unchanged until ruled.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### AUD-RQ-SKL-002 — Vehicle Reflex Defense and a pilot value
- **Rules domain:** vehicles / defenses · **Feature:** vehicle Reflex Defense · **Source:** Core Rulebook vehicle chapter (page not recorded
  in the repository).
- **Evidence:** `computeVehicleReflexDefense` (`scripts/engine/combat/vehicles/utils/vehicle-calculations.js:75`) adds
  `system.skills.pilot.total` of the vehicle actor. The vehicle actor template has no skills block, so the value is always 0.
- **Confirmed behavior:** none established from source in this audit.
- **Unresolved question:** does vehicle Reflex Defense include a value from the pilot (and which: skill, level or other), or not?
- **Options:** none recorded from source text. **Recommended ruling:** none.
- **Implementation impact:** excluded from Skill Engine spec S3. The vehicle workstream owns it.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### AUD-RQ-SKL-003 — Knowledge: one skill or separate fields
- **Rules domain:** skills / identity · **Feature:** Knowledge · **Source:** Core Rulebook skill chapter (page not recorded in the
  repository).
- **Evidence:** `data/skills.json` has seven Knowledge entries (Bureaucracy, Galactic Lore, Life Sciences, Physical Sciences, Social
  Sciences, Tactics, Technology), while `packs/skills.db` has one "Knowledge" record (25 vs 19 identities).
- **Confirmed behavior:** both representations exist in the repository.
- **Unresolved question:** is each Knowledge field a separate skill identity (separately trained and focused), as the data file models it,
  or one skill as the pack models it?
- **Options:** (a) separate field identities; (b) a single identity. **Recommended ruling:** none.
- **Implementation impact:** the Skill Engine's canonical skill identity set (request step 1) and Skill Focus / training scope.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Skill Engine — master audit reconciliation updates (2026-12-08; entries above preserved unchanged)

Source: `docs/audits/skill-engine-v2-stage-a-architecture.md` section J, reconciling the recovered
`docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md` (owner commit `454ac3a27`).

### AUD-RQ-SKL-003 — Resolution record (original question preserved above)
- **Decision:** the seven Knowledge disciplines are separate skill identities, each trained, focused and selectable on its own. Generic
  "Knowledge" is a grouping, not a selectable skill.
- **Authority:** project owner, decision OD-5 (2026-12-08): "Verify the seven Knowledge specialties against the Core Rulebook and preserve
  their separately applicable training and Skill Focus behavior as published."
- **Source evidence (from the master audit, Phase 1A/1B):** Core Rulebook printed p.62 Table 4-2 as corrected by the October 2008 errata;
  printed p.68, where the seven disciplines are listed under Knowledge (Int) and each discipline is trained separately.
- **Repository state:** `CANONICAL_SKILL_DEFS` and `data/skills.json` already model the seven keys. `packs/skills.db` has one
  "Knowledge" record. Regenerating it falls under the OD-5 registry reconciliation.
- **Status:** `MECHANIC_SPECIFIED` · **Date:** 2026-12-08 · **Implementing commit:** pending (skill registry regeneration).

### AUD-RQ-SKL-001 — Evidence note (still open)
- The master audit (Phase 1B) cites Core Rulebook printed p.61 for the general Take 10 conditions, recorded there as "no
  rush/threat/distraction and a trained skill; exceptions may be granted by GM or specific abilities". It records no Use the Force-specific prohibition. The dialog note in
  `roll-config.js` remains unsourced.
- **Status:** `DEFERRED_RULES_REVIEW` (unchanged). **Recommended ruling:** none.

### AUD-RQ-SKL-002 — Evidence note (still open)
- The master audit contains no evidence on vehicle Reflex Defense and a pilot value. **Status:** `DEFERRED_RULES_REVIEW` (unchanged).

## Skill Engine — owner rulings on AUD-RQ-SKL-001..003 (2026-12-08; all entries above preserved unchanged)

Source: the project owner's "Stage B1 Owner Review and Rules Decisions", verified by the owner against the Core Rulebook.

### AUD-RQ-SKL-001 — Resolution record (original question and evidence note preserved above)
- **Decision:** Use the Force checks may take 10 under the normal Take 10 conditions. Use the Force may never take 20. Take 10 is not
  allowed when the character is threatened, distracted or rushed, or is using the skill untrained, unless a specific published rule makes
  an exception. Those circumstances may be player- or GM-declared (Hybrid Tabletop Adjudication Policy). The unsourced blanket Use the
  Force Take 10 restriction in the roll dialog is removed in the V2 permission model. Specific published restrictions and exceptions are
  preserved.
- **Source:** Core Rulebook printed p.77 (Use the Force, Special) and printed p.60 (Take 10).
- **Authority:** project owner, 2026-12-08.
- **Status:** `SOURCE_VERIFIED`, `MECHANIC_SPECIFIED`.
- **Tests:** failure-first specs S5 (permission gate) and S6 (dialog), commit `5f93882fa`.
- **Implementing commit:** pending (Stage B3 permission model; the dialog is ratchet-protected, OD-1).

### AUD-RQ-SKL-002 — Resolution record (original question and evidence note preserved above)
- **Decision:** vehicle Reflex Defense = 10 + vehicle Dexterity modifier + vehicle size modifier + (vehicle armor bonus OR the pilot's
  heroic level; the pilot may use heroic level instead of the armor bonus). The Pilot skill modifier is not part of the standard formula.
  This is a vehicle-authority rule. It is not moved into the Skill Engine.
- **Source:** Core Rulebook printed p.168 (Vehicle Defenses).
- **Authority:** project owner, 2026-12-08.
- **Status:** `SOURCE_VERIFIED`, `MECHANIC_SPECIFIED`.
- **Owner of the fix:** vehicle / general architecture workstream.
- **Findings recorded for that owner (see VEH-DEF-001 and VEH-DEF-002 below).**

### VEH-DEF-001 — Dormant implementation defect: `computeVehicleReflexDefense`
- **Domain:** vehicles / defenses.
- **Evidence:** `scripts/engine/combat/vehicles/utils/vehicle-calculations.js` `computeVehicleReflexDefense` computes
  10 + `system.skills.pilot.total` + size + `system.vehicle.handling` + condition-track penalty. That contradicts Core p.168: it adds the
  Pilot skill and handling and omits Dexterity and armor bonus / heroic level. The function has no caller in `scripts/` at this commit.
- **Classification:** dormant implementation defect, not a demonstrated live gameplay defect.
- **Spec:** S7 (`tests/skill-engine-specs/s7-vehicle-reflex-excludes-pilot-skill.spec.mjs`), commit `5f93882fa`.
- **Required:** correct or retire it under the vehicle owner. Patching only the missing skill field is not acceptable.
- **Status:** OPEN; owner: vehicle / general architecture workstream.

### VEH-DEF-002 — Live vehicle Reflex does not appear to apply the pilot-heroic-level option
- **Domain:** vehicles / defenses.
- **Evidence:** live vehicle Reflex is set in `scripts/actors/v2/vehicle-derived-builder.js` from printed/statblock values
  (`getEffectiveVehicleDerived` or the system mirrors). No code was found that substitutes the pilot's heroic level for the vehicle armor
  bonus (Core p.168).
- **Classification:** suspected live gap; investigation owned by the vehicle workstream (pilot binding, special modifiers and conditions
  belong to that subsystem).
- **Status:** OPEN; owner: vehicle / general architecture workstream.

### AUD-RQ-SKL-003 — Owner confirmation (resolution record above preserved)
- **Confirmed:** the seven Knowledge disciplines are trained and focused separately. Generic Knowledge is the group, not one skill
  covering all seven. Verified by the owner against Core Rulebook printed p.68 (2026-12-08).
- **Status:** `SOURCE_VERIFIED`, `MECHANIC_SPECIFIED`.
- **Next:** reconcile the registries and production data (`packs/skills.db` still has one "Knowledge" record).

## Skill Engine — B2 stacking preparation (2026-12-08; all entries above preserved unchanged)

### AUD-RQ-SKL-004 — Negative values of a named bonus type (signed stacking semantics)
- **Rules domain:** bonus stacking (all targets: skills, defenses, damage threshold, attack) · **Feature:** stacking of a negative value
  that carries a named bonus type (for example competence or equipment), and mixed-sign values from one source under
  "stack unless same source" (circumstance) · **Source:** general stacking rule as cited in `ModifierTypes` (Core Rulebook p.241,
  "Stacking Bonuses"; the repository records the citation, not the text) and register D-017 (KotOR Campaign Guide pp. 75-76).
- **Evidence:** `ModifierUtils.resolveStacking` selects the winner of `highestOnly` and of same-source `stackUnlessSameSource` groups by
  `Math.abs(value)`. Today competence +2 with competence -5 applies -5 only (+2 is dropped); one source's circumstance +2 with
  circumstance -3 applies -3 only. Two same-source penalties of -2 and -4 apply -4.
- **Confirmed behavior:** only the highest bonus of a named type applies, and equipment bonuses do not stack with each other (D-017
  resolution: "the normal non-stacking rule for bonuses of one type"). Owner direction (Stage B1 review): signed semantics, not
  `Math.abs`; restriction values are caps; preserve untyped, dodge, circumstance and penalty behavior. Hence a negative value never
  displaces a positive bonus of the same named type (failure-first spec S8).
- **Unresolved question:** once a positive bonus of a named type wins, what happens to a negative value carrying the same named type? And
  for one source's mixed-sign circumstance values, which applies? (Same-sign same-source penalties keep the most severe: preserved.)
- **Options:** (a) the negative value is dropped (it lost the highest-only selection); (b) the negative value is applied as a penalty,
  which stacks (`ModifierTypes` keeps penalties as their own type). No source text in the repository settles which.
  **Recommended ruling:** none.
- **Implementation impact:** the B2 change to `ModifierTypes` / `ModifierUtils` (protected, OD-1). S8 asserts only what is established;
  the disposition of the negative value is not asserted or locked by any test until ruled. Data note: a pattern search of `packs/`, `data/`
  and `scripts/` (type and value keys in one record) found no declaration giving a negative value a named bonus type; the question may be
  latent. The search is not exhaustive for computed values.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### AUD-RQ-SKL-004 — Resolution record (original question, evidence and options preserved above)
- **Decision (owner, 2026-12-08), from the printed Core Rulebook p.241 "Stacking Bonuses":** named bonuses of one descriptor do not
  stack (the best applicable bonus applies); untyped bonuses stack; dodge bonuses stack; circumstance bonuses stack when they arise from
  genuinely different circumstances; **all independently applicable penalties stack regardless of source.** Published mechanics, not house
  rules.
- **Consequences recorded with the ruling:**
  - Two independent penalties of -2 and -4 apply as -6, also from one source. The previous preservation expectation (-4 for one source)
    was not source-correct and is withdrawn.
  - Duplicate application of one identical mechanical effect is an identity problem: deduplicate by mechanical identity (source + rule)
    BEFORE stacking. It is not solved by making one source's penalties nonstacking.
  - A circumstance bonus of +2 and an independent penalty of -3 both apply (net -1).
  - Circumstance identity is not source identity: one source can create two different circumstances, and two sources can credit the same
    circumstance. The circumstance itself decides.
  - A negative value declared under a named bonus descriptor is ambiguous: rejected at the declaration boundary, with actual penalties
    declared as penalty effects. Not a blanket rule that every negative number in the modifier engine is a penalty: negative ability
    modifiers and other correctly classified signed contributions keep their own classification.
- **Status:** `SOURCE_VERIFIED`, `MECHANIC_SPECIFIED`. Option (b) of the original question in substance, for independently applicable
  penalties; option (a) is not adopted.
- **Implemented in the staged contract (no live consumer):** SkillEffect boundary (bonus positive; penalty effects typed `penalty` and
  negative; circumstance bonuses name their circumstance) and the skill ledger (signed check; deduplication by source + rule before
  stacking; conflicting values for one identity fail closed). Commit: this checkpoint.
- **Pending (B2, protected, waits for the integration baseline and architecture approval):** the shared stacking authority
  (`ModifierTypes` / `ModifierUtils`): penalties stack regardless of source; circumstance identity replaces sourceId grouping; no
  `Math.abs` selection; equipment and armor best-only; restriction caps. Spec S8 lists every point.
- **Repository records inventoried (not changed; source verification needed by the species workstream):** a scan of every JSON object in
  `packs/` and `data/` (469 files, excluding `data/audits/`) found three negative values carrying a bonus descriptor, all in
  `data/species-traits-migrated.json` with `bonusType: "species"` (not a ModifierTypes type): Elomin "Frail Build" (-2 Fortitude,
  `frail-build-rule-0`), Kaminoan "Fragile" (-2 Fortitude, `fragile-rule-0`), Snivvian "Craven" (-2 Will, `craven-rule-0`). No
  source page is recorded for any of them. Their printed wording decides whether they are penalties.

## AUD-RQ-FEA-005 — Rapid Shot / Deadeye / Burst Fire: "extra damage does not stack" (registered 2026-12-04)
- **Decision ID:** AUD-RQ-FEA-005 · **Rules domain:** feats / attack options · **Features:** Rapid Shot, Deadeye, Burst Fire (and the Rapid
  Strike / Mighty Swing pair worded the same way)
- **Source:** Saga Edition Core Rulebook: Rapid Shot p.88, Deadeye p.84, Burst Fire (Core feat entry), Rapid Strike p.88. Certified shapes are in
  `data/canonical/feats.json`.
- **Evidence (paraphrased):** Rapid Shot and Deadeye each say their extra damage does not stack with each other's or with Burst Fire's extra
  damage. Rapid Strike says it does not stack with Mighty Swing's extra damage.
- **Confirmed behavior (offline, real CombatOptionResolver + combat-roll-math, pistol 3d6):**
  - Each option alone matches print: Rapid Shot -2 and +1d6, Deadeye +1d6 after aiming, Burst Fire -5 and +2d6.
  - Combined, everything stacks: Rapid Shot + Deadeye gives -2 and +2d6; Rapid Shot + Burst Fire gives -7 and +3d6.
- **Unresolved question:** what "does not stack" means when both are chosen:
  - Is the combination simply not selectable?
  - Or can both be used, with all attack penalties applying but only one feat's extra damage (and if so, which one)?
  - Separately, the attack resolver has no field to express exclusivity; that is engine contract gap ECG-004.
- **Options (from the printed wording only):**
  - (a) The options are mutually exclusive on one attack.
  - (b) All selected penalties apply and only the largest extra-damage contribution applies.

  **Recommended ruling:** none.
- **Implementation impact:** Rapid Shot, Deadeye, Burst Fire, Rapid Strike and Mighty Swing stay uncertified for combined use. Their individual
  behavior is pinned by `tests/feat-m1c-core-attack-options.test.mjs`.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### Owner note on AUD-RQ-FEA-005 (2026-12-04, NOT a ruling; status unchanged)
The project owner's preliminary preference is option (b): the extra damage does not stack, and the attack options are not automatically
mutually exclusive, because the printed wording is about the extra damage. The owner asked that the complete printed text and the
action-economy implications be checked before this becomes an implementation ruling. Status remains `DEFERRED_RULES_REVIEW`; Resolution is blank.

## Resolution record — AUD-RQ-FEA-005 (owner ruling 2026-12-05; original entry and owner note above preserved unchanged)
- **Ruling (approved interpretation):** the printed non-stacking clauses apply to the **extra damage**, not to selecting or owning the
  feats. When several otherwise-eligible effects in a mutually non-stacking group apply to one attack, **only the greatest applicable
  extra-weapon-dice contribution** applies.
  - Groups: Rapid Shot / Deadeye / Burst Fire (Core pp.82, 84, 88), and Rapid Strike / Mighty Swing.
  - Examples: Rapid Shot + Deadeye gives +1 die (not +2); Rapid Shot + Burst Fire gives +2 dice (not +3); Rapid Strike + Mighty Swing gives
    +1 die (not +2).
- **Not waived:** attack penalties, ammunition expenditure, aiming requirements, action costs and weapon-mode restrictions each keep their own
  eligibility checks. The feats are **not** made mutually exclusive.
- **Also not assumed:** incompatible firing modes are not automatically permitted together. For example, Rapid Shot and Burst Fire describe
  different ammunition behavior, so using both at once must be validated against the attack declaration and the ammunition rules.
- **Implementation authority:** the owning V2 combat authority (CombatOptionResolver), through an approved contract extension owned by the
  general architectural workstream (ECG-004 stays open until then). No feat-specific arithmetic.
- **Status:** RULED — implementation pending ECG-004. Failure-first spec: `tests/contract-gap-specs/ecg-004-extra-damage-non-stacking.spec.mjs`.

## Owner ruling recorded — Extra Second Wind for nonheroic characters (2026-12-05; tracked as ECG-006)
- **Rules domain:** feat / Second Wind · **Feature:** Extra Second Wind · **Source:** Saga Edition Core Rulebook p.85; Second Wind p.146.
- **Ruling:** heroic characters normally have 1 Second Wind per day; nonheroic characters normally have 0. The first Extra Second Wind
  selection gives a nonheroic character 1 per day, and each further selection adds 1.
  - Heroic: 1 / 2 / 3 / 4 uses for 0 / 1 / 2 / 3 selections.
  - Nonheroic: 0 / 1 / 2 / 3 uses for 0 / 1 / 2 / 3 selections.
  - The once-per-encounter limit is kept.
- **Not raised as a pending question:** the defect was registered as an engine-contract gap against an established printed rule. It is
  recorded here so the rules history is complete.
- **Implementation:** general architectural workstream (protected `SecondWindRules`); see docs/audits/phase-5c-engine-contract-gaps.md ECG-006.
- **Status:** RULED by the project owner (2026-12-05) · **Implementing commit:** pending.

## Resolution record — AUD-RQ-FEA-003 expansion EXP-1 (owner ruling 2026-12-05; original entry and 2026-12-03 resolution above preserved unchanged)
- **Decision:** the owner approved expanding the reconciliation population with the 13 Galaxy at War Team Feats. Their shared scaling
  mechanic is source-backed: +3 competence, +1 per other ally with the same feat within 12 squares, maximum +7, evaluated at the time of the
  check.
- **Counts:** before, 93 differing feats (historical baseline, unchanged and not rewritten); added, 13; after, 106.
- **Added identities:** Aquatic Specialists, Ascension Specialists, Covert Operatives, Medical Team, Mounted Regiment, Nimble Team,
  Slicer Team, Technical Experts, Tireless Squad, Unhindered Approach, Unified Squadron, Wary Sentries, Wilderness Specialists.
- **Conditions in the ruling:**
  - Declarative implementation through the existing skill-roll authority: no parallel skill engine and no circular import.
  - No double +3.
  - Normal competence stacking with Skill Focus. It needs a protected skill-roll change and is registered as ECG-008.
  - The ally count reaches the authoritative calculation; player-declared counts are kept separate from positional verification.
  - Each feat's secondary benefit is a separate effect with its own certification or blocker.
- **Implementation (feat workstream):**
  - The canonical records carry `TEAM_FEAT_SKILL_BONUS`, read by `SkillFeatResolver.getSkillCheckBonuses`.
  - The population is pinned in `tests/helpers/feat-normalization-population.mjs` (EXP-1), and the generated reports state baseline + EXP-1.
  - The ally count is player-declared, and that source is marked on every bonus. Positional verification is not automated.
  - Each secondary clause was traced individually (ENGINE_CONTRACT_GAP ECG-010 to ECG-013, or AUTOMATABLE_NOT_IMPLEMENTED); none is counted
    complete.
- **Status:** RULED · **Implementing commit:** the Phase 5C batch 2a follow-up commit on PR #1191.

## Owner ruling recorded — Advantageous Attack full heroic level (2026-12-05; tracked as ECG-007)
- **Rules domain:** feat / damage · **Feature:** Advantageous Attack · **Source:** The Force Unleashed Campaign Guide (pack source text).
- **Ruling:**
  - Extra damage = heroicLevel - floor(heroicLevel / 2). The full heroic level replaces the normal half; it is never added on top.
  - Heroic level comes from the canonical heroic-level authority.
  - "Has not yet acted" comes from authoritative combat-turn state, not initiative.
  - Exclusions are preserved (for example, vehicle weapons).
- **Not raised as a pending question:** the defect was registered as an engine-contract gap against an established printed rule. It is
  recorded here so the rules history is complete.
- **Implementation:** general architectural workstream (protected); see docs/audits/phase-5c-engine-contract-gaps.md ECG-007.
- **Status:** RULED by the project owner (2026-12-05) · **Implementing commit:** pending.

## AUD-RQ-FEA-006 — Staggering Attack (Scum and Villainy): which extra dice can be forgone (registered 2026-12-05)
- **Decision ID:** AUD-RQ-FEA-006 · **Rules domain:** feats · **Feature:** Staggering Attack (canonical `c9c4130a55761330`).
- **Source:** Scum and Villainy p.24.
- **Evidence (paraphrased):** whenever you would deal additional damage from a feat that grants one or more extra dice, you may forgo it and
  move the target 2 squares per die sacrificed; this movement does not provoke attacks of opportunity. The printed prerequisite is "Sneak
  Attack talent, Rapid Shot, or Rapid Strike".
- **Confirmed behavior:** feat-granted extra dice (for example Rapid Shot / Rapid Strike) may be traded for 2 squares of non-provoking forced
  movement each.
- **Unresolved question:** the Benefit says "from a feat", but the prerequisite admits the Sneak Attack **talent**. Can Sneak Attack dice be
  forgone? (Phase 4-B research: preserve the tension; do not silently broaden.)
- **Options (source-supported):** (a) only feat-granted dice, as the Benefit is worded; (b) feat-granted dice and Sneak Attack dice, as the
  prerequisite implies. **Recommended ruling:** none.
- **Implementation impact:** blocks the exact eligibility set of the ECG-014 part C declaration for this feat. Nothing executes today; the
  record keeps `manual:benefit` only.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## AUD-RQ-FEA-007 — Opportunistic Trickery: duration "for the following round" (registered 2026-12-05)
- **Decision ID:** AUD-RQ-FEA-007 · **Rules domain:** feats · **Feature:** Opportunistic Trickery (canonical `8cf12d528b0d0478`).
- **Source:** Galaxy of Intrigue p.28.
- **Evidence (paraphrased):** once per turn, when an opponent provokes an attack of opportunity from you, you may sacrifice that attack to
  reduce the opponent's Reflex Defense by 2 "for the following round". Improved Opportunistic Trickery (same page) prints −5 "until the end
  of its next turn".
- **Confirmed behavior:** the penalty value (−2), the trigger (a provoked AoO, sacrificed, once per turn) and the target (the provoking
  opponent).
- **Unresolved question:** which turn boundary ends "the following round". The timed-effect authority (EffectIntent) expires on a named
  actor's start or end of turn, and the printed phrase names neither.
- **Options:** none source-supported beyond the printed phrase. The canonical record currently carries `duration: "followingRound"`, which
  no consumer reads. **Recommended ruling:** none.
- **Implementation impact:** blocks the expiry of the ECG-014 part B/D declaration for this feat only. The improved feat's duration is
  printed explicitly and is not affected.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Owner policy recorded — Hybrid Tabletop Adjudication Policy (2026-12-05)
- **Scope:** all V2 work. Players and GMs establish situational facts; V2 authorities execute the mechanical consequences. Categories:
  AUTO, DECLARED_CONTEXT, MANUAL_RESOLUTION. Standing text: `CLAUDE.md`. Gap reassessment:
  `docs/audits/phase-5c-engine-contract-gaps.md` ("Owner policy — Hybrid Tabletop Adjudication").
- **Effect on earlier records (preserved unchanged above):**
  - The ECG-007 ruling's "has not yet acted comes from authoritative combat-turn state" is now joined by the owner statement that an
    explicit declaration is acceptable and tracker verification is optional.
  - The precedence between the two is open as architecture question HP-Q1 in the gap doc. This is not a rules question, and no
    interpretation was chosen.
- **No SWSE rule was changed or interpreted by this record.**

## Resolution record — AUD-RQ-FEA-006 (owner ruling 2026-12-07; original entry above preserved unchanged)
- **Ruling:** Sneak Attack talent dice do not qualify. The Benefit (Scum and Villainy p.24, verified by the owner) names extra damage dice
  granted **by a feat**. A prerequisite does not expand the Benefit's qualifying sources. Eligible dice must come from qualifying
  feat-granted extra damage.
- **Implementation:**
  - Canonical record `c9c4130a55761330` is now captured in `production.legacySystemCapture` (the generated system with corrected text).
  - **No machine rule is declared yet.** A typed forgo-extra-dice rule would add this record to the AUD-RQ-FEA-003 pack-vs-hook differing
    population. The census guard pins that population at baseline 93 plus authorized expansions (EXP-1), and widening it needs an owner
    expansion decision. The rule vocabulary also belongs to the ECG-014 part C contract, which does not exist yet. See the EXP-2 question
    in the gap doc resolution records.
  - Its player-facing Benefit states the ruling, replacing the research note that had leaked into it ("preserve this source tension").
  - The printed prerequisite is unchanged.
  - The Galaxy at War record `192923f60db38831` is untouched and keeps its distinct identity and slug.
  - Regression coverage: `tests/feat-b2b-on-hit-attack-options.test.mjs`.
  - The orphan hook `weapon-armor-rider-normalization-hooks.js` lists `sneakAttack` as a trigger and matches every feat named "Staggering
    Attack". It is not registered (no runtime effect), but **must not be registered as is**. Correction requirement recorded; under
    AUD-RQ-FEA-003 governance, not overwritten.
- **Execution:** forced movement is MANUAL_RESOLUTION under the owner's hybrid policy. Removing the forgone dice from damage is a numeric
  consequence tracked as ECG-014 part C. Until it executes, the player-facing Benefit is the authoritative instruction.
- **Implementing commit:** this Phase 5C batch (see PR #1191 history).

## Resolution record — AUD-RQ-FEA-007 (owner decision 2026-12-07; original entry above preserved unchanged)
- **Decision:** manual duration accepted. The GM adjudicates when the −2 Reflex Defense penalty expires during manual play. No precise
  automated expiry boundary is invented or represented as source-certified.
- **Status of the underlying question:** retained as an **optional future automation requirement**, not a blocker. Opportunistic Trickery
  (sacrificed AoO, once per turn, −2 Reflex) is owner-approved MANUAL_RESOLUTION (HP-D1).

## AUD-RQ-FEA-008 — Echani Training: "double the Strength damage bonus (minimum +1)" with a negative Strength modifier (registered 2026-12-07)
- **Decision ID:** AUD-RQ-FEA-008 · **Rules domain:** feats · **Feature:** Echani Training (canonical `f362e5a4ad0a98bd`).
- **Source:** Knights of the Old Republic Campaign Guide p.33.
- **Evidence (paraphrased from the canonical text):** when you make only one unarmed attack this turn, you double the damage bonus your
  Strength modifier provides to unarmed attacks (minimum +1).
- **Confirmed behavior:**
  - Strength +2 → +4 total; Strength +0 → +1 total (the minimum). Both are certified offline.
  - Today's engine result with Strength −1 is a total Strength contribution of 0: −1 base plus a +1 option contribution.
- **Unresolved question:** with a negative Strength modifier there is no "bonus" to double. Does the minimum +1 make the total Strength
  contribution +1, or does it only bound the added amount?
- **Options:** (a) total Strength damage contribution becomes +1 (the doubled bonus has a floor of +1); (b) the option adds max(+1, Strength
  modifier), so the total is 0 at −1. **Recommended ruling:** none.
- **Implementation impact:** certification is limited to Strength modifier ≥ 0 (registry scope). No code or data was changed for this case.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## AUD-RQ-FEA-009 — Slammer: "double your Strength bonus" with a negative Strength modifier (registered 2026-12-07)
- **Decision ID:** AUD-RQ-FEA-009 · **Rules domain:** feats · **Feature:** Slammer (canonical `9c9e98a70538855c`).
- **Source:** Scavenger's Guide to Droids p.25.
- **Evidence (paraphrased from the canonical text):** on a successful slam you deal unarmed damage with double your Strength bonus. No
  minimum is printed.
- **Confirmed behavior:** Str +2 → +4 total; Str +3 → +6; Str +0 → +0. All are certified offline.
- **Current engine result with Str −1:** a total Strength contribution of −1. The declaration adds max(0, Str), so a penalty is not
  doubled.
- **Unresolved question:** with a negative modifier there is no "bonus" to double. Is the penalty doubled (−2), applied once (−1), or
  replaced by 0?
- **Options:** (a) double the modifier whatever its sign; (b) apply the penalty once, no doubling; (c) treat a negative modifier as no
  Strength contribution. **Recommended ruling:** none. Related: AUD-RQ-FEA-008 (Echani Training, which prints "minimum +1").
- **Implementation impact:** certification is limited to Strength modifier ≥ 0 (registry scope). No code or data was changed.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Resolution record — AUD-RQ-FEA-008 (owner ruling 2026-12-07; original entry above preserved unchanged)
- **Ruling:** honor the printed minimum +1 for the feat's Strength-derived contribution. A negative Strength penalty is not doubled. The
  feat's minimum is distinct from the attack's final minimum damage.
- **Implementation:** no code or data change was needed. The declaration (`attackAbilityBonus`/`damageAbilityBonus` with `minimum: 1`)
  already makes the option contribute max(+1, 2 × Str) on top of the base Strength modifier, which is applied once.
- **Tests:** `tests/feat-b2b-on-hit-attack-options.test.mjs` covers negative, zero and positive Strength. Str −1: base `1d4 + 2`, with the
  option `1d4 + 3`. Str −2: with the option `1d4 + 2`. Str 0: +1. Str +2: +4 total.
- **Registry:** the Echani Training scope no longer limits certification to Str ≥ 0.
- **Status:** RULED · **Implementing commit:** the Phase 5C batch 2c/3a owner-ruling commit on PR #1191.

## Resolution record — AUD-RQ-FEA-009 (owner ruling 2026-12-07; original entry above preserved unchanged)
- **Ruling:** double a positive Strength bonus; a negative Strength modifier applies once (option (b) of the original entry).
- **Source discrepancy recorded (owner direction):** Scavenger's Guide to Droids p.23 summary table says "triple", the p.25 Benefit says
  "double". The full Benefit is the authority. The summary table is not used for mechanics.
- **Implementation:** no code or data change was needed. The declaration (`minimum: 0`) already adds max(0, 2 × Str) on top of the base
  modifier, which is applied once.
- **Tests:** `tests/feat-b2c-attack-option-fields.test.mjs` covers negative, zero and positive Strength. Str −1 and Str −3: the option
  changes nothing. Str 0: +0. Str +2: +4 total. Str +3: +6 total.
- **Status:** RULED · **Implementing commit:** the Phase 5C batch 2c/3a owner-ruling commit on PR #1191.

## Owner ruling recorded — Mighty Throw has no negative Strength bonus (2026-12-07)
- **Feature:** Mighty Throw (canonical `99b2114bb2fbc209`), The Force Unleashed Campaign Guide p.33.
- **Ruling:** "do not invent a negative Strength bonus or mandatory reduction of range."
- **Implementation:**
  - The canonical declaration is migrated from `ATTACK_ABILITY_BONUS`, which adds the raw modifier with no floor, to a passive
    `ATTACK_OPTION` with `attackAbilityBonus { ability: str, minimum: 0 }`, gated to ranged thrown and grenade weapons.
  - `RANGE_EXTENSION_NOTE` is kept. The range band stays player-selected, and no negative range reduction exists.
- **Tests:** `tests/feat-b3a-weapon-rules.test.mjs`. Str −2, −1, 0, +1 and +3 give +0, 0, 0, +1 and +3 for a knife and a grenade. The
  option does not apply to a blaster or to melee, and damage is unchanged.
- **Status:** RULED · **Implementing commit:** the Phase 5C batch 2c/3a owner-ruling commit on PR #1191.

## Resolution record — AUD-RQ-FEA-003 expansion EXP-2 (owner ruling 2026-12-07; original entry, 2026-12-03 resolution and EXP-1 preserved unchanged)
- **Decision:** the Scum and Villainy Staggering Attack identity (`c9c4130a55761330`) enters the reconciliation population as a specifically
  documented expansion.
- **Conditions:**
  - Preserve the historical census (baseline 93) and the EXP-1 records.
  - Do not merge it with the Galaxy at War Staggering Attack (`192923f60db38831`).
  - Do not activate the orphan hook that matches by name (`weapon-armor-rider-normalization-hooks.js`).
  - Add a machine declaration only when the canonical vocabulary and the consumer contract (ECG-014 part C) exist.
- **Implementation (feat workstream):**
  - `tests/helpers/feat-normalization-population.mjs` records EXP-2 as `PENDING_IDENTITY_EXPANSIONS`, keyed by canonical identity, with status
    `APPROVED_PENDING_MACHINE_DECLARATION`.
  - It is not counted yet. The census is name-keyed, and "Staggering Attack" is already a baseline member through the Galaxy at War
    identity. Counting the name a second time would merge the two identities.
  - The generated census reports state the pending expansion. Counts are unchanged: baseline 93 + EXP-1 13 = 106.
  - No machine rule was declared, and the orphan hook stays unregistered.
- **Status:** RULED, activation pending (ECG-014 part C) · **Implementing commit:** the Phase 5C batch 2c/3a owner-ruling commit on PR #1191.

## AUD-RQ-FEA-010 — Grapple damage "equal to your Unarmed damage": does it include one-half heroic level? (registered 2026-12-07)
- **Decision ID:** AUD-RQ-FEA-010 · **Rules domain:** feats / grapple · **Features:** Crush (canonical `7bc21d4a74b95be5`, Core
  p.83), Throw (canonical `3eed0b4f1227cf91`, Core p.88).
- **Evidence (paraphrased from the canonical text):**
  - Crush deals bludgeoning damage "equal to your Unarmed damage or claw damage, whichever is greater".
  - Throw deals bludgeoning damage "equal to your Unarmed attack damage".
- **Confirmed behavior:** each maneuver deals one bludgeoning damage application to the target (tested). The claw comparison is printed and
  is tracked as ECG-020 part D.
- **Current engine result:** `SWSEGrappling._rollAndApplyGrappleDamage` rolls the unarmed die plus the Strength modifier, without one-half
  heroic level.
- **Unresolved question:** does "your Unarmed damage" mean the full damage of an unarmed attack (die + Strength + one-half heroic level,
  as on an unarmed attack roll), or the unarmed damage die plus Strength only?
- **Options:** (a) full unarmed attack damage including one-half heroic level; (b) die plus Strength only, as the engine does today.
  **Recommended ruling:** none.
- **Implementation impact:** the Crush and Throw damage amounts cannot be certified. The damage application itself is evidenced. No code
  or data was changed.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## AUD-RQ-FEA-011 — Pinpoint Accuracy: Benefit text vs summary table (Scavenger's Guide to Droids) (registered 2026-12-07)
- **Decision ID:** AUD-RQ-FEA-011 · **Rules domain:** feats · **Feature:** Pinpoint Accuracy (canonical `47c92eae6c1a0b84`, Scavenger's
  Guide to Droids p.24).
- **Evidence (paraphrased):**
  - Benefit: when using Aiming Accuracy, a target you damage cannot take the Recover action until the end of its next turn.
  - The book's summary table instead says the target moves 1 step down the condition track. Source status: `SOURCE_INTERNAL_CONFLICT`.
- **Related ruling (not extended without authority):** for Slammer, in the same book, the owner ruled that the full Benefit is the
  authority over the summary table (AUD-RQ-FEA-009 resolution record). That ruling names Slammer; it is not applied to Pinpoint Accuracy
  without the owner's say.
- **Unresolved question:** does the Benefit text govern Pinpoint Accuracy too (Recover blocked, no condition-track step)?
- **Options:** (a) Benefit governs, as for Slammer; (b) summary table governs. **Recommended ruling:** none.
- **Implementation impact:**
  - The hook `AIMING_ACCURACY_DAMAGE_RIDER` (Benefit reading) is collected by `getAimingAccuracyDamageRiders` in
    `droid-combat-runtime-patches.js`, which has no call site (grep 2026-12-07).
  - The pack `RIDER_EFFECT` is unread.
  - Nothing executes either reading, and nothing was changed.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Owner policy recorded — Rules coverage, not automation; feat certification model (2026-12-07)
- **Scope:** all V2 feat work, and the final 353-feat audit. Standing text: `CLAUDE.md`, section "Rules coverage, not automation".
- **Model:**
  - Effect categories: Automated, Declared context, Manual resolution, Unresolved. Only Unresolved is unfinished work.
  - Feat statuses: COMPLETE_AUTO, COMPLETE_HYBRID, COMPLETE_MANUAL, PARTIAL, BLOCKED. They are derived from effect-level findings and
    are never assigned by hand.
  - A manual effect must meet five standards: canonical accuracy, explicit resolution, no false automation, no conflicting code, and
    recorded authority.
  - Live Foundry validation is a separate dimension.
- **Implementation (feat workstream):**
  - `tools/architecture-census/feat-mechanical-matrix.mjs` derives each effect's `resolution` and each feat's `rulesCoverage`. The review
    file cannot set either (guard: `tests/feat-rules-coverage-model.test.mjs`).
  - Standard 1 is computed from the canonical census status. The prerequisite-only and summary-only classes count for the Benefit, but a
    PREREQUISITE_* class holds the feat at PARTIAL until the prerequisite census reconciles it. Any other class needs a recorded
    `sourceVerification`.
  - Standards 3 and 4 need recorded evidence. The manual attack options are measured by
    `tests/feat-manual-resolution-standards.test.mjs`: no numeric field the resolver applies, and on-hit effects produce zero executable
    plans.
- **No SWSE rule was changed or interpreted by this record.**

## Resolution records — Phase 5C Rules Coverage Review (owner decisions 2026-12-07; all entries above preserved unchanged)

### AUD-RQ-FEA-010 — RESOLVED (owner ruling, explicit interpretation)
- **Decision (project owner, 2026-12-07):** Crush and Throw use ordinary unarmed attack damage, including the normal one-half heroic level
  contribution, from the canonical heroic-level authority and the existing unarmed damage calculation.
  - Crush keeps its comparison with claw damage. Throw keeps its specific maneuver consequences.
  - No duplicate half-level contribution.
- **Basis recorded by the owner:**
  - This is an explicit interpretation of the Core Rulebook damage and grapple provisions, not a printed sequence.
  - The general melee damage formula includes one-half heroic level, and unarmed attacks are melee attacks.
  - Crush and Throw refer to unarmed damage.
- **Implementation authority:** the general architectural workstream. The grapple damage path, `SWSEGrappling._rollAndApplyGrappleDamage`
  in `scripts/combat/systems/grappling-system.js`, is protected, and the feat workstream did not change it.
- **Feat-workstream record:**
  - ECG-020 part E: failure-first spec `tests/contract-gap-specs/ecg-020e-grapple-damage-half-level.spec.mjs`, guarded by
    `tests/feat-ecg020-spec-is-failure-first.test.mjs`.
  - Crush and Throw review entries updated.
- **Implementing commit:** (feat-workstream record only; the protected change is pending in the general workstream).

### AUD-RQ-FEA-011 — RESOLVED (owner ruling)
- **Decision (project owner, 2026-12-07):** for Pinpoint Accuracy (Scavenger's Guide to Droids p.24), the full Benefit is authoritative
  over the abbreviated summary table.
  - When Aiming Accuracy is used, the damaged target cannot take the Recover action until the end of its next turn.
  - No automatic -1 condition-track step is added because of the table.
- **Discrepancy preserved:** the canonical record keeps SOURCE_INTERNAL_CONFLICT, and this register keeps the original question.
- **Implementation:**
  - The Recover restriction is MANUAL_RESOLUTION; the owner approved manual tracking where no V2 authority applies it correctly.
  - A dormant Recover-block path (`damage-resolution-engine.js`, `condition-track-feat-actions.js`) implements the same Benefit reading,
    but the shipped record never reaches it: the carrier is absent and its normalization hook is unregistered.
  - That path is recorded as an automation candidate. Nothing applies a condition-track step.
- **Implementing commit:** the Phase 5C commit that records this entry.

### HP-Q3 coverage of attack-of-opportunity capacity (Combat Reflexes) — CONFIRMED (owner, 2026-12-07)
- The player/GM tracks the number of attacks of opportunity available per round and determines whether an attack is provoked.
- Combat Reflexes (Core p.83) grants additional attacks of opportunity by the printed Dexterity-modifier rule and permits them while
  flat-footed.
- No automatic counter is required for Phase 5C. The printed restrictions are preserved, and the review states that the number is not
  automatically enforced.

### HP-Q4 — K'thri Training action expenditure — RESOLVED (owner, 2026-12-07)
- **Decision:** player/GM tracking of the swift-action expenditure and usage limits is permitted. The action expenditure must be
  declared accurately; no automatic action tracker is required.
- **Owner source verification:** the printed rule is in Galaxy at War p.27:
  - once per round, a swift-action unarmed attack with no Strength or heroic-level damage additions;
  - once per encounter, half damage on a missed unarmed attack;
  - light or no armor required;
  - a reference to K'thri Expertise.
- **Implementation:**
  - The player-facing benefit, special, source and page are reconciled.
  - Layer B accepts `actionCost` only as a player/GM-tracked action expenditure with an HP-Q4 citation.
  - Registry entry B4-owner.
  - The half damage on a miss is MANUAL_RESOLUTION (roll the normal damage of that attack, deal half, round down).
  - K'thri Expertise (a talent) is not implemented or modified.

### Knife Trick — printed source verified; manual resolution approved (owner, 2026-12-07)
- **Source:** the owner located the printed feat in Scum and Villainy p.23 and the official errata.
  - Prerequisites: Lightning Draw and trained Stealth.
  - Benefit: draw a successfully concealed weapon when making an attack of opportunity.
  - Errata: a concealed weapon lets its owner threaten squares as though armed with a melee weapon, and states the consequence of not
    drawing it.
  - Qualification is successful concealment, not weapon-name keywords.
- **Data reconciliation:** the declaration's `requiresWeaponText` knife/dagger/blade/concealed gate was removed. It withheld the benefit
  from successfully concealed weapons of other names. Both effects are MANUAL_RESOLUTION.
- **Prerequisite discrepancy (recorded for the prerequisite census, not changed here):**
  - The record lists "Lightning Draw, Quick Draw, Trained in Stealth"; the printed prerequisite is Lightning Draw and trained Stealth
    (Quick Draw is inherited through Lightning Draw).
  - `prerequisitesStructured` carries only the Stealth condition.

### ECG-019 Riflemaster single application — RESOLVED for the tested states (owner, 2026-12-07)
- The pack-state and hook-normalized-state tests establish one damage die-size step in each lifecycle state, including a die below the
  cap that would reveal double application. The suspected duplicate application is closed for those states.
- The dual representation stays DATA_MIGRATION_REQUIRED until a canonical migration is designed and tested; no emergency migration.
- Riflemaster's other effects remain independently classified.

## AUD-RQ-FEA-012 — Resurgence: Benefit (move action) vs summary table (swift action) (Scum and Villainy) (registered 2026-12-07)
- **Decision ID:** AUD-RQ-FEA-012 · **Rules domain:** feats / Second Wind · **Feature:** Resurgence (canonical `005e922d0430d86b`, Scum and
  Villainy p.24)
- **Evidence (canonical census, SOURCE_INTERNAL_CONFLICT_DETAILED_RULE_PREFERRED):** the detailed Benefit gives a move action when you catch
  your Second Wind, which must be used immediately. The book's summary table instead describes a bonus swift action.
- **Confirmed behavior:** the feat grants an extra action when you catch a Second Wind, to be used immediately.
- **Unresolved question:** which action is granted, the move action (Benefit) or the swift action (table)?
  - The owner's Benefit-over-table rulings name Slammer (AUD-RQ-FEA-009) and Pinpoint Accuracy (AUD-RQ-FEA-011) only, so they are not
    extended here without the owner's say.
- **Options:** (a) the Benefit governs (move action); (b) the table governs (swift action). **Recommended ruling:** none.
- **Implementation impact:**
  - Current state:
    - The resolver already follows the Benefit (`grantMoveActionOnUse`).
    - `applySecondWindImpl` writes `system.actions.moveAction + 1`, which no action-economy reader consumes (pinned in
      `tests/feat-b4-second-wind-family.test.mjs`).
  - Once ruled, the action is table-tracked (HP-Q4 class) and Resurgence can be certified as manual or hybrid. Nothing was changed.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Resolution records — Second Wind rulings and equipment-compatibility policy (owner decisions 2026-12-07; all entries above preserved unchanged)

### AUD-RQ-FEA-012 Resurgence — RESOLVED (owner, 2026-12-07)
- **Ruling:** the full Benefit governs. Catching a Second Wind grants a move action, which must be used immediately. It is not a swift
  action and cannot be saved.
- **Implementation:** MANUAL_RESOLUTION (HP-Q4 class; the player or GM tracks the action). The resolver already follows the Benefit. The
  inert `system.actions.moveAction` write stays recorded as a cleanup candidate, and nothing presents it as tracked.
- **Implementing commit:** the batch 4b commit on PR #1191.

### Regenerative Healing — printed source verified; optional choice confirmed (owner, 2026-12-07)
- **Source:** owner-verified, Rebellion Era Campaign Guide p.35 (PDF p.36).
- **Ruling:** once per day, when catching a Second Wind, the Trandoshan may decline the immediate healing. It then regains 5 HP at the end
  of each of its turns, until fully healed or the encounter ends. The choice is optional, and it must never grant both kinds of healing.
- **Page discrepancy (recorded for the census, not changed here):** the canonical record cites p.34; the owner-verified page is p.35.
- **Implementation:** ECG-021 part B is retained, with the failure-first spec
  `tests/contract-gap-specs/ecg-021-regenerative-healing-choice.spec.mjs`. The player or GM may track the per-turn delivery and its end,
  but the immediate healing must be correct when the choice is taken.

### Policy — two-phase equipment compatibility (owner directive, 2026-12-07)
- **Phase 1:** freeze the reviewed population and audit each feat for armor, weapon-identity, grip/wielding and equipment dependencies.
  Trace each dependency to its V2 authority (`armor-data-resolver.js`, `armor-usage-resolver.js`, `scripts/items/weapon-runtime/`,
  `scripts/engine/equipment/`) and classify it as INTEGRATED, MANUAL_CONTEXT_ACCEPTED, INTEGRATION_DEFECT, DEFERRED_DEPENDENCY or
  NOT_APPLICABLE. These are compatibility findings, not certification statuses. Correct a COMPLETE status only through the derivation, and
  only when a defect is found.
- **Phase 2:** every newly reviewed feat gets the equipment check as part of normal review:
  1. identify the printed conditions;
  2. locate the authority;
  3. confirm the declaration uses that authority or an established adapter;
  4. test qualifying and disqualifying states;
  5. check for duplicates and legacy item behavior;
  6. record table adjudication separately from missing code.
- **Prohibited:** broad data rewrites, new or temporary equipment authorities, name-keyed exceptions, and unauthorized migrations.
  Non-equipment feats are not delayed for equipment work.

### Phase 1 equipment compatibility — owner questions raised (2026-12-07; all entries above preserved unchanged)
- **Findings matrix:** `docs/audits/feat-equipment-compatibility-phase1.md`, frozen at `03a07715e`. No COMPLETE status changed. New engine
  gaps ECG-023 (legacy weapon text fallback) and ECG-024 (no armor or wielding-only option predicate).
- **HP-Q5 (open):** may "proficient with the weapon used" be a player/GM-checked use condition? Details are in the engine-gap document.
  **Recommended ruling:** none.
- **K'thri Training, light/no armor (confirmation requested):** recorded as MANUAL_CONTEXT_ACCEPTED under the owner's K'thri HP-Q4 decision
  (completion through player/GM tracking). The option makes no armor claim (pinned by test). If the owner does not consider HP-Q4 to cover
  the armor clause, K'thri returns to PARTIAL pending ECG-024.

## SKL-CUT-RD-001 — Does a Force Point bonus carry into a skill reroll? (registered 2026-12-08, Skill Engine hard cutover step 3)
- **Decision ID:** SKL-CUT-RD-001 · **Rules domain:** skills / Force Points / rerolls · **Feature:** every skill reroll grant (feat,
  talent and species rerolls of a skill check) on a check that had a Force Point spent on it.
- **Source:** the reroll grants themselves (their printed text says the character may reroll the check, keeping the better result or
  accepting the reroll); Force Point spending is Saga Edition Core Rulebook, Force Points. No source in the repository states how the two
  interact, and none was found.
- **Evidence (paraphrased):** a Force Point adds its rolled bonus to a single roll. A reroll grant lets the character roll the check again.
- **Confirmed behavior:** the Force Point is spent once, before the original check, and is never spent again by a reroll.
- **Unresolved question:** does the already-rolled Force Point bonus apply to the rerolled check, or does the reroll stand without it?
- **Options:** (a) the reroll keeps the same Force Point bonus; (b) the reroll has no Force Point bonus. Neither is stated by a source
  found. **Recommended ruling:** none.
- **Implementation impact:**
  - Current state: `skill-check-result.js` re-evaluates the original check formula, which already contains the rolled Force Point bonus as
    a number (option a). This is the behavior the feat reroll path (`roll.formula`) and the species reroll dialog (`originalRoll.formula`)
    already had before the cutover; it is preserved, not decided.
  - Once ruled, option (b) is a one-line change: rebuild the reroll formula without the `forcePointBonus` term recorded in the roll
    breakdown.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## SKL-CUT-RD-002 — Memory Implant Knowledge reroll: result, frequency and printed page (registered 2026-12-08, Skill Engine hard cutover step 3)
- **Decision ID:** SKL-CUT-RD-002 · **Rules domain:** equipment / implants / skill rerolls · **Feature:** Memory Implant
  (`implant-memory`, Knights of the Old Republic Campaign Guide; the record's `page` is null).
- **Evidence (paraphrased):** the repository data (`data/implants/implant-effects.json`, `data/canonical/equipment.json`) records only
  that the implant provides a Knowledge reroll (`knowledgeSkillReroll: true`). The runtime note says "take the better result if your table
  applies the source rule". The printed rule text is not in the repository.
- **Confirmed behavior:** while installed and active, the implant grants some reroll of Knowledge checks.
- **Unresolved questions:** (1) does the character keep the better result or accept the reroll; (2) how often can it be used (once per
  check, per encounter, per day); (3) the printed page.
- **Options:** none can be stated from source evidence in the repository. **Recommended ruling:** none.
- **Implementation impact:**
  - Before the cutover the reroll was rendered as a chat button that carried no actor, skill or formula, so it could never execute.
  - Current state: the skill card lists it as a reminder (`rerollNotes`: "Memory Implant: …") with no button, so Foundry never claims to
    apply it. The table resolves it manually.
  - Once ruled, it becomes a reroll grant through `applySkillCheckReroll` with the ruled outcome and limit.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

## Resolution records — Skill Engine cutover rerolls (owner decisions 2026-12-08; all entries above preserved unchanged)

### SKL-CUT-RD-001 Force Point bonus on a reroll — RESOLVED (owner, 2026-12-08)
- **Ruling (owner interpretation, not an explicit published reroll rule):** a Force Point spent on a check keeps applying to that same
  check when its d20 is rerolled. The original Force Point bonus is preserved, the Force Point is spent only once, and no second Force
  Point bonus is rolled.
- **Implementation:** this is option (a), the behavior `skill-check-result.js` already had. The reroll re-evaluates the original check
  formula, which carries the already-rolled Force Point bonus as a number; RollCore spends the point only on the original check. Pinned
  by `tests/skill-engine-cutover-final-result.test.mjs`. Commit: the Skill Engine cutover commit that records this resolution.

### SKL-CUT-RD-002 Memory Implant Knowledge reroll — RESOLVED (owner, 2026-12-08)
- **Ruling:** the Knights of the Old Republic Campaign Guide lets a character with the Memory Implant installed reroll any Knowledge check
  and keep the better result. No daily or encounter limit is stated, and none is invented.
- **Implementation:** while the implant is installed and active, Knowledge check cards offer a Memory Implant reroll button that goes
  through the canonical reroll authority (`applySkillCheckReroll`, keep-better). Like every reroll grant, it can be used once per check.
  That per-check rule is the engine's duplicate-grant guard, not a frequency limit. The printed page is still unrecorded.
  Commit: the Skill Engine cutover commit that records this resolution.

## SKL-CUT-RD-003 — Acute Senses: does the reroll extend to Use Computer checks to perceive enemy ships? (registered 2026-12-08, Skill Engine hard cutover step 5)
- **Decision ID:** SKL-CUT-RD-003 · **Rules domain:** talents / skill rerolls / starship sensors · **Feature:** Acute Senses (talent,
  Saga Edition Core Rulebook p.49).
- **Evidence (paraphrased):** the talent's description in `packs/talents.db` grants a reroll of any Perception check, and the reroll must
  be accepted even if it is worse. The same record's `combatAction` text adds that the talent applies to Use Computer checks made to
  perceive enemy ships (with a cross-reference to Use Sensors). The retired dormant rule (`skillRules`) also listed `useComputer` with the
  context `useSensorsPerceiveEnemyShips`. Neither the printed page nor the publication of that Use Computer extension is recorded in the
  repository.
- **Confirmed behavior:** a reroll of Perception checks; the reroll result must be accepted.
- **Unresolved question:** does the reroll also apply to Use Computer checks made to perceive enemy ships? If so, which publication
  establishes it (the Core Rulebook text, or a later starship supplement's Use Sensors rule)?
- **Options:** (a) Perception only, as the talent description states; (b) Perception plus Use Computer checks to perceive enemy ships, as
  the record's `combatAction` text states. **Recommended ruling:** none.
- **Implementation impact:**
  - The live grant (`abilityMeta.skillRerolls`) covers Perception only, which is the part the description establishes.
  - Under option (b), a second `skillRerolls` entry for `useComputer` would be gated to the sensor skill use, which is a data-only change.
  - The extension was never live: the rule sat in a dormant, unregistered patch.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### SKL-CUT-RD-003 — implementation-impact correction (2026-12-08, entry above preserved unchanged)
- The talent record was **not** converted. `packs/talents.db` is pinned by the talent certification ladder, so an edit needs an owner
  decision (see `docs/audits/skill-engine-hard-cutover.md`, step 5a). Acute Senses therefore has no live reroll grant yet. Its only
  machine-readable rule is the dormant `skillRules` entry, which no live code reads, so neither half has ever been live.
- Once the record is converted, the grant covers Perception only until this question is ruled. Status unchanged:
  `DEFERRED_RULES_REVIEW`.

### SKL-CUT-RD-003 Acute Senses Use Computer extension: RULED IN PART (owner, 2026-12-08)
- **Ruling:** the published Core Rulebook talent text (p.49) is the authority. Acute Senses grants a must-accept reroll of Perception
  checks. It does **not** extend to Use Computer checks to detect enemy starships merely because the record's combat-action text says so.
- **Implementation:** Talent Certification Amendment 01 (`data/audits/talent-certification/amendments.json`) gives the record a
  `skillRerolls` grant for Perception only. Pinned by `tests/skill-engine-cutover-stage5-parity.test.mjs`.
- **Still open, for separate review:** whether any publication (for example a starship supplement's Use Sensors rule) establishes the
  Use Computer extension. Status of that extension: `DEFERRED_RULES_REVIEW`. Nothing grants it.

## SKL-CUT-RD-004 — Jedi class skills: do Jump and Mechanics follow the October 2008 errata? (registered 2026-12-08, Skill Engine hard cutover stage 6)
- **Decision ID:** SKL-CUT-RD-004 · **Rules domain:** skills / class skill access / progression · **Feature:** Jedi heroic class skill list
  (Saga Edition Core Rulebook Table 4-2, printed p.62; *Star Wars Saga Edition Errata*, updated October 2008, pp.1-2).
- **Evidence (paraphrased):** the master skill audit (`docs/audits/SWSE_Skill_Ecosystem_Canonical_Audit_Master.md`, sections 1A and the
  class-access delta table) records that the first printing of Table 4-2 omits Jump and Mechanics from the Jedi list, and that the October
  2008 errata adds both and states it supersedes conflicting first-print text. The audit reads the errata from a third-party archival
  mirror of the official errata document.
- **Confirmed behavior:** the other four heroic classes' lists in `packs/classes.db` match Table 4-2 exactly. Ride is a Noble and Scout
  class skill (the `packs/skills.db` Scout flag was corrected in stage 6 to agree with `packs/classes.db` and the table).
- **Current repository state (internally inconsistent):** `packs/skills.db` flags Jump and Mechanics as Jedi class skills (errata);
  `packs/classes.db`, `tools/lib/core-class-skills-authority.mjs` and `tests/progression-data-jedi-class-skills.test.mjs` follow the first
  printing ("Jedi must not grant Jump, Mechanics"). Progression reads `packs/classes.db`, so a Jedi currently cannot select either as a
  class skill.
- **Unresolved question:** which text governs the Jedi class skill list: the first printing, or the October 2008 errata?
- **Options:** (a) errata: add Jump and Mechanics to the Jedi `class_skills` in `packs/classes.db` and the core class-skill authority, and
  revise the progression test; (b) first printing: keep `packs/classes.db` and correct the two `packs/skills.db` flags to false.
  **Recommended ruling:** none.
- **Implementation impact:** data-only either way (`class_skills` is exempt from the class fingerprint baseline). Pinned by
  `tests/skill-engine-cutover-stage6-skill-uses.test.mjs` (the ledger reports Jump and Mechanics as the only class-access disagreements)
  until ruled.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### SKL-CUT-RD-004 Jedi class skills: RULED (owner, 2026-12-09; entry above preserved unchanged)
- **Ruling:** option (a). The official *Star Wars Saga Edition Errata* (October 2008; corrections against Core Rulebook pp. 38, 59 and
  62) takes precedence over the first printing. Jump and Mechanics are Jedi class skills. Being a class skill does not make a skill
  trained.
- **Implementation:** the Jedi `class_skills` in `packs/classes.db` gain Jump and Mechanics (the `packs/skills.db` flags already agreed);
  `tools/lib/core-class-skills-authority.mjs` records the errata; `tests/progression-data-jedi-class-skills.test.mjs` now asserts both are
  granted (its first-printing assertion is recorded in the cutover failure ledger); the skill data ledger reports no class-access
  disagreements and `tests/skill-engine-cutover-stage6-skill-uses.test.mjs` pins that. Chargen, level-up, skill training and Skill Use
  permission read class skills from `packs/classes.db` through ClassesRegistry, so no consumer holds a separate copy.
- **Status:** resolved · **Implementing commit:** recorded in the Skill Engine cutover log (`docs/audits/skill-engine-hard-cutover.md`).

## AUD-RQ-FEA-013 — Combat + Skills feats whose printed Benefit is not available or not consistent in the repository (registered 2026-12-09, Combat + Skills feat batch 5a)
- **Decision ID:** AUD-RQ-FEA-013 · **Rules domain:** feats (species, droid and defense feats) · **Decision authority:** project owner
- **Evidence:** the canonical feat census (`pub.content.status`) classes each feat below as not source-verified. The repository holds only a
  one-line summary or an inconsistent record, so the complete printed Benefit (conditions, values, duration, limits) cannot be confirmed:

  | Feat | Source (book, page) | Census class | What the repository has |
  |---|---|---|---|
  | Binary Mind | Rebellion Era CG p.31 | DESCRIPTION_INCOMPLETE_SUMMARY_ONLY | "Enemies must roll twice, keeping the lower result, on Mind-Affecting effects" |
  | Darkness Dweller | Rebellion Era CG p.31 | DESCRIPTION_INCOMPLETE_SUMMARY_ONLY | "Impose a penalty to Stealth checks made when close to you" (no value or range) |
  | Lasting Influence | Rebellion Era CG p.34 | DESCRIPTION_INCOMPLETE_SUMMARY_ONLY | "After a successful Persuasion check, gain a bonus to future Persuasion checks" (no value or duration) |
  | Quick Comeback | Rebellion Era CG p.34 | DESCRIPTION_INCOMPLETE_SUMMARY_ONLY | "Recover quickly after being moved down the Condition Track by damage"; a runtime handler (`QUICK_COMEBACK_SINGLE_SWIFT_RECOVERY`, damage-resolution-engine.js) encodes a single swift-action recovery whose source is not verified |
  | Logic Upgrade: Self-Defense | KOTOR CG p.34 | DESCRIPTION_ERROR | "+2 to the Defense of your choice for 1 round"; the inventory summary adds once per encounter, a reaction and a morale type |
  | Tumble Defense | KOTOR CG p.35 | SOURCE_INTERNAL_CONFLICT_AND_PREREQUISITE_LINE_ERROR | the Benefit (add BAB to the Tumble DC; AoO on failure; not while flat-footed) conflicts with another part of the source, and the prerequisite line is wrong |
  | Wilderness First Aid | Unknown Regions p.28 | no canonical content record | Benefit present in the pack only |

- **Confirmed behavior:** only what each summary states. Nothing beyond it is implemented or claimed.
- **Unresolved question:** for each feat, what is the complete printed Benefit (and, for Tumble Defense, which part of the source governs)?
- **Options:** supply the printed Benefit text per feat (source verification), or rule which conflicting text governs. **Recommended ruling:** none.
- **Implementation impact:** each feat stays `DEFERRED_RULES_REVIEW` in `data/audits/phase-5c-ratchet/feat-convergence-review.json` and
  cannot reach a COMPLETE coverage status. Existing runtime behavior is unchanged: Quick Comeback's handler and the unconsumed Tumble Defense
  resolver are left as they are until the text is verified.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-FEA-014 — Metamorph: does the size change itself apply, or only the listed modifiers? (registered 2026-12-09, Combat + Skills feat batch 5b)
- **Decision ID:** AUD-RQ-FEA-014 · **Rules domain:** feats (species) · **Feature:** Metamorph · **Source:** Scum and Villainy p.23
  (text matches) · **Decision authority:** project owner
- **Evidence (paraphrased):** as a full-round action while using Shapeshift, increase or decrease your size by one step, for a number of
  rounds per day equal to your Constitution score.
  - If you become Small: +1 size bonus to Reflex, +5 size bonus on Stealth, carrying capacity three-quarters.
  - If you become Large: −1 Reflex, −5 Stealth, carrying capacity doubled, +5 size bonus to Damage Threshold, reach +1 square.
- **Confirmed behavior:** the listed values, the full-round action, the Shapeshift prerequisite, and the Constitution-score rounds per day.
- **Unresolved question:** the listed values equal the standard Small and Large size consequences. Should Metamorph:
  - (a) change the character's size category, so that every size-derived rule follows (the listed values among them) and nothing is added
    a second time; or
  - (b) apply only the listed modifiers, leaving the size category unchanged for other rules (grapple size, weapon size, squeezing)?
- **Secondary question:** the text names only the Small and Large results (it assumes a Medium base). How do other base sizes resolve?
- **Current runtime (`SpeciesActivatedAbilityEngine.useShapeshift`):** it does both. It overrides `system.traits.size` and adds the listed
  values.
  - The size helpers read `system.size` before `traits.size`, so whether the override takes effect depends on the actor's data. Under (a)
    it double-counts.
  - The Stealth value is written to an unread key (ECG-026), so it never applies, although the chat card announces it.
  - The Reflex value is written to `defenses.reflex.species` (species bucket, not size).
  - The rounds-per-day budget is not tracked: each use lasts Constitution rounds.
- **Options:** (a) or (b) as above. **Recommended ruling:** none.
- **Implementation impact:** Metamorph stays `DEFERRED_RULES_REVIEW` in `feat-convergence-review.json`. The runtime is left unchanged until
  ruled, because changing it means choosing (a) or (b).
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-SKL-002 — Skilled Advisor: which Skill Check receives the bonus? (registered 2026-12-09, Skill Engine interaction review)
- **Decision ID:** AUD-RQ-SKL-002 · **Rules domain:** talents (skills) · **Feature:** Skilled Advisor · **Source:** Saga Edition Core Rulebook p.40 (repository talent record) · **Decision authority:** project owner
- **Evidence (repository talent text, paraphrased):** a full-round action advising an ally grants a +5 bonus on their next Skill Check
  (+10 if you spend a Force Point). The ally must be able to hear and understand you. You cannot advise yourself. Mind-Affecting.
- **Confirmed behavior:** +5 (+10 with a Force Point), a full-round action, an ally only, Mind-Affecting.
- **Unresolved question:** the bonus applies to "their next Skill Check".
  - Is it the ally's next check of any skill, consumed when made?
  - Or a skill named when advising? The current code asks for a skill and applies the bonus to it for one round.
- **Current runtime:** writes `system.skills.<chosen>.bonus`, which no skill reader consumes (ECG-026). The bonus never applies, although
  the chat card announces it.
- **Options:** (a) next check of any skill, consumed on use; (b) the skill named when advising, consumed on use; (c) the named skill for one
  round (current code). **Recommended ruling:** none.
- **Implementation impact:** the effect stays as is until ruled. It then moves to an EffectIntent (one-shot or timed, per the ruling).
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-SKL-004 — Aid Another: do several simultaneous aiders stack? (registered 2026-12-09, feat workstream 1, team feats)
- **Decision ID:** AUD-RQ-SKL-004 · **Rules domain:** skills (Aid Another) · **Feature:** Aid Another (Skill Check or Ability Check) and the Galaxy at War team-feat riders (Technical Experts, Slicer Team, Tireless Squad, Wilderness Specialists, Medical Team) · **Source:** Saga Edition Core Rulebook, Aid Another (p.151, the page the Core text cites); Scavenger's Guide to Droids (HKB-3 droid text) · **Decision authority:** project owner
- **Evidence (paraphrased):** a successful aid check (10 or higher) grants the aided character "a +2 bonus on her check"; no bonus type is printed. The team feats replace +2 with +4 when the aided ally has the feat. The Core text read offline does not say whether two aiders each grant the bonus. The HKB-3 droid entry says multiple droids "stack" their aid bonuses, which suggests stacking is not the default.
- **Confirmed behavior:** one successful aid grants +2 (+4 with the team feat), untyped.
- **Unresolved question:** may one check receive aid from more than one ally, and if so do the bonuses stack?
- **Options:** none established by the sources read.
- **Recommended ruling:** none.
- **Implementation impact:** the Skill Engine accepts a single declared `aidedByAlly` input (one aid). Multiple aiders are not modeled until ruled.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-SKL-005 — Stealth: the printed penalty for moving more than your speed (registered 2026-12-09, feat workstream 1, Covert Operatives)
- **Decision ID:** AUD-RQ-SKL-005 · **Rules domain:** skills (Stealth) · **Feature:** Covert Operatives secondary clause (reduce Stealth movement penalties by 2) · **Source:** Saga Edition Core Rulebook, Stealth skill (Sneak); Galaxy at War p.64 area (Covert Operatives) · **Decision authority:** project owner
- **Evidence (paraphrased):** Core: moving more than your speed in a round imposes a penalty on Stealth; moving more than twice your speed imposes a -10 penalty. In the only offline copy of the Core text the first value is not legible (OCR). The owner already approved supporting a declared movement band (HP-Q2).
- **Confirmed behavior:** more than twice speed = -10; Covert Operatives reduces the penalties by 2.
- **Unresolved question:** the printed value of the penalty for moving more than your speed (not more than twice). It is not confirmed from the page, and the engine must not assume it.
- **Options:** none: a legibility gap, not a conflict.
- **Recommended ruling:** none. The owner can read the value from the printed page.
- **Implementation impact:** the declared Stealth movement band (HP-Q2) and the Covert Operatives reduction stay unimplemented until the value is supplied.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-SKL-006 — Expert Briber: the printed Benefit and the chapter summary disagree (registered 2026-12-09, feat workstream 1, skill-use feats)
- **Decision ID:** AUD-RQ-SKL-006 · **Rules domain:** skills (Persuasion) · **Feature:** Expert Briber · **Source:** Galaxy of Intrigue p.27 · **Decision authority:** project owner
- **Evidence (paraphrased):** the detailed printed Benefit reduces by 10 the DC to reduce the price of the item haggled over when using the Haggle application of Persuasion. The chapter summary describes the feat more broadly as reducing the time and cost of bribery attempts.
- **Confirmed behavior:** the Haggle application: DC to reduce the price is reduced by 10.
- **Unresolved question:** whether the feat also applies to a "Bribery" application or to time, as the summary says. The pack declaration currently lists both Haggle and Bribery.
- **Options:** (a) the detailed Benefit only (Haggle price DC -10); (b) the summary's broader reading. Both are printed in the same source.
- **Recommended ruling:** none.
- **Implementation impact:** nothing reads the declaration (table-resolved); the declared applications are not changed until ruled, and the feat is not certified.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

### Resolution record — AUD-RQ-SKL-006 (2026-12-09; original entry above preserved unchanged)
- **Resolved by the certified canonical record, not by a new ruling:** `data/canonical/feats.json` certifies for Expert Briber (Galaxy of Intrigue p.27) that direct PDF inspection confirms the detailed rule is Haggle-only, and that the "Haggle or Bribery" wording is a repository error. Under the owner's canonical-authority clarification (2026-12-09), a source-certified discrepancy between the canonical rules and production metadata is a data-correction task.
- **Applied:** the pack benefit, summary and declaration now say Haggle only (reduce by 10 the DC to reduce the price). Status: resolved; implemented as manual resolution in this workstream's commit.

## AUD-RQ-FEA-015 — Shake It Off: does the Recover action's persistent-condition prohibition apply? (registered 2026-12-10, Combat + Skills feat batch 6)
- **Decision ID:** AUD-RQ-FEA-015 · **Rules domain:** feat / condition track · **Feature:** Shake It Off · **Source:** Saga Edition Core Rulebook p.88 (feat); Recover action, Core Rulebook p.148-149 · **Decision authority:** project owner
- **Evidence (paraphrased):** the feat lets you spend two swift actions instead of three swift actions to move +1 step along the condition track; its Normal line says it takes three swift actions to move +1 step. The Recover action spends three swift actions, in the same round or across consecutive rounds, to move +1 step, and the printed Recover text says you cannot use the recover action while affected by a persistent condition.
- **Confirmed behavior:** two swift actions instead of three, for one step up the track.
- **Unresolved question:** (1) whether the Recover action's persistent-condition prohibition also applies when the step is taken through Shake It Off; (2) whether the two swift actions may be spent across consecutive rounds, as Recover allows for its three.
- **Options (source-supported):** (a) Shake It Off is the Recover action with a reduced cost, so the prohibition and the consecutive-rounds allowance both carry; (b) the feat text does not mention either, so neither carries. Both readings are consistent with the printed words.
- **Recommended ruling:** none.
- **Implementation impact:** `ConditionTrackFeatActions.shakeItOff` currently spends both swift actions at once and does not check a persistent condition (it does not apply the Recover prohibition). Only the persistent-condition check and the two-round spend are blocked; the two-swift cost and the +1 step are implemented and tested (`tests/shake-it-off-condition-recovery.test.mjs`). The feat is not certified.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-FEA-016 — Fortifying Recovery: when is the Recover action "taken" for the bonus Hit Points? (registered 2026-12-10, Combat + Skills feat batch 7)
- **Decision ID:** AUD-RQ-FEA-016 · **Rules domain:** feat / condition track / hit points · **Feature:** Fortifying Recovery · **Source:** Galaxy at War (feat); Recover action, Saga Edition Core Rulebook p.148-149 · **Decision authority:** project owner
- **Evidence (paraphrased):** the certified record says: when taking the Recover action, gain Bonus Hit Points equal to 2 x Constitution bonus (minimum 2); damage removes them first, leftovers are lost at encounter end, and Bonus Hit Points do not stack. The Recover action costs three swift actions, spent in the same round or across consecutive rounds, to move +1 step.
- **Confirmed behavior:** the amount (2 x Constitution bonus, minimum 2), damage-first absorption, encounter-end expiry and non-stacking.
- **Unresolved question:** whether the bonus is gained each time a swift action is spent toward Recover, once when the action is begun, or once when the three swift actions complete the step.
- **Options (source-supported):** (a) once, when the Recover action completes; (b) once, when it is begun. Both fit the printed words "when you take the Recover Action".
- **Recommended ruling:** none.
- **Implementation impact:** `ConditionTrackFeatActions.recover` (unprotected) has no bonus-Hit-Point step. Granting is blocked on this timing; the grant carrier question is recorded separately as ECG-033.

## ECG-025A-001 — Resolute Stance: duration of the +2 morale Will bonus (registered 2026-12-11, ECG-025 part A)
- **Decision ID:** ECG-025A-001 · **Rules domain:** feats (defense) · **Feature:** Resolute Stance · **Source:** Galaxy of Intrigue p.28 (certified canonical record) · **Decision authority:** project owner
- **Evidence (paraphrased):** when you Fight Defensively you gain a +2 morale bonus to Will Defense. If you make no attacks until your next turn you gain a +5 morale bonus to Will Defense until the start of your next turn. The record prints a duration only for the +5.
- **Confirmed behavior:** +2 morale to Will when Fighting Defensively; +5 morale to Will until the start of your next turn when no attacks are made. Same-type morale bonuses do not stack (highest applies).
- **Unresolved question:** how long does the +2 last? The text gives no duration for it.
- **Options:** none source-supported beyond the silence of the text. **Recommended ruling:** none.
- **Implementation impact:** the +5 is implemented through the timed-defense applier. The +2 is not applied automatically (no duration is assumed); it stays table-resolved. Resolute Stance is therefore PARTIAL until ruled.

## AUD-RQ-FEA-018 — Dodge: when does a designation end, and when may it be declared? (registered 2026-12-11, ECG-025 part C)
- **Decision ID:** AUD-RQ-FEA-018 · **Rules domain:** feats (combat) · **Feature:** Dodge (with Slippery Maneuver) · **Source:** Saga Edition Core Rulebook p.84; Scum and Villainy p.24 · **Decision authority:** project owner
- **Evidence (paraphrased):** during your turn you designate an opponent and gain +1 dodge to Reflex against attacks from that opponent; you can select a new opponent on any action; the bonus is lost whenever you lose your Dexterity bonus; dodge bonuses stack. Slippery Maneuver applies Dodge against attacks from two opponents.
- **Confirmed behavior:** +1 dodge, per designated opponent, vs that opponent's attacks only; replaced by a new selection; lost with the Dex bonus; stacks with other dodge bonuses (Mobility +5 against movement-provoked attacks of opportunity); two designations with Slippery Maneuver.
- **Unresolved question:** the text does not state when a designation ends (until replaced, end of the turn, end of the encounter) nor whether it can be made only on your own turn when the attack comes later. It also does not say whether the bonus applies to non-attack Reflex comparisons (area effects, Force powers).
- **Options:** none supported beyond the printed text.
- **Current runtime (ECG-025 part C):** no automatic expiry and no turn check. The designation is a declared fact (player-declared or GM-confirmed) kept per encounter (or `table` scope with no combat) until replaced or cleared; the bonus is applied only at attack-roll hit determination. These are table-adjudicated, not rulings. **Recommended ruling:** none.
- **Implementation impact:** expiry and non-attack Reflex comparisons stay unimplemented until ruled. Dodge/Mobility are not certified by this entry.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-TAL-001 — Indomitable: interaction with persistent conditions and the per-day use count (registered 2026-12-11, unified feat/talent campaign, F11)
- **Decision ID:** AUD-RQ-TAL-001 · **Rules domain:** talents (Condition Track) · **Feature:** Indomitable (canonical id `b8aaf500d3069938`) · **Source:** certified canonical record (`packs/talents.db`, `data/canonical/talents.json`) · **Decision authority:** project owner
- **Evidence (paraphrased):** once per day, as a swift action, move +5 steps along the condition track; this does not remove any persistent conditions affecting you; the talent can be selected multiple times, each time granting one additional use per day.
- **Confirmed behavior:** swift action; +5 steps up the track; persistent conditions are not removed by it; one use per day per selection.
- **Unresolved question:** the V2 Condition Track models persistence as a single boolean that blocks improvement entirely. The printed text says Indomitable "does not remove" persistent conditions, but does not say whether the +5 steps still apply while a persistent condition is present, or how many of the steps are lost to it.
- **Options (source-supported):** none established by the certified text alone.
- **Recommended ruling:** none.
- **Implementation impact:** an Indomitable executor (swift action, +5 steps, per-day tracking) is not implemented; the per-day clock authority is a separate dependency.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-TAL-002 — Hardiness: reduction of the Recover action and its relation to Shake It Off (registered 2026-12-11, unified feat/talent campaign, F11)
- **Decision ID:** AUD-RQ-TAL-002 · **Rules domain:** talents (Condition Track) · **Feature:** Hardiness (canonical id `038fcce2b039ece5`) · **Source:** certified canonical record · **Decision authority:** project owner
- **Evidence (paraphrased):** you can spend a Force Point to reduce the number of Swift Actions it takes you to move +1 step along the Condition Track by one. Shake It Off (Core Rulebook p.88) also reduces that count; its own open question is AUD-RQ-FEA-015.
- **Confirmed behavior:** a Force Point spend reduces the swift-action count of a +1 step recovery by one.
- **Unresolved question:** whether the reduction applies per Recover action (and per Force Point), and whether it combines with Shake It Off to reach one Swift Action or is applied to the already reduced count.
- **Options (source-supported):** none established by the certified text alone.
- **Recommended ruling:** none.
- **Implementation impact:** no Hardiness executor; `ConditionTrackFeatActions.recover` and `shakeItOff` are unchanged.

## AUD-RQ-SKL-007 — Logic Upgrade: Skill Swap: what the swap grants, how long it lasts, how it ends (registered 2026-12-10, F05 skill-use workstream)
- **Decision ID:** AUD-RQ-SKL-007 · **Rules domain:** feats (skills) · **Feature:** Logic Upgrade: Skill Swap · **Source:** Scavenger's Guide to Droids p.22 (canonical record, status DESCRIPTION_ERROR_MAJOR_MECHANICS_CONTRADICTION) · **Decision authority:** project owner
- **Evidence (canonical record, paraphrased):** choose a skill you are not trained in, other than Use the Force. As a full-round action swap it
  for one trained skill. The original skill's benefit is lost while swapped. The swapped-in skill remains untrained: no trained bonus, no
  trained-only options, normal half-level plus ability. If you later become trained in the selected skill, choose another. Repeatable for different skills.
- **Confirmed behavior:** full-round action; original trained skill loses its benefit while swapped; the swapped-in skill is not treated as trained.
- **Unresolved question:** the certified shape does not say (a) what the swap gives a droid whose swapped-in skill stays untrained (use of the
  skill at all, as opposed to nothing?), (b) how long a swap lasts, or (c) how or at what action cost it is reversed.
- **Options:** none supported by the certified evidence. **Recommended ruling:** none.
- **Implementation impact:** the runtime swap state is blocked (ECG-034). The protected derived-skill code currently treats the chosen
  skill as trained, which the certified text contradicts. The feat stays unresolved; no speculative mechanic added.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).


## AUD-RQ-FEA-017 — Assured Attack: which dice are "damage dice" for the lowest-die reroll? (registered 2026-12-11, Amendment 02 Part 1; owner confirmation requested)
- **Decision ID:** AUD-RQ-FEA-017 · **Rules domain:** feat / damage · **Feature:** Assured Attack · **Source:** Rebellion Era Campaign Guide p.28 · **Decision authority:** project owner
- **Evidence (paraphrased):** whenever you deal damage to a target with an attack and you roll multiple damage dice, you can reroll the lowest damage die, but you must keep the second result, even if it is worse.
- **Confirmed behavior:** optional (the player can reroll); applies when more than one damage die is rolled; the lowest die is rerolled; the second result is kept even if worse.
- **Unresolved question:** whether "damage dice" means every die in the attack's damage roll (weapon, Sneak Attack and other talent dice, extra dice) or only the weapon's own dice, and whether damage riders that are rolled as separate damage events are included. The printed text says "damage dice" and does not say "weapon".
- **Options (source-supported):** (a) every die rolled in the attack's damage roll; (b) weapon dice only. A separately rolled damage rider is a different roll under either option.
- **Recommended ruling:** none.
- **Implementation impact:** the executor currently implements (a), the literal printed term and the owner review of PR #1199 (finding 3), without choosing between sources; confirm or restrict. No other mechanic depends on it.
- **Status:** `DEFERRED_RULES_REVIEW` (owner confirmation of the interpretation) · **Resolution:** (blank until approved).

### Resolution record — AUD-RQ-FEA-017 (owner ruling 2026-12-11, PR #1199 review; the entry above is preserved unchanged)
- **Status:** `RESOLVED` · **Decision authority:** project owner · **Ruling date:** 2026-12-11.
- **Decision:** "damage dice" means ALL damage dice in the same qualifying damage roll. The player may choose whether to reroll, must keep the second result even if worse, and may select from every actual, active die contributing damage to that same attack damage roll, including eligible extra dice from talents and feats. Flat modifiers are not dice; separate damage events and rolls are not part of the roll; there is one reroll opportunity per attack damage roll; attack and check dice are never rerolled. Example: a roll of 2d8 weapon damage plus 1d6 bonus damage qualifies, and if the d6 is lowest the player may reroll the d6.
- **Implemented in:** `scripts/engine/combat/damage-die-reroll.js` (implementation behavior already matched the ruling), `tests/damage-die-reroll-executor.test.mjs` (one-weapon-die-plus-one-extra-die case, the 2d8+1d6 example, once per roll). PR #1199, commit on `claude/project-thread-3whgc8` following 55917df9e.
- **Still open (not part of this ruling):** live Foundry v13 evaluated-Roll, chat and Apply Damage behavior (`FOUNDRY_TESTED` not claimed); Assured Attack is not certified complete (needs a validator contract type for damage-die rerolls).

## AUD-RQ-FEA-019 — Poison Resistance: does "half damage" cover Condition Track movement and other poison effects? (registered 2026-12-11, unified feat/talent campaign, F09)
- **Decision ID:** AUD-RQ-FEA-019 · **Rules domain:** feat / poison · **Feature:** Poison Resistance · **Source:** Knights of the Old Republic Campaign Guide p.34 (certified record in `data/canonical/feats.json`) · **Decision authority:** project owner
- **Evidence (paraphrased):** you gain a +5 bonus to your Fortitude Defense when attacked by Poison; if the attack succeeds, you take only half damage.
- **Confirmed behavior:** +5 to Fortitude Defense against a Poison attack; on a successful Poison attack, half damage. Implemented: the +5 (read from the feat's `passiveStateRules`, `DEFENSE_BONUS_AGAINST_POISON`) and half of the poison's Hit Point damage, rounded down (`HALF_DAMAGE_FROM_POISON`), in `PoisonEngine`.
- **Unresolved question:** poisons in the engine can also move the target along the Condition Track and apply side effects (skill penalties, Dark Side increases). The printed text says only "damage". Whether any of those are also reduced is not stated.
- **Options (source-supported):** (a) only Hit Point damage is halved (the literal word); (b) Condition Track steps are also reduced. The certified text supports (a) directly and does not establish (b).
- **Recommended ruling:** none.
- **Implementation impact:** Condition Track movement and side effects from a poison attack are currently NOT reduced for a Poison Resistance holder.
- **Status:** `DEFERRED_RULES_REVIEW` (for the non-Hit-Point portion only) · **Resolution:** (blank until approved).

### ECG-025A-001 Resolute Stance — RESOLVED (owner adjudication, 2026-12-11, PR #1200 review)
- **Ruling:** the +2 morale to Will is not given an independent printed duration. By owner adjudication grounded in the printed wording ("when you Fight Defensively"), it follows the lifecycle of the Fight Defensively action: it starts with the stance and ends at the start of the actor's next turn. The conditional +5 (no attacks) supersedes the +2 (same type, never +7) and keeps its printed until-start-of-next-turn expiration. If the actor attacks afterwards, the +5 is retracted.
- **Not a printed +2 duration:** recorded as an owner adjudication.
- **Implementation:** canonical entry carries `duration: untilStartOfNextTurn` (data/canonical/feats.json, pack rebuilt); `timed-defense-bonuses.js` (`retractTimedDefenseBonuses`, `swse.attack-resolved` hook); tests in `tests/ecg-025a-timed-defense-bonuses.test.mjs`. Implementing commit: the ECG-025 PR #1200 head following 2a78f207.

### AUD-RQ-FEA-018 Dodge — RESOLVED (owner ruling, 2026-12-11, PR #1200 review)
- **Ruling:** one designated opponent (two with Slippery Maneuver), designated on the owner's own turn; a new designation may replace the existing one with any action, no extra action cost. It stays in effect between turns against that opponent's Reflex-targeting attacks until replaced or the encounter ends; it is not expired at the end of the owner's turn. Without a combat tracker, explicit GM/player declaration is allowed. Own-turn timing is enforced when a started combat reliably names the current combatant; invalid selections fail closed. Dex denial respected; Dodge and Mobility dodge bonuses stack.
- **Implementation note:** a GM-confirmed declaration is accepted off-turn (hybrid policy, GM authority); the ruling text does not address this, so flag it if you want it stricter.
- **Implementation:** `scripts/engine/combat/dodge-designation.js` (`planDodgeDesignation`), `tests/ecg025c-designated-dodge-and-aoo.test.mjs`.
- **Follow-up owner decision (2026-12-11, PR #1200):** an off-turn GM-confirmed Dodge designation is allowed as an explicit GM adjudication/override, not as a player timing opportunity; ordinary player declarations stay own-turn-only. A user-supplied `source: 'gm-confirmed'` string is not authority: the engine requires the acting user to be a GM (`isGM`), for both Dodge designation and timed defense bonuses (tests added).

## AUD-RQ-PRQ-EXT6-001 — Shield Surge: printed prerequisite wording versus the repository record and the owner's structure (registered 2026-12-11, EXT-6 follow-up)
- **Decision ID:** AUD-RQ-PRQ-EXT6-001 · **Rules domain:** feats (prerequisites) · **Feature:** Shield Surge · **Source:** Scavenger's Guide to Droids p.25 (record cites p.25; text located in the project TXT).
- **Evidence (paraphrased):** the printed prerequisite names a Droid, or a cyborg with a scomp link or similar direct data link with the vehicle, plus training in Mechanics. The repository record and the owner's 2026-12-11 structure say "Droid or Cyborg Hybrid, Trained in Mechanics" and omit the data-link qualifier.
- **Confirmed behavior:** an alternative identity requirement AND Trained in Mechanics; neither identity bypasses Mechanics.
- **Unresolved question:** whether the data-link qualifier is part of the canonical prerequisite, and what evidence identifies a "cyborg"/Cyborg Hybrid (open under CAE-003). The grammar also has no droid or data-link leaf.
- **Options (source-supported):** none beyond the printed text.
- **Recommended ruling:** none.
- **Implementation impact:** Shield Surge stays uncompiled; the legacy parser still lets a Droid skip Mechanics (pre-existing behavior, not worsened by #1203).
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank until approved).

### AUD-RQ-PRQ-EXT6-001 — owner ruling recorded (2026-12-11, appended; the original entry above is unchanged)
- **Ruling (project owner):** the direct-data-link requirement is part of Shield Surge's printed prerequisite. Required: droid or cyborg qualification, training in Mechanics, and a scomp link or equivalent direct data link to the vehicle, checked against the specific vehicle at use time. "Cyborg Hybrid" is not substituted for the printed term "cyborg" until the canonical equivalence is established. For project implementation the link is required for either character type.
- **Disposition:** Shield Surge is NOT compiled into the static prerequisite grammar (no droid/cyborg/data-link leaves, and the link is a contextual equipment check). It stays unresolved until the correct authorities can express it. The earlier "(Droid OR Cyborg Hybrid) AND Mechanics" shape is superseded and must not be compiled. Cyborg evidence remains open under CAE-003.
- **Status:** ruling recorded; implementation `DEFERRED` pending the authorities above. No code changed.

### AUD-RQ-PRQ-EXT6-001 — owner direction on execution category (2026-12-14, appended; earlier entries unchanged)
- **Direction (project owner):** Shield Surge is `DECLARED_CONTEXT`. Automatically validate the character requirements wherever authoritative data exists (droid or qualifying cyborg under canonical definitions; trained in Mechanics). Scomp/equivalent link equipment is informational where equipment data exists. That a direct connection to the specific vehicle is currently established is declared by the player and adjudicable by the GM; no connection-tracking engine (cables, ports, proximity, stability). With the declaration made, the benefit executes through the appropriate engine.
- **Boundaries:** no special-case evaluator; the requirement is not weakened to make it compile; Shield Surge stays out of the static prerequisite grammar. Prerequisites for a reusable canonical droid/cyborg classification and a reusable vehicle-link predicate/declaration are noted as shared capabilities. A single reusable contextual-confirmation control (not one dialog per feat) is recorded as a future UI interface need; nothing was implemented here.
- **Status:** direction recorded; implementation pending those shared capabilities and the existing Shield Surge runtime family. Cyborg-hybrid equivalence stays open under CAE-003.

### AUD-RQ-PRQ-EXT6-001 — clarification (2026-12-14, PR #1206 review; corrects the wording of the entry above, which is kept for history)
- **Correction:** the "vehicle-link predicate" mentioned above is NOT an automated predicate. The direct connection to the specific vehicle is a **player-declared** contextual fact (`DECLARED_CONTEXT`), adjudicable by the GM. No automated link predicate, connection-tracking system or special-case prerequisite evaluator is authorized.
- **Actual blockers:** the shared reusable declared-context interface, canonical droid/cyborg classification, and the Shield Surge mechanical execution. CAE-003 (cyborg-hybrid equivalence) stays open separately. Shield Surge becomes an acceptance case of the declared-context interface when it exists.

## F08-PRQ-001 — Sport Hunter: stored prerequisite differs from the printed prerequisite (registered 2026-12-14, F08 review, PR #1209)
- **Decision ID:** F08-PRQ-001 · **Rules domain:** feats (prerequisites) · **Feature:** Sport Hunter · **Source:** Galaxy at War p.25 (canonical record, status PREREQUISITE_ERROR) · **Decision authority:** project owner
- **Evidence (canonical record, paraphrased):** the printed prerequisite is "Proficient with weapon used". The repository stores "Weapon Proficiency (Pistols) or Weapon Proficiency (Rifles)".
- **Confirmed behavior:** the four benefits are weapon-specific and execute once (tests/feat-f08-sport-hunter.test.mjs). The prerequisite is not enforced as printed.
- **Unresolved question:** how a weapon-dependent prerequisite ("proficient with weapon used") is to be represented and evaluated by PrerequisiteEvaluator; this is a canonical prerequisite correction, not a runtime workaround.
- **Options:** none beyond the printed text. **Recommended ruling:** none.
- **Implementation impact:** no runtime change in PR #1209. The correction must go through the canonical prerequisite correction path (canonical feats record, feat-prerequisite-authority, pack rebuild) once authorized.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

### F08-PRQ-001 Sport Hunter — RESOLVED (owner ruling, 2026-12-14, PR #1209 review)
- **Ruling:** the printed prerequisite (Galaxy at War p.25, PDF p.26) is "Proficient with weapon used". The stored "Weapon Proficiency (Pistols) or Weapon Proficiency (Rifles)" is not equivalent. Proficiency from any origin (class, species, feat) counts. Pistol proficiency without rifle proficiency gives the pistol benefits only; a qualifying weapon without proficiency gets no Sport Hunter benefit; proficiency gained later with another qualifying weapon enables it without re-selecting the feat. No permanent weapon specialization is chosen. Where progression cannot express the contextual prerequisite, record manual verification instead of an approximation. No protected combat modification authorized.
- **Implemented (canonical-data follow-up):** canonical record, generated pack/catalog, static prerequisite authority and generated prerequisite index carry "Proficient with weapon used"; the legacy prerequisite parser records "proficient with weapon used / weapon you are using" as `unknown_advisory` (manual verification) instead of mis-compiling it to a weapon group, which would have blocked every actor. Tests: `tests/feat-f08-sport-hunter-prerequisite.test.mjs` (data, evaluator, existing V2 proficiency authority for class-granted / mixed pistol-rifle / unproficient weapon).
- **Still open (engine contract gap, not implemented):** ruling items 3-4. Selection-time "at least one qualifying weapon" is recorded as manual verification. The attack-time gate (no Sport Hunter benefit for a weapon without proficiency) needs a proficiency predicate in the protected CombatOptionResolver (`ruleAppliesToWeapon`); until an owner-approved protected amendment lands the benefits still apply regardless of proficiency, pinned by a gap-evidence assertion in the test. Proposed amendment: add `requiresProficientWeapon` to `ruleAppliesToWeapon`, evaluated through the existing weapon-runtime proficiency resolver, then declare it on the four Sport Hunter rules.
- **Implementing commit:** the follow-up PR for branch `claude/f08-sport-hunter-prereq` (stacked on #1209).

## AUD-RQ-EEW-007 — Attack reroll "keep the better" with equal totals (registered 2026-12-14, EXT-8c)
- **Decision ID:** AUD-RQ-EEW-007 · **Rules domain:** feats (attack rerolls) · **Feature:** keep-better attack rerolls (all feats and talents declaring `outcome: keepBetter`) · **Source:** Core Rulebook p.92 (Force Point bonus applies to a single attack roll); the keep-better wording is per feature · **Decision authority:** project owner
- **Evidence (paraphrased):** the owner ruling of 2026-12-14 (PR #1214) settles that an ordinary reroll excludes the original Force Point die and that keep-better compares the complete original total with the new total. It does not say which roll backs the result when the two totals are equal.
- **Confirmed behavior:** the higher complete total is kept. Equal totals are not addressed.
- **Unresolved question:** on equal totals, whether the original or the reroll is the kept attack. It matters only for which natural d20 drives automatic hit/miss and critical threat, since the total is identical.
- **Options:** none established by the printed text. **Recommended ruling:** none.
- **Implementation impact:** the handlers keep their existing behavior (the reroll is treated as kept on a tie). No new mechanic was added; the existing tie result is not claimed as certified.
- **Status:** ~~`DEFERRED_RULES_REVIEW`~~ RESOLVED 2026-12-14 · **Resolution:** see below.
- **Resolution (owner ruling, 2026-12-14, PR #1215 comment):** on equal totals the reroll is kept; a reroll under a must-accept rule is always kept; a higher total is kept whichever roll it is. The natural d20 of the kept roll drives automatic hit/miss and critical threat. Recorded as a project interpretation (the printed rules do not specify it). Implemented by the existing handlers (tie keeps the reroll); covered by `tests/ext8c-ordinary-attack-reroll.test.mjs` including natural 1 and natural 20 ties. Implementing commit: the EXT-8c (#1215) head following e60a29465.

## AUD-RQ-FEA-019 — Poison Resistance: does "half damage" include Condition Track movement? (registered 2026-12-11, poison-engine authority review)
- **Decision ID:** AUD-RQ-FEA-019 · **Rules domain:** feats (defense/poison) · **Feature:** Poison Resistance · **Source:** Knights of the Old Republic Campaign Guide p.34 (canonical record, CANONICAL_TEXT_MATCHES_RULE)
- **Evidence (paraphrased):** +5 bonus to Fortitude Defense when attacked by Poison; if the attack succeeds, the character takes only half damage.
- **Confirmed behavior:** +5 Fortitude Defense against poison attacks; half damage on a successful poison attack.
- **Unresolved question:** whether "half damage" covers only hit-point damage, or also poison effects that move the target along the Condition Track or impose other side effects.
- **Options (source-supported):** none established by the certified text alone.
- **Recommended ruling:** none.
- **Implementation impact:** `PoisonEngine._poisonResistance` halves HP damage only (the literal word "damage"); Condition Track movement and side effects are untouched and are NOT claimed as handled. Both clauses are carried by the canonical `passiveStateRules` (DEFENSE_BONUS_AGAINST_POISON, HALF_DAMAGE_FROM_POISON).
- **Status:** `DEFERRED_RULES_REVIEW` (Condition Track scope only) · **Decision authority:** project owner · **Resolution:** (blank until approved).

### AUD-RQ-FEA-019 Poison Resistance — RESOLVED (owner ruling, 2026-12-14, PR #1204 review)
- **Original question preserved above** (Condition Track scope of "half damage"); status was `DEFERRED_RULES_REVIEW`.
- **Ruling (project owner, Doc):** Poison Resistance's half-damage benefit applies exclusively to hit-point damage. It does not reduce, halve, cancel or otherwise modify Condition Track movement caused by poison, persistent condition status, skill penalties or other poison side effects, or other separately defined effects of a successful poison attack. The +5 Fortitude Defense against poison attacks stands as published.
- **Authority note:** recorded as an explicit project interpretation, not as additional printed text (KOTOR Campaign Guide p.34).
- **Implementation:** `PoisonEngine._poisonResistance` / `_resolvePoisonDamage` already implement this; no Condition Track change required (PR #1204, `tests/poison-resistance-engine.test.mjs`).

## F05-RQ-001 to F05-RQ-004 — F05 skill-use feats: owner rulings (registered and resolved 2026-12-15, Wave 6A audit; append-only)
Source of the questions: `/mnt/project-files/f05/f05-skill-use-audit-2026-12-15.md` (read-only audit at main 1708da5a). Each question was raised as `DEFERRED_RULES_REVIEW` with no recommended ruling and is recorded here with the owner's ruling. Decision authority: project owner (Doc). Literal printed text is kept separate from owner interpretation below.

### F05-RQ-001 — Informer: prerequisite conflict between feat table and feat entry — RESOLVED (owner adjudication of conflicting sources)
- **Source:** The Force Unleashed Campaign Guide p.33 (canonical record status SOURCE_INTERNAL_CONFLICT).
- **Printed evidence (conflicting, both preserved):** the feat table lists "Trained in the Perception skill, Skill Focus (Perception)". The full feat entry lists "Trained in the Perception skill" only.
- **Ruling:** the prerequisite is **Trained in Perception**. The full feat entry takes precedence over the feat table.
- **Authority note:** owner adjudication between conflicting printed sources; the table's additional Skill Focus (Perception) is not enforced and remains documented as the conflicting evidence.
- **Implementation impact:** canonical and pack records already store "Trained in Perception"; the canonical prerequisite certification can now be completed with this ruling cited. No runtime change.

### F05-RQ-002 — Hyperblazer: what is halved and how — RESOLVED (owner adjudication of silent text)
- **Source:** Unknown Regions p.26 (benefit); Hyperspace Navigation Challenges table (tangle modifier +15 to DC). Printed: "reduce by half the calculation time and penalties on Use Computer checks for astrogation" when traversing the hyperspace tangle; also halves hyperspace mapping time.
- **Printed silence:** the text gives no rounding rule and no definition of "penalties" beyond the tangle context.
- **Ruling:** halve the **magnitude of penalties on Use Computer checks for astrogation, only when traversing the hyperspace tangle**. Round the reduced magnitude **down** to a whole number (example: -5 becomes -2). Penalties outside that context are unaffected. Calculation-time and mapping-time reductions are separate benefits.
- **Authority note:** owner adjudication of silent text (rounding and scope); the halving itself is printed.
- **Implementation impact:** the numeric clause is now specified (`MECHANIC_SPECIFIED`); no runtime exists; implementation is not part of the first F05 PR. Time reductions stay table-resolved.

### F05-RQ-003 — Combat Trickery: Force Point extension — RESOLVED (owner interpretation, not printed text)
- **Source:** Unknown Regions p.24. Printed: a successful check makes the target flat-footed against your next attack made before the end of your next turn; "you can spend a Force Point to extend your target's penalties until the end of the encounter".
- **Printed silence:** which penalties, and against whom, are not stated beyond the flat-footed effect.
- **Ruling:** the Force Point extends the successful feat's **flat-footed effect against the character using Combat Trickery** until the end of the encounter. It does not make the target flat-footed against other characters, remove unrelated defenses or extend unrelated penalties.
- **Authority note:** explicit owner interpretation of the published wording; not additional printed text.
- **Implementation impact:** remains **manual** until a combat-state authority can represent a targeted, encounter-duration condition safely (owner direction 2026-12-15). Flat-footed application itself is also manual in the first batch. No Force Point transaction is claimed.

### F05-RQ-004 — Informer and Cut the Red Tape: scope of "considered trained" — RESOLVED (owner interpretation, not printed text)
- **Sources:** The Force Unleashed Campaign Guide p.33 (Informer: considered trained in Gather Information "for the purpose of using this feat"); Galaxy of Intrigue p.27 (Cut the Red Tape: "for the purposes of this check").
- **Printed silence:** neither entry says whether this unlocks trained-only Gather Information applications (Quick Intel, Analysis, Find a Good Score).
- **Ruling:** **no general trained-skill unlock.** Informer treats the character as trained in Gather Information for using Informer; Cut the Red Tape does so for the substituted check. Neither grants universal Gather Information training or automatically unlocks other trained-only applications such as Quick Intel.
- **Authority note:** explicit owner interpretation; not additional printed text.
- **Implementation impact:** contextual training applies only inside the substituted check; no change to the derived Gather Information training state (DerivedCalculator untouched).

### Hideous Visage — source verification recorded (owner, 2026-12-15; not a rules question)
- **Source:** Scum and Villainy p.22 (PDF p.23), checked by the owner against the printed entry; this resolves the OCR gap in the searchable TXT (only a garbled table row survives there).
- **Confirmed printed mechanics:** prerequisite Shapeshift species trait; once per encounter, swift action; Deception check against one visible opponent's Will Defense; on success push the target 1 square away; the target takes a -1 attack penalty against you until the start of your next turn; mind-affecting fear effect.
- **Status:** `SOURCE_VERIFIED`. Runtime remains manual for the first F05 batch (owner approval 2026-12-15): the feat must show the correct trigger, cost, duration and consequence and must not be presented as automated.

### Manual closures approved for the first F05 batch (owner, 2026-12-15)
Intimidator, Hideous Visage and Combat Trickery's flat-footed application are approved for manual resolution. A manual closure must stay truthful and must not be marked automated because a chat card exists. Combat Trickery's Force Point extension stays manual (F05-RQ-003).

## Resolution record — AUD-RQ-FEA-020 — Grapple Resistance — RESOLVED (owner ruling, 2026-12-14, Wave 3 review)
- **Source:** Legacy Era Campaign Guide, Grapple Resistance. **Ruling:** the +5 applies to all opposed grapple checks, offensive and defensive; the separate +5 Reflex Defense applies against incoming Grab/Grapple attacks.
- **Implementation impact:** `collectContextualGrappleModifiers` (protected `scripts/combat/systems/grappling-system.js`) applies it only in resist modes, so attackGrapple, escapeGrapple and resistEscape get +0. Correction requires a separate Phase 5C amendment; NOT made in PR #1201. Needs one authoritative application, tests for offensive and defensive rolls, and no bonus on unrelated checks; update `tests/grab-grapple-resistance-channel-split.test.mjs` and the ledger line that calls it resist-only. `objectReflexBonus` clause has no reader.
- **Status:** RESOLVED (ruling) · implementation pending (protected amendment).

## Resolution record — AUD-RQ-FEA-021 — Rancor Crush — RESOLVED (owner ruling, 2026-12-14, Wave 3 review)
- **Source:** Legacy Era Campaign Guide, Rancor Crush. **Ruling:** the -1 Condition Track step applies once, through ConditionEngine/ActorEngine, only when a successful Pin and Crush are used as part of the same qualifying grapple resolution; not on every Crush by the holder and not on a later independent Crush against an already pinned target; a failed Pin or ordinary Crush does not qualify.
- **Implementation impact:** current `SWSEGrappling.crushPinnedOpponent` shifts on any Crush by the holder (`requiresConcurrentFeatUse` is declared and read by nothing). Fix belongs to the grapple authority (protected); positive and negative trigger tests required. Not made in PR #1201.
- **Status:** RESOLVED (ruling) · implementation pending (protected amendment).

## Resolution record — AUD-RQ-FEA-022 — Implant Training and the implant -2 Will Defense — RESOLVED (owner ruling, 2026-12-14, Wave 3 review)
- **Source:** Knights of the Old Republic Campaign Guide, Implant Training and implant equipment rules. **Ruling:** characters without Implant Training suffer -2 Will Defense with an applicable installed implant; characters with it do not. Implant Training also suppresses the additional Condition Track step. Preserve the existing conditional suppression (`ImplantRules.getWillDefensePenalty`, feat declaration `SUPPRESS_IMPLANT_WILL_PENALTY`); the feat's Benefit text is not rewritten.
- **Implementation impact:** none beyond tests: active implant with/without the feat, inactive implant, feat removal/disablement (F11/F09 tests pin the Condition Track step and the no-feat case).
- **Status:** RESOLVED.

## Resolution record — AUD-RQ-FEA-023 — Starship Tactics — canonical correction APPROVED and applied (owner, 2026-12-14)
- **Source:** Starships of the Galaxy p.20. **Ruling:** correct the page (30 to 20); keep 1 + Wisdom modifier (minimum 1) maneuvers on acquisition and on each repeat selection; duplicate maneuver selections allowed; add the permanent Wisdom modifier increase grant (maneuvers equal to the number of Starship Tactics selections); remove the misplaced Gunnery Specialist restriction (it stays under Gunnery Specialist's own identity).
- **Implementation:** `data/canonical/feats.json` production capture corrected, packs regenerated with `tools/build-feat-production.mjs`. Runtime: `scripts/utils/starship-maneuver-manager.js` already handles Wisdom increases (no second grant engine added). The dormant `starship-vehicle-feat-normalization-hooks.js` Gunnery Specialist substitution/limit declarations are unread and untouched; they belong to Gunnery Specialist's identity.
- **Status:** RESOLVED.

## Resolution record — AUD-RQ-FEA-024 — Desperate Gambit stacking — provisional project ruling (owner, 2026-12-14)
- **Source:** Scum and Villainy p.21 (printed text silent on stacking). **Ruling:** distinct uses with overlapping durations are cumulative; each use has its own identity and expiry; never applied twice for the same use. Explicit project ruling, not a printed rule; provisional.
- **Implementation:** `scripts/engine/feats/meta-resource-feat-resolver.js` (`deriveRerollPenaltyUseId`, idempotent `applyRerollReflexPenalty`), `tests/desperate-gambit-use-identity.test.mjs`. Once-per-turn remains table-tracked.
- **Status:** RESOLVED (provisional).

## AUD-RQ-EEW-001 — Informer: table and entry list different prerequisites (registered 2026-12-11, Engine Contract Extension workstream)
- **Decision ID:** AUD-RQ-EEW-001 · **Rules domain:** feat prerequisites · **Feature:** Informer (canonical id `f313d17068d1cdea`) · **Source:** The Force Unleashed Campaign Guide, entry p.33 (repository audit); feat table (Table 2-1), page not confirmed · **Decision authority:** project owner
- **Evidence (paraphrased):** the feat table row lists "Trained in the Perception skill, Skill Focus (Perception)"; the feat entry lists only "Trained in the Perception skill". Exact text and quotations: `docs/audits/engine-extension-rules-review-packet.md` section A.
- **Confirmed behavior:** both statements require training in Perception.
- **Unresolved question:** whether Skill Focus (Perception) is also a prerequisite.
- **Options (source-supported):** (a) the entry governs (trained only); (b) the table governs (trained plus Skill Focus). Both are printed in the same book.
- **Recommended ruling:** none.
- **Implementation impact:** canonical prerequisite record and index for Informer (eligibility only). The benefit itself is separately blocked (EXT-1).
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-EEW-002 — Starship Tactics: scope of the Gunnery Specialist "[gunner] maneuvers only" restriction (registered 2026-12-11, Engine Contract Extension workstream)
- **Decision ID:** AUD-RQ-EEW-002 · **Rules domain:** feat / starship maneuvers · **Feature:** Starship Tactics (`376d805d1b73f7e6`, Starships of the Galaxy p.20) with Gunnery Specialist (`70962165bed8e5ed`, Clone Wars Campaign Guide p.31) · **Decision authority:** project owner
- **Evidence (paraphrased):** Gunnery Specialist satisfies the Starship Tactics prerequisites but, without Pilot training and Vehicular Combat, limits the holder to [gunner] maneuvers "when you select starship maneuvers for Starship Tactics". Starship Tactics also grants maneuvers automatically when the Wisdom modifier permanently increases. Full quotations: rules packet section A.
- **Confirmed behavior:** the restriction applies when selecting maneuvers for the feat; the base feat grants 1 + Wisdom modifier per taking and a Wisdom-increase top-up.
- **Unresolved question:** whether the restriction reaches the automatic Wisdom-increase gains; whether it is evaluated per taking of the feat or continuously; how it behaves once the character later has Pilot training and Vehicular Combat.
- **Options (source-supported):** (a) literal "when you select" (selection events only); (b) a character-level qualification applying to every maneuver gained through the feat. Neither is stated.
- **Recommended ruling:** none.
- **Implementation impact:** the gunner restriction in the progression picker and in `StarshipManeuversEngine` / `starship-maneuver-hooks.js` is blocked. The unrestricted base feat is not blocked. Pack record defect D1 (merged Gunnery clause, missing Wisdom sentence, p.30 vs p.20) is a separate source correction.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-EEW-003 — Tactical Genius: end-of-round timing and the scope of "an attack roll" (registered 2026-12-11, Engine Contract Extension workstream)
- **Decision ID:** AUD-RQ-EEW-003 · **Rules domain:** feat / starship maneuvers · **Feature:** Tactical Genius (`da8e272f5dae09b9`) · **Source:** Starships of the Galaxy p.21 (feat); Chapter 2 "Regaining Starship Maneuvers" (page not confirmed) · **Decision authority:** project owner
- **Evidence (paraphrased):** the feat restores all spent starship maneuvers at the end of any round in which the holder rolls a natural 20 on an attack roll; its Normal line says only a natural 20 on a Pilot check to activate a maneuver restores them normally, at the end of the holder's turn.
- **Confirmed behavior:** trigger is a natural 20 on an attack roll; printed timing is the end of the round.
- **Unresolved question:** the audit finds the words explicit; the owner is asked to confirm the literal reading (end of the round, after all combatants have acted; any attack roll, not only starship-scale or Pilot-based attacks) and whether the base Pilot-check trigger still applies to the holder.
- **Options (source-supported):** the literal reading only; no other reading is supported by the text.
- **Recommended ruling:** none.
- **Implementation impact:** no consumer exists. A round-end recovery trigger or a declared table recovery is blocked on confirmation; `SuiteInstanceRecovery` is the existing recovery authority.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-EEW-004 — Vehicle Systems Expertise: failed DC 30 one-swift attempt (registered 2026-12-11, Engine Contract Extension workstream)
- **Decision ID:** AUD-RQ-EEW-004 · **Rules domain:** feat / vehicle actions · **Feature:** Vehicle Systems Expertise (`d7736c072de9b86c`, Legacy Era Campaign Guide p.37); base actions Recharge Shields and Reroute Power (Core Rulebook, p.172 per the repository catalog, not independently confirmed) · **Decision authority:** project owner
- **Evidence (paraphrased):** the actions cost two swift actions instead of three; once per encounter either may be attempted as one swift action with a DC 30 Mechanics check. The base actions cost three swift actions on the same or consecutive turns with a DC 20 Mechanics check. The text is silent about failure.
- **Confirmed behavior:** two-swift cost; once-per-encounter one-swift attempt at DC 30.
- **Unresolved question:** whether a failed attempt uses up the once-per-encounter option; whether it produces any part of the base effect or can be completed by further swift actions; whether the DC 20 check still applies on the two-swift use.
- **Options (source-supported):** none established by the certified text.
- **Recommended ruling:** none.
- **Implementation impact:** the two-swift cost is resolvable from the declaration alone; enforcement of the once-per-encounter limit and any failure branch are blocked. Related, no failure branch: Mon Calamari Shipwright, Droid Shield Mastery.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-EEW-005 — Never Surrender: DC basis, "first time" accounting, and threshold consequences (registered 2026-12-11, Engine Contract Extension workstream)
- **Decision ID:** AUD-RQ-EEW-005 · **Rules domain:** feat / damage · **Feature:** Never Surrender (`8a86aa95c54f6dad`) · **Source:** Galaxy at War p.24 · **Decision authority:** project owner
- **Evidence (paraphrased):** the first time in an encounter the holder would be reduced to 0 HP, they may make an Endurance check as a reaction against a DC equal to the damage being dealt; on success they are reduced to 1 HP instead.
- **Confirmed behavior:** reaction, Endurance check, 1 HP on success, first occurrence per encounter.
- **Unresolved question:** (a) whether the DC uses the raw incoming damage or the damage reaching Hit Points after shield rating, damage reduction and temporary hit points; (b) whether a declined or failed attempt uses up "the first time"; (c) whether the damage threshold and condition track effects of the original hit still apply; (d) reaction eligibility states.
- **Options (source-supported):** none established by the certified text.
- **Recommended ruling:** none.
- **Implementation impact:** blocks finalizing the pre-0-HP interception design (EXT-3). Nothing is implemented.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

## AUD-RQ-EEW-006 — Deflection bonus: stacking text of Core Rulebook p.241 not available in the project TXT (registered 2026-12-11, Engine Contract Extension workstream)
- **Decision ID:** AUD-RQ-EEW-006 · **Rules domain:** modifier typing and stacking · **Feature:** deflection bonuses (Lightsaber Defense, Jar'Kai, Makashi, Vigilance, Shield Gauntlet Defense, Wan-Shen Defense) and Flood of Fire's reference to deflection bonuses · **Source:** Core Rulebook p.241 "Stacking Bonuses" (heading only in the TXT); the individual talent texts · **Decision authority:** project owner
- **Evidence (paraphrased):** the talents print a "deflection bonus" to Reflex Defense; the code and AUD-RQ-SKL-004 cite p.241 for stacking but record only the citation. The project TXT has the heading and index entry, not the paragraph.
- **Confirmed behavior:** the printed values and that Lightsaber Defense's bonus rises by +1 per additional taking (maximum +3).
- **Unresolved question:** how deflection bonuses stack with each other and with the in-source "increase" effects; this cannot be answered until the printed paragraph is checked.
- **Options (source-supported):** none can be listed without the printed text.
- **Recommended ruling:** none. The printed page is needed.
- **Implementation impact:** blocks adding a `deflection` modifier type and its stacking rule (EXT-5); the existing `force` type is unaffected.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank until approved).

### Cross-reference for AUD-RQ-EEW-001..006 (recorded 2026-12-15, no new ruling)
These six entries were registered on 2026-12-11 on the Engine Contract Extension branch (PR #1202) and were never merged to `main`; they are transferred here verbatim and append-only when #1202 is superseded. They keep their original `DEFERRED_RULES_REVIEW` status. Cross-reference only: AUD-RQ-EEW-001 (Informer) overlaps owner adjudication F05-RQ-001 above (the full feat entry governs; Trained in Perception), which is the owner's resolution of the same conflict. This note records that overlap and does not itself resolve or alter EEW-001; the owner may close it formally. AUD-RQ-EEW-007 was registered separately (EXT-8c) and is already resolved.

## TAL-RQ-001 to TAL-RQ-008 — Talent T0 owner rulings and pending-benefit decisions (registered and resolved 2026-12-15; append-only)
Source of the questions: the read-only Talent T0 reports (`/mnt/project-files/talent-census/`, main `a5e49e3c` to `356040407`). Each ruling below was given by the project owner (Doc) on 2026-12-15 in the project thread and is recorded here at the owner's direction. Each entry separates (1) the printed requirement, (2) the owner ruling or reading, (3) the selected V2 authority, (4) existing defects in the repository, and (5) any genuinely unresolved ambiguity. Nothing here certifies any talent or feat: no runtime change is made by this entry, and every runtime status stays as the certification ledgers record it. Doc's wording is paraphrased; page numbers are as the owner verified them against the transcribed sourcebooks.

### TAL-RQ-001 — Great Shot: what "one range category closer" changes — RESOLVED (source-supported reading)
- **Source:** Starships of the Galaxy p.17.
- **Printed requirement:** when firing a vehicle weapon, the target is treated as one range category closer.
- **Ruling:** the adjustment applies **for calculating range-related bonuses and penalties only**. It does not change actual distance, physical position or the weapon's maximum reach.
- **V2 authority:** the combat roll-math range-penalty resolution (a range-band input to the existing attack calculation). No new engine.
- **Existing defects:** the T0 pilot listed the pack record as a data-correction candidate; the exact effect comparison against the printed text has **not** been done and is not claimed here.
- **Unresolved:** none for the reading itself.

### TAL-RQ-002 — Mandalorian Glory: trigger, window and consumption — RESOLVED (source-supported reading)
- **Source:** Knights of the Old Republic Campaign Guide p.38.
- **Printed requirement:** once per encounter, when the character reduces an opponent to 0 HP, +5 on the character's next attack.
- **Ruling:** the bonus applies to the **next attack the character makes during that encounter**, and is **consumed by that attack whether it hits or misses**. The reduction to 0 HP must be attributable to the character; it need not be made with a particular weapon type.
- **V2 authority:** none exists yet for a next-attack one-shot; it belongs with the shared pending-benefit contract family (see TAL-RQ-008) or an attack-authority amendment. No second engine.
- **Existing defects:** not implemented as an automated benefit; no handler is claimed.
- **Unresolved:** none for the reading. Which authority will own the next-attack one-shot is an architecture question, not a rules question.

### TAL-RQ-003 — Ion Resistance 10: printed wording versus the executing authority — RESOLVED (implementation-authority clarification, not a rule change)
- **Source:** The Force Unleashed Campaign Guide p.47.
- **Printed requirement:** damage reduction 10 against ion damage.
- **Ruling:** keep the printed player-facing wording **DR 10 against ion damage**. Execute it through the **existing typed-resistance pipeline** (Phase D4 consolidated damage reduction that applies only to selected damage types into the typed-resistance stage; `DamageReductionResolver` keeps generic DR and DR with exceptions). Reduce qualifying ion damage by 10, apply it to no other damage type, and add **no second reduction** in the generic DR resolver. This corrects the owner's earlier recommendation to route it through the generic DR authority.
- **V2 authority:** typed-resistance stage (`DamageTypeRules.collectDamageTypeResistances`). The current implementation returns `{ion: 10}` through it.
- **Existing defects:** none established. Tests must still establish mitigation order, stacking and the damage-type restriction before certification.
- **Unresolved:** none.

### TAL-RQ-004 — Skilled Advisor: the benefit and its limits — RESOLVED (source-supported reading)
- **Source:** Core Rulebook p.40.
- **Printed requirement:** a full-round action advising an ally grants +5 on their next skill check; with a Force Point, +10; the target must be able and willing to hear and understand; you cannot advise yourself; mind-affecting.
- **Ruling:** the bonus applies **once to the recipient's next skill check of any type**; no skill is chosen in advance; **no round-based or encounter-based expiry is printed and none may be invented**; the +10 version **replaces** the +5 value, it is not added to it.
- **V2 authority:** Skill Engine V2 (`rollSkill` and the skill ledger) through the pending-benefit contract (TAL-RQ-008).
- **Existing defects:** the current handler asks for a skill and writes `system.skills.<skill>.bonus` with a one-round duration; nothing reads that field, and the `nextSkillCheckOnly` and `mindAffecting` flags have no reader, so the benefit is inert.
- **Unresolved:** none (duplicate grants are decided in TAL-RQ-008).

### TAL-RQ-005 — Hunter's Mark: hit versus damage — RESOLVED (printed benefit)
- **Source:** Core Rulebook p.208.
- **Printed requirement:** if you aim before a ranged attack and the attack **hits**, the target moves -1 step along the Condition Track.
- **Ruling:** a successful aimed ranged attack triggers it; the attack does **not** additionally need to deal HP damage; a miss does not trigger it; no character-only restriction is inherited without published support. The pack's `targetEffectsOnHit` declaration is consistent with this.
- **V2 authority:** the shared attack rider application stage proposed as Amendment A (not yet merged); Condition Track movement through the existing target-effect adapter and `ActorEngine`.
- **Existing defects (data):** the pack rule `summary` says "damages a character"; `data/talent-granted-abilities.json` says "next attack ... in addition to normal damage"; `data/talent-action-links.json` links it to `melee-attack`. These derived texts are to be corrected to the printed benefit; the trigger must not be changed to damage. No runtime applies the rider today.
- **Unresolved:** none. This is a data discrepancy and an implementation requirement, not an ambiguity.

### TAL-RQ-006 — Scion of Dorin: what a "natural hazard" is — RESOLVED (owner interpretation of the published wording)
- **Source:** Rebellion Era Campaign Guide p.35 (feat; Kel Dor); the hazards chapter of the Core Rulebook for the category.
- **Printed requirement:** a bonus to Fortitude Defense against natural hazards (the owner's verified reading; see defects).
- **Ruling:** a natural hazard is a naturally occurring environmental danger adjudicated as a hazard, rather than an attack by a creature, weapon, power or manufactured device. It includes naturally occurring dangers beyond atmospheric ones. The GM may declare the hazard's origin under policy P1. The +5 species bonus applies only when that natural hazard targets Fortitude Defense. Not every environmental effect is natural, and the benefit is not reduced to atmospheric hazards alone.
- **V2 authority:** defense calculation with declared context (P1); the bonus type is `ModifierType.SPECIES` with `highestOnly` stacking (ECG-003 Part A). **Authorization status:** the owner confirmed `SPECIES: 'species'` with `highestOnly` stacking as the intended behavior and approved **preparing** Part A as a separate draft protected amendment. That is **not** approval to implement it on a shared branch or to merge it; both still need the protected-amendment process (exact diff review, ratchet exception, owner-applied label, owner merge approval). The Part A change does not make every species-bonus consumer stack correctly; Part B (general typed stacking through ModifierUtils) is a separate, open defect.
- **Existing defects (data):** the pack record's benefit text reads "Atmospheric Hazards", narrower than the owner's reading.
- **Unresolved:** none for the definition.

### TAL-RQ-007 — Grand Army of the Republic Training: the proficiency prerequisite — RESOLVED (source-supported correction)
- **Source:** Clone Wars Campaign Guide p.31.
- **Printed requirement:** proficiency with the armor being worn.
- **Ruling:** the pack's `Armor Proficiency (Light)` prerequisite is **too restrictive**. Recognize proficiency from any legitimate source, including class-granted proficiency, and require proficiency with the particular armor for the benefit to apply. The feat does not universally require the Armor Proficiency (Light) feat. The acquisition validator must preserve the printed requirement without converting it into an unrelated named-feat prerequisite.
- **V2 authority:** `PrerequisiteEvaluator` for acquisition; the armor proficiency contract (A3) for the benefit. **Authorization status:** the owner approved the A3 design and **preparing** a separate draft amendment; that is not approval to implement or merge it, and it does not certify any equipment bonus.
- **Existing defects (data):** the stored prerequisite is the named feat. The record is the existing mismatch; no change is made by this entry.
- **Unresolved:** none. Equipment-bonus behavior is not certified by this ruling.

### TAL-RQ-008 — Pending skill benefits: coexistence, consumption and Instruction — RESOLVED (owner design rulings)
- **Sources:** Core Rulebook p.61 (Take 10 and Take 20); Skilled Advisor (Core p.40); Instruction (talent record; Take 10/20 per Core p.61).
- **Printed requirements:** Skilled Advisor: +5 (+10 with a Force Point) on the ally's next skill check. Instruction: once per encounter, standard action, an ally within 6 squares can make a single skill check using the instructor's skill modifier (except Use the Force), and the benefit is lost if not used before the end of the encounter.
- **Rulings (project owner):**
  1. Benefits from distinct sources may coexist and apply to the same check when their rules permit. Each keeps its own application conditions, modifier type and consumption rule. Pending benefits are tracked per source and grant instance and evaluated independently.
  2. Ordinary typed-bonus stacking applies to actual bonuses. Substitutions never add. Skilled Advisor (a bonus) and Instruction (a skill-modifier substitution) are compatible on one check: substitute the modifier, then add the bonus. Two Instruction substitutions are never combined on one check.
  3. An automatic next-check benefit is consumed when its qualifying check resolves, even if stacking suppresses its numeric contribution. An optional benefit is consumed only when selected and valid. A canceled or rejected check consumes nothing. A reroll of the same check consumes no second grant and keeps the original check's bonus under the existing reroll contract.
  4. **Duplicate Skilled Advisor grants, same source and same recipient:** do not stack two copies. Keep the strongest applicable pending grant and refresh its eligibility; a weaker application never replaces a stronger one. A refresh does not refund an action or Force Point already validly spent.
  5. **Instruction grants from the same source:** genuinely separate, legally acquired uses stay separate. Each can support one check. Two substitutions are never combined on one check.
  6. **Instruction's modifier is read at use time:** read the instructor's current authoritative skill modifier when the recipient uses the benefit, then freeze it for that check and its rerolls. Instruction keeps its printed end-of-encounter expiry; Skilled Advisor acquires none.
  7. **Take 10:** applies and consumes normally. **Take 20:** a one-check benefit is not applied to the final aggregate Take 20 result and is not silently dropped; the player may use it on one separately resolved attempt and then continue with Take 20 without it if otherwise eligible. The first-attempt prompt is an interface need for the UI refactor, not built.
  8. Instruction does not confer permanent training, transfer the instructor's unrelated situational benefits, or grant additional uses of a trained-only application without a printed permission.
- **V2 authority:** Skill Engine V2 (`rollSkill` claim and the skill ledger) through Amendment B. **Authorization status:** the architecture is approved and the amendment is prepared for review; **protected implementation and merge are not approved**.
- **Existing defects:** no pending-benefit primitive exists today; Skilled Advisor is inert (TAL-RQ-004).
- **Unresolved:** none from the questions above. Wiring each talent (action cost, Force Point spend, once-per-encounter limit, ally range) is separate implementation, and the scope of Leading Skill's skill-challenge expiry is not decided.

## TAL-POL-001 to TAL-POL-005 — Talent certification policy P1 to P5 (approved 2026-12-15; append-only)
Approved by the project owner as the intended certification standard for talents. **This entry certifies no talent retroactively.** Targets named below are targets, not current statuses. Governing rule: a talent is complete only when every published mechanical effect has an accurate, reachable and verified resolution path, whether automated or legitimately table-adjudicated.
- **P1:** Spatial and situational circumstances may be player/GM declared (hybrid policy), provided the interface clearly identifies what is being declared.
- **P2:** Resource costs, encounter limits, weapon requirements and numerical effects need authoritative enforcement through a trustworthy V2 path.
- **P3:** A numeric talent is not `COMPLETE_MANUAL` just because a player can calculate it; it needs a V2 execution path where system-calculated values are affected.
- **P4:** Grand Leader, Instruction, Strength Implant and Exceptional Skill: target `COMPLETE_HYBRID` (Exceptional Skill `COMPLETE_AUTO` or `COMPLETE_HYBRID`) through the bonus-HP service, Skill Engine V2 and the damage engine. These are targets, not present certifications.
- **P5:** Keep two denominators: 1,187 shipped pack records and 1,180 canonical identities. Do not touch the seven pack-only talents (Dark Preservation, Hard Target, Move Massive Object, Ranged Disarm, Stolen Form, Telekinetic Stability, Trigger Work) until identity reconciliation.
- **Certification statuses are unchanged:** the 64 executable-rule talents are not certified (T0 pilot, **revision 2026-12-15 after dynamic probes**, `talent-T0-evidence-manifest-and-gap-packets-2026-12-15.md`: 16 ready for testing, 26 partial, 22 blocked, none certified; this supersedes the 19 / 24 / 21 split in the earlier `talent-certification-T0-design-and-T1-pilot-2026-12-15.md`, which static reading overstated: Ambush (Clone Wars CG p.40) and Knowledge Is Power moved to partial and Uncanny Dodge II to blocked, and the owner accepted the corrected counts the same day). Hunter's Mark, Skilled Advisor, Instruction and Ion Resistance 10 each still need their own effect-level evidence.

## TAL-POL-006 — Standing invariant: spatial rules are acknowledged, never coded (owner direction, 2026-12-15; append-only)
Given by the project owner (Doc) as an invariant of the whole feat and talent implementation schedule. It clarifies P1 (TAL-POL-001) and supersedes nothing; P1 to P5 stand as registered. **It certifies no feat or talent retroactively.**
- **Invariant:** spatial requirements (adjacency, distance, range, line of sight, cover, positioning, reach, "within N squares") are **acknowledged in the displayed text but never coded**. The system does not and should not model space. The player or GM adjudicates them. **Selecting an eligible target is the declaration.** Only the **effects** are coded.
- **Certification classification:** a spatial gate is classified **declared** (P1). It is never classed as automated, and never as blocked or partial for lack of a spatial engine. Where every other part of the effect is correct, a spatial gate does not hold a feat or talent back.
- **No added friction:** no extra confirmation dialog is added for a spatial fact. Target selection is enough.
- **Unchanged:** resource costs, encounter and usage limits, equipment and weapon requirements, numerical effects and typed stacking stay enforced (P2, P3). Permission and authority checks still use the authenticated user.
- **Riders (Amendments A and B and the rider vocabulary):** a rider gate that is purely spatial is a declared gate. It is not a reason to route an effect to manual or to leave it unimplemented, and it must not be coded as geometry. Condition gates that are not spatial (for example damage over the damage threshold) remain evaluated from the damage event. A gate the stage cannot classify still fails closed to manual; the review of Amendment A must separate spatial gates (declared, effect applies on target selection) from unclassifiable ones.
- **Grand Leader:** "allies within 20 squares and in your line of sight" is acknowledged text and a declared gate: the player selects eligible allies. What stays coded is the amount (5 + one-half character level), the once-per-encounter limit, the swift-action cost, non-stacking, and the grant through the bonus-HP pool. Likewise Instruction's "within 6 squares" is declared; its once-per-encounter limit, standard action cost, use-time modifier, exclusion of Use the Force and encounter expiry stay coded.
- **Recorded as a policy, not a rules question:** there is no unresolved ambiguity here. Status: owner direction, applicable to all later work.

## F05-AMEND-QS — Quick Skill once-per-encounter recording (engineering proposal, not a rules question; 2026-12-15)

- Feature: Quick Skill, Knights of the Old Republic Campaign Guide p.34 (printed text re-read 2026-12-15): once per encounter, Take 10 when rushed on one trained-skill check (unless the skill forbids it) or Take 20 on a trained skill in half the time.
- Established: Take 10 when rushed is automated (`take-x-rule.js`, `tests/skill-take-x-feats.test.mjs`); the half-time Take 20 clause is table-resolved (declaration marked manual, F05 follow-up PR).
- Open engineering item: the once-per-encounter limit is not enforced. `SkillEnforcementEngine.evaluate` is pure; recording a use needs the canonical caller `scripts/rolls/skills.js`, which is a protected file.
- Proposed amendment (not applied, no rules ruling needed): the engine reports the exception it applied in `diagnostics`; the canonical caller records it through `EncounterUseTracker.markUsed` before rolling and refuses a second use in the same combat (same record-before-roll order as Gearhead). Quick Skill stays PARTIAL until then.
- Status: awaiting a protected-amendment draft and owner approval; no rules decision outstanding. Resolution: blank.

## PT-RQ-001 — Starting credits dice per heroic class (registered 2026-12-16, Playtest Bot Phase A oracle)
- **Decision ID:** PT-RQ-001 · **Rules domain:** character creation / starting credits · **Feature:** class starting credits (Jedi, Noble, Scoundrel, Scout, Soldier) · **Source:** Saga Edition Core Rulebook, Chapter 3 class entries and the starting-credits table (printed page to be confirmed by the owner) · **Decision authority:** project owner
- **Evidence (paraphrased):** the Playtest Bot's oracle source table (`tools/playtest-bot/oracle/sources/core-heroic-classes.source.json`, `sourceVerified: false`) was transcribed as Jedi 1d4 × 100, Noble 3d4 × 400, Scoundrel 2d4 × 250, Scout 1d4 × 250, Soldier 3d4 × 250. Production class data (`packs/classes.db` `system.starting_credits`) holds 3d4 × 100, 3d4 × 400, 3d4 × 250, 3d4 × 250, 3d4 × 250, and the offline pilot rolled with those formulas.
- **Confirmed behavior:** Noble and Soldier agree. Production is internally consistent: the rolled amount equals the roll × multiplier and is settled once.
- **Unresolved question:** which dice the printed book (and any errata or approved house rule) gives for Jedi, Scoundrel and Scout. The transcription has not been checked against the printed page and is not evidence on its own.
- **Options (source-supported):** (a) the printed values match the transcription, so the class data is wrong for three classes; (b) the class data reflects errata or an approved project ruling, so the oracle source must be corrected.
- **Recommended ruling:** none.
- **Implementation impact:** the oracle reports `credits.formula` / `credits.roll-in-range` for those classes as unverified-oracle disagreements, never as passes or confirmed failures. No production code or data was changed.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank)

## PT-RQ-002 — Conditional class starting feats marked "*" (Linguist for Noble, Shake It Off for Scout) (registered 2026-12-16, Playtest Bot Phase A oracle)
- **Decision ID:** PT-RQ-002 · **Rules domain:** character creation / class starting feats · **Feature:** Noble starting feat Linguist; Scout starting feat Shake It Off · **Source:** Saga Edition Core Rulebook, Chapter 3 Noble and Scout entries (printed page to be confirmed by the owner); Shake It Off feat p.88 · **Decision authority:** project owner
- **Evidence (paraphrased):** production class data lists `Linguist*` and `Shake It Off*`; `class-grant-ledger-builder.js` and `class-autogrants.js` document the asterisk as "only granted if the actor has the prerequisites". The oracle source lists both as ordinary starting feats.
- **Confirmed behavior:** the other starting feats of both classes are granted. In the offline pilot, A-004 (Scout, Endurance not trained) did not receive Shake It Off.
- **Unresolved question:** whether the printed book grants these feats unconditionally, grants them only when the prerequisites are met, or does something else (for example a substitute benefit when prerequisites are unmet).
- **Options (source-supported):** to be supplied from the printed footnote; none are assumed here.
- **Recommended ruling:** none.
- **Implementation impact:** oracle claim `feats.starting-class-feats` for Noble and Scout is reported as an unverified-oracle disagreement until ruled. Separately, playtest defect D-7 (A-002, Int 16, Linguist counted by the language step but absent from the compiled plan) is a production inconsistency under either reading; it is in the Playtest Bot defect queue and is not a rules question.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank)
- **F05-AMEND-QS update (2026-12-16):** implementation draft prepared as P5C-RATCHET-AMEND-20 (see the ratchet document). Still no rules decision outstanding; status stays awaiting owner review of the protected diff. Resolution: pending merge.
- **Owner ruling (2026-12-22):** both starting feats are conditional. Noble receives Linguist only with effective Intelligence 13 or higher; Scout receives Shake It Off only with effective Constitution 13 or higher and trained Endurance. No substitute benefit was stated. Implemented on branch `fix/conditional-starting-feat-grants` (status `IMPLEMENTED`, `OFFLINE_TESTED`; not `FOUNDRY_TESTED`). D-7 is addressed by the same change. PT-RQ-004 (Scout list disagreement) is not affected.

## PT-RQ-003 — Prerequisites for the multiclass starting-feat choice (registered 2026-12-16, Playtest Bot Mode B offline chains)
- **Decision ID:** PT-RQ-003 · **Rules domain:** level-up / multiclassing · **Feature:** the starting feat a character chooses when taking a level in a new base class · **Source:** Saga Edition Core Rulebook, Chapter 3 multiclassing rules (printed page to be confirmed by the owner) · **Decision authority:** project owner
- **Evidence (paraphrased):** in the offline level-up chains, two actors multiclassing into Soldier (B-011 Scoundrel→Soldier at L4, B-128 Noble→Soldier at L5, seed 20261216, count 50) chose Armor Proficiency (Medium) in the multiclass starting-feat slot without owning Armor Proficiency (Light). Production offered and accepted it. Armor Proficiency (Medium) lists Armor Proficiency (Light) as a prerequisite in the pack and in `data/canonical/feats.json`.
- **Confirmed behavior:** a multiclass character gains one starting feat of the new class (production's multiclass starting-feat slot).
- **Unresolved question:** whether a feat's own prerequisites apply when it is chosen as a multiclass starting feat (here: Armor Proficiency (Medium) chosen without Armor Proficiency (Light)), or whether the starting-feat list is chosen from freely.
- **Options (source-supported):** to be supplied from the printed multiclassing text; none are assumed here.
- **Recommended ruling:** none.
- **Implementation impact:** the harness does not classify these two picks as defects. If prerequisites apply, the case joins defect D-11's queue entry (the same armor-proficiency check). Independent of this question, D-11 (substring label matching) is a confirmed production defect.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank)

## PT-RQ-004 — Scout starting feats: two production sources disagree (registered 2026-12-16, Playtest Bot Mode B offline chains)
- **Decision ID:** PT-RQ-004 · **Rules domain:** character creation / class starting feats · **Feature:** Scout starting feats · **Source:** Saga Edition Core Rulebook, Chapter 3 Scout entry (printed page to be confirmed by the owner) · **Decision authority:** project owner
- **Evidence (paraphrased):** `scripts/engine/progression/data/progression-data.js` (`PROGRESSION_RULES.classes.Scout.startingFeats`) lists Armor Proficiency (Light) and not Shake It Off. `scripts/engine/progression/engine/autogrants/class-autogrants.js` lists Shake It Off* and not Armor Proficiency (Light). The other four base classes agree between the two sources. The chargen grant follows the autogrants list (no Armor Proficiency (Light) item is created), while `PrerequisiteChecker` consults both lists, so a Scout counts as light-armor proficient for prerequisites (offline: a level-2 Scout with no feats is allowed Armor Proficiency (Medium); B-035 and D-065 took it in Scout bonus-feat slots).
- **Confirmed behavior:** Weapon Proficiency (Pistols), (Rifles) and (Simple Weapons) are in both lists.
- **Unresolved question:** which list matches the printed Scout entry (Armor Proficiency (Light), Shake It Off, both, or neither).
- **Options (source-supported):** the two production lists above; the printed entry decides.
- **Recommended ruling:** none.
- **Implementation impact:** engineering defect D-12 (two disagreeing sources for one fact) is in the Playtest Bot defect queue regardless of the answer; the content of the single source waits for this ruling. Oracle claim `feats.starting-class-feats` for Scout stays an unverified-oracle disagreement.
- **Status:** `DEFERRED_RULES_REVIEW` · **Resolution:** (blank)

## PG-RD-001 — Minimum trained skills at chargen (opened 2026-12-18)
- Status: `DEFERRED_RULES_REVIEW`; Domain: Skills / chargen; Decision authority: project owner. Recommended ruling: none.
- Established: the Skills step computes an allowance (`resolveTrainedSkillAllowance`: class trained skills + INT mod + Human/species bonus, min 1); the existing step warns but does not require using every slot; exceeding the allowance is an error.
- Unresolved: must a character spend ALL trained-skill slots at chargen, or may slots be left unused? The finalizer therefore enforces only the upper bound. The stabilization request lists "missing required trained skills" as blocking; that needs an owner ruling.
- Impact: finalizer minimum-skills check withheld.

## GP-RD-009 / 014 / 015 / 016 / 017 — implementation update (2026-12-18, Galactic Profile soft-lock repair)
- **Status unchanged:** `DEFERRED_RULES_REVIEW`; no ruling was made. Original questions above are preserved.
- **What changed:** these gaps no longer disable the whole profile. The affected choice is withheld (never granted or guessed) and left to the existing V2 step that owns it (Attributes, General Feat, Class Talent, Skills, Background). See `SWSE_Galactic_Profiles_v3_Softlock_Repair.md`.
- **Still needed from the owner:** per-profile `base`/`final` for the 20 GP-RD-009 profiles (would let their arrays pre-fill instead of routing to the Attributes step); GP-RD-015 option mapping for `noble_duelist` / `soldier_brawler`; GP-RD-005 skill mapping for `laborer-worker`; item identities for "Clips" (no canonical item) and the vehicle-pack speeder bike on `scout_pistoleer`.
- **Resolution:** (blank)

## PG-RD-002 — Force Training prerequisite: two production sources disagree (opened 2026-12-21, Force Training Soldier regression)
- **Decision ID:** PG-RD-002 · **Rules domain:** feats / Force · **Feature:** Force Training (feat) · **Source:** Saga Edition Core Rulebook (printed page to be confirmed by the owner; not asserted here).
- **Evidence (paraphrased):** `packs/feats.db` (Force Training, `system.prerequisites`) lists *Force Sensitivity* **and** *Trained in Use the Force*. The canonical prerequisite authority the engine evaluates (`scripts/data/authority/feat-prerequisite-authority.js`, key `force_training`) lists *Force Sensitivity* only, and `PrerequisiteChecker._checkFeatCore` prefers that canonical text. Offline, `AbilityEngine.evaluateAcquisition` therefore accepts Force Training for an actor with Force Sensitivity but without trained Use the Force.
- **Confirmed behavior:** Force Sensitivity is required in both sources and is enforced (pinned in `tests/progression-force-training-soldier-entitlement.test.mjs`, test D). Benefit: 1 + Wisdom modifier Force Powers (minimum 1), repeatable, each instance adds new powers (both sources agree).
- **Unresolved question:** is *Trained in Use the Force* a prerequisite of Force Training (i.e. which source matches the printed feat)?
- **Options (source-supported):** (a) the pack text: Force Sensitivity + Trained in Use the Force; (b) the canonical authority text: Force Sensitivity only. The printed entry decides.
- **Recommended ruling:** none.
- **Implementation impact:** no change made. If (a), the canonical authority entry gains the skill clause and the existing prerequisite re-check at finalization enforces it; the regression test then gains an assertion. If (b), the pack text is corrected. Either way one production source is wrong today (two sources for one fact).
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank)

### Owner ruling 2026-12-21 (appended; nothing above is rewritten): PG-RD-002, and the Force Training row of PRQ-SRC-005

- **PG-RD-002 - `RESOLVED_PUBLISHED_RULE`.** Force Training requires **both** Force Sensitivity **and** trained Use the Force (Saga Edition Core Rulebook, p. 85, checked by the owner). It applies to every class, including a Soldier taking Force Training. Not a house rule.
- **PRQ-SRC-005 (Force Training row only) - `RESOLVED_PUBLISHED_RULE`.** The production text was correct; the name-keyed authority table was incomplete. The other PRQ-SRC-005 rows stay `DEFERRED_RULES_REVIEW`.
- **Implementation:** `scripts/data/authority/feat-prerequisite-authority.js` (`force_training.prerequisite`) now carries both clauses. The structured prerequisite in `data/canonical/feats.json` gains the Force Sensitivity feat condition beside the existing skill condition (`_source: pg-rd-002-owner-ruling-2026-12-21`). Before this, the structure listed only the skill; once the text agreed, the index would otherwise have compiled without Force Sensitivity. `packs/feats.db`, its sha256, `data/feat-catalog.json` and `data/generated/canonical-prerequisite-index.json` were regenerated (Force Training: `SOURCE_REVIEW_REQUIRED` → `COMPILED`, two conditions). Tests: `tests/progression-force-training-soldier-entitlement.test.mjs` (D, both evaluation paths); `tests/ability-engine-acquisition.test.mjs` (the old "Force Sensitivity alone passes" expectation changed by this ruling). Implementing commit: PR #1251, branch `fix/progression-force-training-entitlement-regression`.
- **Observation, not a ruling:** Force Regimen Mastery's structured prerequisite has the same shape (skill only, Force Sensitivity in text only). It is not compiled today, so no runtime effect; it is not changed here.

### GP-RD-013 — evidence update (appended 2026-12-21, Galactic Profiles final correctness pass; no ruling made)
- "Clips" (scoundrel_brigand x2, soldier_rifleman x10): still no canonical item with that name; `Power Pack` (`tool-power-pack`) is a distinct item and is **not** substituted.
- "FC-20 Speeder Bike (Used)" (scout_pistoleer): the authored pack `foundryvtt-swse.vehicles` is not a declared pack; the document `b647cb328647970d` is in `foundryvtt-swse.vehicles-speeders`. The only existing V2 vehicle-ownership path is the Store vehicle purchase (a post-chargen TransactionEngine purchase that creates a vehicle actor); the chargen mutation plan has no vehicle destination. The bike is left out of the kit and reported as pending, not forced into inventory.
- Status unchanged: `DEFERRED_RULES_REVIEW`. **Resolution:** (blank)

## SPD-RD-001: armor and encumbrance speed penalties (opened 2026-12-22, shakedown PR #1254)
- **Decision ID:** SPD-RD-001 · **Rules domain:** equipment / movement · **Feature:** armor speed reduction; carrying-load speed reduction · **Source:** Saga Edition Core Rulebook armor and carrying-capacity rules (printed pages to be confirmed by the owner; not asserted here).
- **Evidence (code, paraphrased):**
  - `ModifierEngine` falls back to −2 (medium) / −4 (heavy) squares at base speed ≥ 6 when an armor item has no authored `speedPenalty`, and uses 0 with Juggernaut.
  - `EncumbranceEngine` computes heavy load −10 ft and overloaded −20 ft against a 30 ft standard (feet, not squares).
  - None of these penalties is applied to the derived speed today (engine gap; see `docs/audits/proposed-mechanical-amendment-speed-penalties.md`).
- **Confirmed behavior:** armor and load can reduce speed (the code and its comments agree that they should). The values, units, stacking and floor are not verified against print.
- **Unresolved questions:**
  1. the published medium/heavy reductions, and whether an authored `speedPenalty` overrides them;
  2. the square-based heavy-load / overloaded reductions;
  3. whether armor and load stack, or only the worse applies;
  4. the minimum speed.
- **Options:** none asserted; the printed tables decide.
- **Recommended ruling:** none.
- **Implementation impact:** the mechanical fix (applying `speed.base` modifiers to derived speed) is blocked until these are ruled. Display only: the sheet's speed tooltip lists the unapplied penalties as an engine gap.
- **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank)

### Owner ruling 2026-12-22 (appended; nothing above is rewritten): SPD-RD-001 — `RESOLVED_PUBLISHED_RULE`
Source cited by the owner: Saga Edition Core Rulebook pp. 131–132 (Armor), 140 (Encumbrance), 159 (Encumbrance and Speed).

1. **Armor.**
   - Medium and heavy armor both reduce normal movement to three-quarters, rounded down (6→4, 4→3, 8→6). Heavy armor gets no extra universal reduction.
   - Heavy armor limits running to 3× the reduced speed; medium armor alone does not change running.
   - Juggernaut negates armor movement and running restrictions while proficient. It does not negate carried weight.
   - A verified item-specific published exception takes precedence. A stored penalty of 2 may only encode the standard 6→4 and is not applied flat.
2. **Heavy load.** Three-quarters normal movement, rounded down, in squares (no foot conversions). Running is limited to 3× reduced speed, and flying is not allowed.
3. **Stacking.** The standard armor and heavy-load reductions do not stack; the three-quarter restriction applies once. A more restrictive certified item rule is honoured, not added.
4. **Floor and overloading.**
   - Ordinary calculated movement has a zero floor; there is no invented minimum of 1.
   - Overloaded is a separate mode: at most 1 square per round, as a full-round action, and the Dexterity bonus to Reflex is lost.
5. **Encumbrance audit (owner direction).**
   - Heavy-load threshold (Str/2)² kg; normal lift Str² × 0.5 kg; strained lift Str² kg; effective Strength.
   - Heavy load: −10 to Acrobatics, Climb, Endurance, Initiative, Jump, Stealth and Swim. No Dexterity loss for an ordinary heavy load.
   - Size multipliers per the printed table.

**Implementation notes (no new ruling):**
- The printed size-multiplier table was not supplied with this ruling. The existing table (fine 1/8 … colossal ×16) is kept and flagged unverified (SPD-RD-002 below).
- Whether the −10 heavy-load skill penalty also applies while overloaded is not stated. It is kept for overloaded, as the more severe load state, and flagged for confirmation (SPD-RD-003).
- Implementing commit: PR #1254, branch `fix/prerequisite-integrity`. Protected-file changes are proposed as P5C-RATCHET-AMEND-24.

## SPD-RD-002: carrying-capacity size multipliers (opened 2026-12-22)
- **Feature:** carrying capacity by creature size · **Source:** Core Rulebook p. 140 (printed table; values not in this repository's evidence).
- **Confirmed:** capacity scales by size. **Unresolved:** the printed multipliers. The code keeps its existing table (fine ⅛, diminutive ¼, tiny ½, small ¾, medium 1, large 2, huge 4, gargantuan 8, colossal 16).
- **Recommended ruling:** none. **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank)

## SPD-RD-003: heavy-load skill penalty while overloaded (opened 2026-12-22)
- **Feature:** overloaded state · **Source:** Core Rulebook p. 140.
- **Confirmed (owner ruling):** heavy load gives −10 on seven skills; overloaded limits movement and removes the Dexterity bonus.
- **Unresolved:** does the −10 also apply while overloaded? The code applies it, as the more severe state.
- **Recommended ruling:** none. **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank)

### Owner rulings 2026-12-22 (appended; nothing above is rewritten)
- **SPD-RD-002 — `RESOLVED_PUBLISHED_RULE`** (Core Rulebook p. 140). Size multipliers: fine ×0.01, diminutive ×0.25, tiny ×0.5, small ×0.75, medium ×1, large ×2, huge ×5, gargantuan ×10, colossal ×20, applied to all three thresholds.
- **Heavy-load boundary (owner correction to SPD-RD-001):** a heavy load begins when carried weight is greater than or equal to (Str/2)².
- **SPD-RD-003 — `RESOLVED_PUBLISHED_RULE`:** the −10 to the seven skills stays while overloaded.
- **Juggernaut (owner correction):** it negates qualifying armor's movement restriction whether the armor is light, medium or heavy. It never negates carried weight.
- Implemented in PR #1254 under P5C-RATCHET-AMEND-24.

## SPD-RD-004: hover / glide under a heavy load (opened 2026-12-22)
- **Feature:** heavy load, flying prohibition · **Source:** Core Rulebook p. 140.
- **Confirmed:** a heavy load prevents flying.
- **Unresolved:** do the hover and glide movement modes count as flying for this rule? The code blocks only `fly`; hover and glide are reduced to three-quarters like other modes.
- **Recommended ruling:** none. **Status:** `DEFERRED_RULES_REVIEW` · **Decision authority:** project owner · **Resolution:** (blank)

## SPD-LIM-001: alternate modes of species with no printed land speed (engineering limitation, 2026-12-22)
- Not a rules question. The movement resolver can reduce any mode. For species with no printed land speed, the synchronous actor mirror (`character-actor.js`, `describeLandSpeed`) rebuilds the speed state on every prepare, so the asynchronous restricted modes would be overwritten.
- Their armor and load reductions are therefore not yet displayed or enforced on alternate modes. Land-speed species are covered (`altModes`).
- Follow-up: let the mirror keep the derived restricted modes. Status: OPEN (engineering).

### SPD-LIM-001 — CLOSED 2026-12-22 (appended; entry above preserved)
The synchronous actor mirror (`computeCharacterDerived` in `scripts/actors/v2/character-actor.js`) is the single writer of a no-land-speed species' speed state. It now runs the same movement resolver over the species' printed modes:
- armor and heavy load reduce each mode once;
- a heavy load blocks `fly`, and the primary mode moves to the next printed mode;
- Juggernaut applies;
- the overloaded contract is recorded.

No walk speed is invented. No protected file changed. Test: `tests/spd-rd-001-movement-encumbrance.test.mjs` #10.

### SPD-RD-004 — Owner ruling 2026-12-22 (appended; entry above preserved): `RESOLVED`
Hovering and gliding do not universally count as flying; use the published mechanical classification, not the movement's name.
1. A genuine fly speed is unavailable under a heavy load, including one printed as "Fly 6 (hover)".
2. Independent hovering locomotion (e.g. a droid's repulsorlift hovering) stays available at three-quarters speed, rounded down, with its normal altitude and terrain limits.
3. Gliding resolved through Jump (e.g. the Strill, *The Unknown Regions*) is not prohibited by the flying rule. The heavy-load −10 Jump penalty and the ability's own requirements apply.
4. A gliding ability that uses a fly speed inherits the flight prohibition.
5. Overloaded and over-capacity restrictions take precedence: no ordinary hover or glide move.

**Implementation** (PR #1254, `resolveMovement` in `scripts/engine/encumbrance/EncumbranceEngine.js`):
- The species records keep "Fly N (hover)" as `fly` plus `hover` for provenance (Celegian, Toydarian).
- A `hover`/`glide` entry recorded alongside `fly` is read as that fly speed's flight type and blocked with it under a heavy load, so the duplicate can't bypass the prohibition.
- A `hover`/`glide` entry without `fly` is independent locomotion: reduced, not blocked.
- Overloaded and over-capacity block ordinary movement in every mode.
- Jump-based gliding is a skill check: the −10 Jump penalty reaches it through the skill modifiers.
- A data-contract test fails if a species ever ships a hover/glide speed without fly, so its classification gets checked first.
- Tests: `tests/spd-rd-001-movement-encumbrance.test.mjs` #11, #12.

## SPD-LIM-002: droid locomotion is not modelled as movement modes (engineering limitation, 2026-12-22)
- Not a rules question. A droid's speed comes from its single speed value; the locomotion type (`system.droidSystems.locomotion`: walking, wheeled, tracked, hovering, flying, …) is never consulted by derived speed.
- Consequence: a hovering droid gets the ordinary three-quarters reduction, which matches SPD-RD-004 rule 2. A flying droid's speed is not recognised as a fly speed, so the heavy-load flight prohibition (rule 1) is **not enforced** for flying-locomotion droids.
- Follow-up: expose the primary locomotion's mode to the movement resolver (droid-actor / DerivedCalculator) and block it like `fly`. Altitude and terrain limits for hovering remain table-resolved. Status: OPEN (engineering).

## RULING-CLASS-START-FREE — Class starting feats are free and never implied by class membership (owner, 2026-12-22)

- Domain: progression / class starting feats. Source cited by the owner: Star Wars Saga Edition Core Rulebook (foundation class descriptions and multiclassing).
- Ruling: every legitimately awarded class starting feat is free and consumes no other feat entitlement. First class: all eligible starting feats. New base class, RAW: one eligible unowned starting feat. New base class with the full-grants house rule: all eligible unowned ones. Existing class and prestige entry: none. A class's published list is never ownership. Linguist needs Intelligence 13; Shake It Off needs Constitution 13 and trained Endurance; no compensating feat when they fail.
- Implementation: PR #1265. Enforced by `tests/class-starting-feat-invariant.test.mjs`. "Full-grants house rule" is read as Enhanced Multiclass AND Full Starting Feats (the setting's own hint).
- Not yet implemented: certification postconditions for free-grant provenance and counts.

## WPN-RNG-001: BlasTech DH-23 Outback — range different from other pistols

| Field | Value |
|---|---|
| Rules domain | Equipment / combat range |
| Feature | BlasTech DH-23 "Outback" Blaster Pistol, range |
| Source | *Clone Wars Campaign Guide* p. 61 (as noted in the weapon registry) |
| Evidence | The registry note says the text describes the weapon as giving up range. The pack record also carries an older range text of "15 squares". |
| Confirmed behavior | It is a pistol. The registry resolves its attacks with the standard Pistols bands (0–20 / 21–40 / 41–60 / 61–80). |
| Unresolved question | Does the published entry give this pistol shorter range bands than other pistols, and if so, which? |
| Options | None recorded: no exact number has been verified from the book. |
| Recommended ruling | None |
| Implementation impact | The editor, the sheet and attacks all show and use the standard Pistols bands until this is ruled. |
| Status | `RESOLVED` (2026-12-22) |
| Decision authority | Project owner |
| Resolution | The owner checked *Clone Wars Campaign Guide* p. 61: the text describes the pistol as giving up range for reliability, but the weapon table gives no other range bands and does not mark it Inaccurate. It keeps the standard Pistols bands unless a published erratum sets a different range. The older "15 squares" text in the pack record is not evidence of a rule. |
| Implementing commit | None needed: this is what the system already does. |

## BG-RQ-001: which skills a background's "Knowledge (Any)" grants (opened 2026-12-22, Yarek level 1–4 review)

| Field | Record |
|---|---|
| Decision ID | BG-RQ-001 |
| Rules domain | Backgrounds / class skills |
| Feature | "Knowledge (Any)" in a background's relevant skills: Academic (occupation), Alderaan Origin (planet) |
| Source | `data/backgrounds.json` records; the printed page is not recorded there and has not been checked |
| Evidence | The records list "Knowledge (Any)" as one relevant skill and give a number of skills to choose (Academic 1, Alderaan Origin 2). They do not say whether the player names one Knowledge skill |
| Confirmed behavior | The player chooses from the background's relevant skills, and the chosen skill becomes a class skill |
| Unresolved question | When the player chooses "Knowledge (Any)", do all seven Knowledge skills become class skills, or only one that the player names? |
| Options | (a) all seven, as the Skills step already treated the choice before this change; (b) one named Knowledge skill |
| Recommended ruling | None |
| Implementation impact | The saved class skills now match what the Skills step already offered (a). No new choice was added. Option (b) would need a Knowledge picker in the Background step |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | Ruled 2026-12-22: option (b). *Rebellion Era Campaign Guide* prints "Knowledge (any one skill)" for Academic and "Knowledge (any one)" for Alderaan, so the player names one Knowledge skill and only that one becomes a class skill. Existing characters are not changed. |
| Implementing commit | #1284, merged as `24aac4ed8`: the Background step asks for the skill, and an unnamed choice stops the step and finalization. The status above is kept as history; the current status is `RESOLVED`. Tests: `tests/background-knowledge-specialty.test.mjs`. |

## BG-RQ-002: which untrained Knowledge checks Academic's +2 covers (opened 2026-12-22, found while implementing BG-RQ-001)

| Field | Record |
|---|---|
| Decision ID | BG-RQ-002 |
| Rules domain | Backgrounds / skill checks |
| Feature | Academic (occupation): +2 competence bonus on untrained checks with its relevant skills |
| Source | *Rebellion Era Campaign Guide*, Academic (printed page not recorded) |
| Evidence | The bonus covers the occupation's relevant skills, and the Knowledge entry in that list is "Knowledge (any one skill)" |
| Confirmed behavior | The bonus applies to untrained checks with Persuasion and Use Computer |
| Unresolved question | Which Knowledge skill does the +2 cover: the one named as the class skill, and what if the player took Persuasion or Use Computer as the class skill instead? |
| Options | None recorded from the book |
| Recommended ruling | None |
| Implementation impact | The +2 reaches no Knowledge check today, because the saved target "Knowledge (Any)" names no skill. BG-RQ-001 did not change this |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | Ruled 2026-12-22. *Rebellion Era Campaign Guide*, occupation backgrounds: the +2 competence bonus covers untrained checks with all the occupation's relevant skills, not only the class-skill pick. For Academic that is Persuasion, Use Computer and ONE named Knowledge skill. If Knowledge was the class-skill pick, it is that same skill; otherwise the player names one, which grants no class skill. A class skill is not a trained skill, trained checks do not get this +2, and Alderaan does not get an occupation bonus. |
| Implementing commit | Branch `fix/academic-untrained-knowledge-bonus`. The status above is kept as history; the current status is `RESOLVED`. Tests: `tests/academic-untrained-knowledge-bonus.test.mjs`. Characters already saved are not changed. |

## WPN-RNG-LIM-001: range changes from installed modifications do not reach attacks (engineering limitation, 2026-12-22)
- Not a rules question. Tech Specialist *Superior Range* stores `flags.foundryvtt-swse.rangeMultiplier` and *Superior Capacity* stores `capacityMultiplier`. Nothing reads either flag. The Modification V2 catalog has no certified operation that changes range bands or range penalties.
- The weapon editor lists both as "Not applied automatically" and shows no modified range.
- Applying them needs an owner-approved Phase 5C amendment. Proposal: `resolveCanonicalRange` (`scripts/items/weapon-runtime/canonical-range.js`, protected) takes an effect input from the Modification V2 effect authority, scales `bandSquares` for distance effects, and changes penalties only for penalty effects. The editor would then show the same result.
- Before that, the rounding of scaled band boundaries needs its published rule or a ruling. Status: OPEN (engineering, protected contract).

## WPN-MOD-LIM-001: Tech Specialist attack and damage traits are written into the weapon's base values (engineering limitation, 2026-12-22)
- Not a rules question. The Tech Specialist service adds these traits to `system.attackBonus` and `system.flatDamageBonus` when installed and subtracts them on removal. The owner's 2026-12-22 direction is that installed modifications never change base statistics.
- The editor labels these traits "Included in the base values". Converting them to derived effects needs a consumer in protected combat code and a migration of existing weapons, so nothing was changed. Status: OPEN (engineering).

## RULING-EQ-HELD-IS-DRAWN — A weapon in the hand is drawn (owner, 2026-12-22)

- Domain: equipment posture / attack readiness. Related: EQ-001 (its question about moving a weapon between drawn configurations stays open and deferred).
- Ruling: a weapon legitimately occupying a hand and usable there counts as drawn/readied. Attacking with it needs no further Draw or Ready and spends no second draw action; the draw itself keeps its cost. A stowed weapon is not drawn by attacking. Illegal grips, missing hands, activation, ammunition, unresolved transactions and unreadable journals still block.
- Implementation: `combat-readiness.js` treats an EQUIPPED weapon as ready when `heldReadyItemIds` (equipment-state-reader.js) establishes READIED for its present hands and grip. When no grip choice was recorded, the number of hands holding the weapon is the grip. No record is written.
- Consequence recorded for review: readiness is one answer for every consumer, so a held weapon also qualifies for Full Attack, dual wielding and reactions.
- Tests: `tests/equipment-gear-hand-workflow.test.mjs`, `tests/equipment-e4c1-wp5-combat-readiness.test.mjs`.

The class wording `Knowledge(all skills, taken individually)` is not part of this question: it names every Knowledge skill.

## ABIL-DECL-LIM-001: ability declarations the validators reject at registration (engineering limitation, 2026-12-22)
- Not a rules question. When an actor owning one of these feats or talents loads, the passive or active ability validator rejects its declaration and logs a warning. 69 records in `packs/feats.db` and `packs/talents.db`.
- Effect, from code reading: attack options, skill rules and damage riders are read from the item directly by their own consumers and do not depend on this registration. What is lost is the registration itself (rule lookup through the resolution context and active-action registration). No numeric effect was proven missing; each record would need its own check.
- The validators and the rule-type list are protected Phase 5C files, and the feat records are certified, so neither was changed. Proposal for an owner-approved amendment: accept a declaration with no `rules` as descriptive only, and add the rule types below that already have a consumer. No type may be added for an effect nothing applies.

| Rejected because | Records |
|---|---|
| no `rules` array | Biotech Surgery, Cybernetic Surgery, Darkness Dweller, Demoralizing Strike, Disturbing Presence, Droid Focus, Droid Shield Mastery, Duck and Cover, Experienced Medic, Fast Surge, Feat of Strength, Fleet-Footed, Force Readiness, Forceful Recovery, Hideous Visage, Implant Training, Improved Sleight of Hand, Impulsive Flight, Linguist, Mind of Reason, Multi-Grab, Opportunistic Retreat, Recovering Surge, Scavenger, Starship Designer, Stay Up, Suppression Fire, Surgical Expertise, Tactical Advantage, Tech Specialist, Turn and Burn, Unstoppable Combatant, Unswerving Resolve, Vehicle Systems Expertise, Vitality Surge |
| rule type `ATTACK_OPTION` is not a known type | Artillery Shot, Autofire Assault, Autofire Sweep, Bantha Herder, Critical Strike, Flash and Clear, Grazing Shot, Hobbling Strike, Mechanical Martial Arts, Overwhelming Attack, Pistoleer |
| action has no `combatActions` | Acrobatic Recovery, Close Maneuvering, Dark Side Manipulation, Exposing Strike, Grenade Defense, Heuristic Mastery, Immovable, Krath Intuition, Mobile Combatant, Resilience, Scripted Routines |
| subtype `REFERENCE` is not supported | Mystic Mastery, Perfect Telepathy |
| rule type `BANTHA_RUSH_PUSH_DISTANCE` is not a known type | Improved Bantha Rush |
| rule type `THREATEN_WITH_CONCEALED_WEAPON` is not a known type | Knife Trick |
| active subtype `REROLL` is unknown | Instinctive Attack |
| rule type `ATTACK_OUTCOME_RIDER` is not a known type | Returning Bug |
| rule type `GRAPPLE_SIZE_CATEGORY_BONUS` is not a known type | Stava Training |
| active subtype `RESOURCE` is unknown | Instinctive Defense |
| a rule carries `modifiers` | Long Haft Strike |
| rule type `SYSTEM_ACCESS` is not a known type | Unleashed |
| rule type `MOVEMENT_MODE_BONUS` is not a known type | Increased Agility |
| rule type `SKILL_FORCE_POINT_DIE_UPGRADE` is not a known type | Imperceptible Liar |

Status: OPEN (engineering, protected contract).

## REACT-ABIL-LIM-001: one reaction reads the stale abilities block (engineering limitation, 2026-12-22)
- Not a rules question. `scripts/engine/combat/reactions/reaction-registry.js` reads `system.abilities` before the real scores in `system.attributes`. Every other rule reader was corrected; this file is protected.
- Proposal for an owner-approved Phase 5C amendment: read the modifier through `SchemaAdapters.getAbilityMod`, as the other readers do. Status: OPEN (engineering, protected contract).

## BG-RQ-003: training in a skill whose class-skill source was a replaced background (opened 2026-12-22)

| Field | Record |
|---|---|
| Decision ID | BG-RQ-003 |
| Rules domain | Backgrounds / skill training |
| Feature | Replacing the background of a finished character |
| Source | No published rule for replacing a background has been located; this is a table correction, not an advancement option |
| Evidence | None recorded |
| Confirmed behavior | The old background's class skill is withdrawn unless another source grants it |
| Unresolved question | If the character trained that skill, does the training stay, or does the player have to choose a different skill? |
| Options | None recorded from a book |
| Recommended ruling | None |
| Implementation impact | Training is kept today. No character is changed until this is ruled |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | Ruled 2026-12-22 by the project owner. Training already acquired by a finalized character is permanent when a background changes, keeps its +5, and grants no replacement pick; only the class-skill entitlement is withdrawn. Other sources of class-skill eligibility are kept. During unfinished creation, every trained pick is re-checked against the legal class-skill list and an illegal one must be replaced before finalization. Existing characters are not changed. Only an explicitly authorized retraining mechanic changes acquired training. |
| Implementing commit | Branch `fix/bg-rq-003-chargen-training-revalidation`. The status above is kept as history; the current status is `RESOLVED`. The finalized-character half was already the behaviour since PR #1286; the creation re-check is added. Tests: `tests/chargen-skill-training-revalidation.test.mjs`. |

## FP-RD-ATT — Force Point contract for attuning a self-built lightsaber (registered 2026-12-23)

- Authority: project owner, `TI4-OD-5` (sequence approved 2026-10-20) and the 2026-12-23 directive asking for attunement to be operational.
- Rule registered: the creator only, one Force Point, a full-round action, once per lightsaber; normal benefit +1 to the creator's attack rolls. Core Rulebook p.40 as supplied by the owner; the implementer has not read the page.
- Implementation: `weapons:attuneLightsaber` in `ability-option-contracts.js`; the dialog charges the full-round action. Before this, FP-RD-003 refused every player and only a GM adjudication could pay.
- Not changed: the protected `weapons-engine.js` still charges the point and re-checks the builder. A GM adjudication is no longer asked for or recorded for this ability.


## DROID-SIZE-FAILCLOSED-SEMANTICS: size-dependent calculation with no size (registered 2026-12-29)

| Field | Record |
|---|---|
| Decision ID | DROID-SIZE-FAILCLOSED-SEMANTICS |
| Rules domain | Droids / combat size modifiers |
| Feature | Size-dependent combat operations for the 23 stock droids with no published size, and any record with an unresolved size |
| Source | Owner rulings 2026-12-29 (Store ruling, FC-028/FC-144 follow-up); no printed rule covers an unknown size |
| Evidence | Fallback inventory in docs/audits/post-1294/droid-size-followup-fc028-fc144.md, section 3 |
| Confirmed behavior | No size is invented; size-dependent operations fail closed; a GM may determine a size, recorded as a GM override |
| Unresolved question | For an attack size modifier, damage threshold size modifier, grapple size comparison, scale and the dual-wield light check with no size: does the operation refuse until the GM resolves the size, or proceed with no size modifier? |
| Options | None from a book |
| Recommended ruling | None |
| Implementation impact | Protected combat readers (Amendment C) and house-rule flanking are not changed |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | Blank |

## SW-FREE-OFFTURN-001: Second Wind whose rule-supplied cost is not swift, taken off the character's own turn (registered 2026-12-29, FC-085 / P5C-RATCHET-AMEND-27)

| Field | Record |
|---|---|
| Decision ID | SW-FREE-OFFTURN-001 |
| Rules domain | Second Wind / action economy |
| Feature | Second Wind when a feat changes its action cost (for example Fast Surge, a free action) |
| Source | Core Rulebook "Second Wind" (swift action). Fast Surge, REGC p.29 (free action instead of swift), as already encoded in `MetaResourceFeatResolver` |
| Evidence | The owner's FC-085 ruling (2026-12-29) establishes that a swift action is taken on the character's own turn in combat. It says nothing about a free-action Second Wind |
| Confirmed behavior | Swift cost: own turn only; the swift action is spent. Free cost: nothing is spent (unchanged) |
| Unresolved question | May a Second Wind that costs a free action be caught off the character's own turn in combat? |
| Options | None recorded from a book |
| Recommended ruling | None |
| Implementation impact | Only a swift-cost Second Wind is held to the own-turn rule. A free-cost Second Wind keeps its previous behavior (no own-turn check, no spend). No behavior was invented for it |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## SW-GMOVERRIDE-001: GM house-rule override of the own-turn restriction on Second Wind (registered 2026-12-29, FC-085 / P5C-RATCHET-AMEND-27)

- Authority: not authorized. The amendment states there is no automatic exception and that a GM house-rule override is not implemented now.
- Not implemented: the own-turn refusal applies in NONE, LOOSE and STRICT action-economy modes alike. `validateCombat:false` (Force Revive) remains the only bypass, as before.
- Status: `DEFERRED_RULES_REVIEW` until the owner authorizes a design.

### SW-FREE-OFFTURN-001: RESOLUTION NOTE (appended 2026-12-29; original entry above is preserved)
- Source (OCR text, section headings only, printed page not yet checked against the PDF): Rebellion Era Campaign Guide, feat Fast Surge: "On your turn, you can catch a second wind as a free action instead of as a swift action."
- Effect: Fast Surge changes the action cost only; its text keeps the use on the character's own turn. AMEND-27 therefore applies the own-turn check to a free-cost Second Wind as well and spends no action for it. This follows the printed "On your turn" wording, not a new interpretation. Implementing commit: the AMEND-27 branch (claude/wave20r3-amend27).
- Separate source-backed exceptions NOT built (talent work is paused): Legacy Era Campaign Guide talent Seize the Moment (reaction; an ally takes its second wind immediately as a free action, off the ally's turn) and Knights of the Old Republic Campaign Guide Feeorin Inborn Resilience (Second Wind while unconscious, no action, only when the Feeorin would normally get a turn). Neither has a runtime path in the current code, so AMEND-27 does not break them. Follow-up: SW-EXCEPTIONS-FOLLOWUP-001, status DEFERRED_RULES_REVIEW (design only, no recommended ruling).

## SHIELD-IMPL-001 to 004: open questions left by the FC-083 implementation (registered 2026-12-29, P5C-RATCHET-AMEND-28)

Source for all four: Knights of the Old Republic Campaign Guide, Equipment, "Energy Shields" (OCR section heading; printed page not established). SHIELD-RQ-003 (several SR sources), SHIELD-RQ-004 (recharge, charge restoration) and SHIELD-RQ-005 (equipment bonus) stay `DEFERRED_RULES_REVIEW` and are NOT implemented; the implementation only flags them for GM adjudication. Recommended ruling for every entry below: none. Decision authority: project owner. Resolution: blank.

| ID | Question | Established | Current behavior (no rule invented) |
|---|---|---|---|
| SHIELD-IMPL-001 | Damage with no declared type (a bare number, the system's legacy default) against a personal shield | Only energy damage is stopped; other types bypass | Automatic application stops and the GM adjudicates the hit (damage is neither assumed energy nor assumed non-energy) |
| SHIELD-IMPL-002 | Class for a shield whose SR is outside the published bands (for example 12), and a stated class that disagrees with the SR band | Bands 5-10 light, 15-20 medium, 25+ heavy; wrong proficiency while active: -5 Reflex, no Dex bonus to Reflex | No class is inferred for a nonstandard SR; its proficiency consequence is not applied and a GM prompt appears until a GM records the class on the item (then used as `gm-custom`). A class stated on a standard rating is kept as stated |
| SHIELD-IMPL-003 | When does a GM-defined narrative encounter end, and does the end of a combat started inside it end it | The shield lasts until the end of the encounter; once per encounter | The narrative encounter stays open until a GM ends it (`InventoryEngine.endEncounter`); starting initiative inside it neither ends it nor grants another activation; a combat-bound activation ends with that combat. No UI exists yet for the GM action |
| SHIELD-IMPL-004 | How a hit that mixes energy and non-energy damage in ONE component, or lists several types for one component, is split | Only energy damage is stopped | Separable components (each wholly energy/sonic, or wholly other) are handled per component; a component mixing both stops automatic application for GM adjudication; no split formula exists |

## FORCE-SLAM-REFUSED-DAMAGE-001: Force Slam prone versus refused / adjudication-required damage (registered 2026-12-30, P5C-RATCHET-AMEND-28 owner correction)

| Field | Entry |
|---|---|
| Decision ID | FORCE-SLAM-REFUSED-DAMAGE-001 |
| Rules domain | Force powers; damage refusal / GM adjudication |
| Feature | Force Slam (`scripts/engine/force/phase6-force-direct-damage.js`; Force Slam is defended by Fortitude, `hitCondition: 'prone'`) |
| Source | Force Slam definition as certified in the project's Force power records; printed page not re-verified in this entry |
| Evidence (paraphrased) | The runtime applies the prone condition to a target when the Fortitude attack hits. That step does not read the outcome of the damage application |
| Confirmed behavior | Damage routed through ActorEngine can now be refused for GM adjudication (shield class unresolved, shield operation, multiple SR sources, non-separable damage). A refused result settles nothing in the callers listed in the AMEND-28 owner correction. Force Slam is NOT changed by this correction |
| Unresolved question | When a Force Slam hit lands but its damage is refused for GM adjudication, is the target still knocked prone, or does prone wait for the adjudicated damage? |
| Options | None recorded from a source |
| Recommended ruling | None |
| Implementation impact | Force Slam keeps applying prone on a Fortitude hit independent of whether the damage landed. Its damage is still refused by the engine and is not reported as landed by the shared notices |
## HR-CT-001: conditionTrackVariant, conditionTrackStartDamage, conditionTrackProgression (registered 2026-12-30, Wave 20 R5 house-rule restore, condition/death/recovery group)

| Field | Record |
|---|---|
| Decision ID | HR-CT-001 |
| Rules domain | Condition track house rules |
| Feature | conditionTrackVariant, conditionTrackStartDamage, conditionTrackProgression |
| Source | None printed. These are project house-rule settings; the only text is each setting's registered name and hint. Analysis: `post-1294/wave20/houserule-restore-condition-death.md` (local) |
| Evidence | Hints: "Chooses the condition track rule set" (swseStandard / simplified / criticalConditions); "Damage threshold before condition track penalties begin to apply" (default 0); "HP damage needed to advance one condition track step" (default 5). The only readers are ConditionTrackRules getters (protected) with no caller; the getter defaults ("standard", "standard") do not match the registered defaults. |
| Confirmed behavior | The standard condition track and its Damage Threshold step already run through the canonical authorities and do not read these keys. |
| Unresolved question | What are the rules of the "simplified" and "criticalConditions" variants? Does start damage / HP-per-step replace or add to the Damage Threshold rule? |
| Options | None from a book |
| Recommended ruling | None |
| Implementation impact | Settings stay hidden (manifest unwired). No competing condition-step logic is built. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## DARK-HEALING-REFUSED-DAMAGE-001: Force Point refund, use record and healing when a Sith talent's damage is refused for GM adjudication (registered 2026-12-30, P5C-RATCHET-AMEND-28 owner correction)

| Field | Entry |
|---|---|
| Decision ID | DARK-HEALING-REFUSED-DAMAGE-001 |
| Rules domain | Force Points / talent use limits; damage refusal / GM adjudication |
| Feature | Dark Healing, Dark Healing Field, Channel Aggression, Affliction (`scripts/engine/talent/sith-talent-actions.js`) |
| Source | Core Rulebook, Sith talent tree (Dark Healing, Improved Dark Healing, Channel Aggression); Knights of the Old Republic Campaign Guide, Sith talents (Dark Healing Field, Affliction). Printed pages not established in this entry; full comparison in `/mnt/project-files/post-1294/wave20/dark-healing-refund-decision.md` |
| Evidence (paraphrased) | Dark Healing and Dark Healing Field cost 1 Force Point and heal the user by the damage dealt (full, or half of the total for the Field, once per encounter). Channel Aggression costs 1 Force Point as a free action. Affliction (no cost) deals 2d6 Force damage at the start of the target's next turn. The text does not address a use whose damage is not applied |
| Confirmed behavior | Before the AMEND-28 owner correction, the damage result was ignored: the Force Point stayed spent, healing was applied for the rolled damage, Dark Healing Field's use was recorded and Affliction was cleared. Now a refused result returns the Force Point and gives no healing (Dark Healing, Channel Aggression, Dark Healing Field when every target refuses), leaves Dark Healing Field unrecorded in that case, counts only landed damage toward its healing, and keeps a refused Affliction pending |
| Unresolved question | When damage is refused for GM adjudication, is the Force Point returned, is the once-per-encounter use consumed, does the user still heal, and is Affliction consumed? |
| Options | None recorded from a source; the project owner chooses between the current behavior and spending as before (see the brief, section e) |
| Recommended ruling | None |
| Implementation impact | The current refund/retain behavior is an interim engineering safeguard, not a rules ruling. Switches back are listed in the brief, section d |
| Status | `RESOLVED_OWNER_TRANSACTION_POLICY` (2026-12-30; the original question and the interim behavior above are preserved) |
| Decision authority | Project owner |
| Resolution | Owner-approved transaction policy, 2026-12-30 (project owner; relayed ruling, final owner decision "approve Force Point refund on unresolved transaction refusal"): when a Force power or Sith power is refused because the engine cannot safely resolve an unresolved personal shield, restore any provisionally spent Force Point; the same transaction-integrity principle applies to other provisional action costs and resources. (1) No completed effect is recorded for a refused operation. (2) No HP, SR, condition, resource or other permanent mutation escapes a refusal. (3) A legally resolved but unsuccessful action gets no automatic refund. (4) An adjudication-pending operation keeps its original identity and cannot be applied twice. (5) No reroll exploit may arise from an incomplete or refused action. (6) Actual attack and damage results are not finalized against incomplete defense or mitigation data. (7) Every restored expenditure is recorded honestly in the operation result. This is an owner-approved software transaction policy, not a claim that the Core Rulebook defines refunds. Implementing commit: the PR #1347 commit titled "Owner transaction policy: refund and identity retention for refused Sith talent damage". |

### DARK-HEALING-REFUSED-DAMAGE-001: resolution note and implementation record (2026-12-30)

Original question preserved above. Ruling: owner transaction policy of 2026-12-30 (text in the Resolution cell). Implementation in `scripts/engine/talent/sith-talent-actions.js` (unprotected; no ratchet amendment needed) with `tests/refused-transaction-refund-policy.test.mjs` (OFFLINE VERIFIED, LIVE VALIDATION PENDING):
- Dark Healing, Dark Healing Field (every target refused) and Channel Aggression: the Force Point and any debited action are returned through `beginContractedForcePoint().settle()`; the returned operation result and the chat card carry `forcePointRefunded` only when the actor's own Force Point ledger shows the receipt `rolled-back` (otherwise the card says the refund could not be confirmed). A legally resolved miss, and Improved Dark Healing half damage that lands, keep the Force Point spent.
- Identity and no reroll (requirements 4 and 5): a refused attempt keeps its rolled values in the actor flag `refusedOperations.<key>` through ActorEngine (`darkHealing`, `darkHealingField`, `channelAggression`). A retry in the same encounter reuses the stored attack total and damage and the same operation id; it must name the same target (Dark Healing, Channel Aggression) or the same targets (Dark Healing Field), otherwise it is blocked with a notice. The record is cleared when the damage lands; `SithTalentActions.clearRefusedOperation` lets a GM discard it. No new ledger was created.
- Affliction (no cost): a refused entry stays in `pendingAfflictions` with its rolled 2d6 (`rolledDamage`) and its id; the next trigger reuses that roll instead of rolling again.
- Coverage of other paths: Force Slam and Force Lightning (`phase6-force-direct-damage.js`) spend no Force Point of their own through the Force Point authority (the Slam "6d6" option is a bare formula flag), so there is no Force Point to restore there; see FORCE-SLAM-REFUSED-DAMAGE-001 and FORCE-POWER-REFUSED-USE-001 below. Slammer, Knock Heads, poison, recurring damage, mines and ion bombs have no provisional Force Point or action debit that precedes a refusable damage step (mine and bomb detonations are claimed legally resolved attack events whose per-target refusals are reported in `refusedCount` with the rolled amounts).
- Pre-existing, unchanged: Dark Healing Field and Channel Aggression have no certified Force Point contract (`ability-option-contracts.js`), so the Force Point authority already accepts their spend only with an explicit GM adjudication; adding contracts needs printed-action and page evidence and is not part of this ruling.

## FORCE-SLAM-REFUSED-DAMAGE-001: ruling coverage note (2026-12-30, appended; original entry above unchanged)

The owner transaction policy names a "Force power refused because the engine cannot safely resolve an unresolved personal shield". Force Slam is such a power, but the ruling's text speaks only to restoring a provisionally spent Force Point and to the seven transaction requirements; it does not say whether the prone condition on a Fortitude hit waits for the adjudicated damage. That remains the unresolved question of this entry, so Force Slam's prone behavior is NOT changed and the entry stays `DEFERRED_RULES_REVIEW`. Force Slam spends no Force Point through the Force Point authority, so there is nothing for the refund to restore there.

## DARK-HEALING-FIELD-PARTIAL-REFUSAL-001: Dark Healing Field when some targets resolve and one is refused (registered 2026-12-30)

| Field | Entry |
|---|---|
| Decision ID | DARK-HEALING-FIELD-PARTIAL-REFUSAL-001 |
| Rules domain | Force Points / talent use limits; damage refusal / GM adjudication |
| Feature | Dark Healing Field (Knights of the Old Republic Campaign Guide, Sith talents; printed page not established in this entry) |
| Source | See DARK-HEALING-REFUSED-DAMAGE-001 |
| Evidence (paraphrased) | One Force Point buys one use against up to three targets; the user heals half the total damage dealt, cumulative from all targets; once per encounter |
| Confirmed behavior | Owner transaction policy 2026-12-30: a legally resolved target keeps its effect and gets no refund; a refused target stays pending without duplicate application and keeps its rolled damage; the Force Point is refunded only when nothing resolved. Implemented: with at least one resolved target the Force Point stays spent, the use is recorded, healing is half of the damage that landed, and each refused target is listed in the use record (`pendingTargets`) and the card with its rolled value |
| Unresolved question | When a refused target is later reconciled by the GM, does its damage count toward the healing (and is the healing applied late), is the already-recorded use affected, and is any further Force Point involved? Nothing automatic is implemented for a late resolution |
| Options | None recorded from a source |
| Recommended ruling | None |
| Implementation impact | A refused target in a partially resolved use is never retried automatically and never rerolled; the GM adjudicates it from the recorded roll |
## HR-CT-002: conditionTrackAutoApply, autoApplyFromConditionTrack, statusEffectDurationTracking (registered 2026-12-30, Wave 20 R5 house-rule restore, condition/death/recovery group)

| Field | Record |
|---|---|
| Decision ID | HR-CT-002 |
| Rules domain | Condition track / status effects |
| Feature | conditionTrackAutoApply, autoApplyFromConditionTrack, statusEffectDurationTracking |
| Source | None printed. These are project house-rule settings; the only text is each setting's registered name and hint. Analysis: `post-1294/wave20/houserule-restore-condition-death.md` (local) |
| Evidence | Hints: "Automatically apply status effects when the condition track advances"; "Condition track automatically applies matching status effects"; "How long status effects last before automatic removal" (rounds / scenes / manual). The dormant StatusEffectsMechanics.autoApplyConditionEffects maps CT steps 1-4 to fatigued, exhausted, stunned, helpless; that mapping appears only in code, not in any setting text or source. The dormant duration code decrements a flag on every updateActor event. |
| Confirmed behavior | The GM console can apply and remove status effects manually (statusEffectsEnabled partial). Temporary effects are removed on rest when autoRemoveOnRest is on (built in this PR). |
| Unresolved question | Which status effect, if any, corresponds to each condition track step (the standard track already applies its own penalties)? What does a "round" or "scene" duration count? |
| Options | None from a book |
| Recommended ruling | None |
| Implementation impact | Settings stay hidden. The updateActor duration hook and the CT-to-effect mapping are not registered. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## FORCE-POWER-REFUSED-USE-001: spent Force power use when the power's damage is refused for GM adjudication (registered 2026-12-30)

| Field | Entry |
|---|---|
| Decision ID | FORCE-POWER-REFUSED-USE-001 |
| Rules domain | Force powers (suite use); damage refusal / GM adjudication |
| Feature | Force Lightning and Force Slam (`scripts/engine/force/force-executor.js`, `phase6-force-direct-damage.js`) |
| Source | Force power records as certified in the project; printed pages not re-verified in this entry |
| Evidence (paraphrased) | The executor makes the Use the Force check and marks the power spent (discarded) before the damage step runs; the damage step may then be refused for GM adjudication. The roll has already been made |
| Confirmed behavior | The owner transaction policy covers restoring a provisionally spent Force Point and applying the same principle to other provisional costs, but forbids reroll exploits from refused actions. No Force Point is spent by these two powers through the Force Point authority |
| Unresolved question | Is the spent power use (the suite card) a provisional resource that is restored when its damage is refused, given that restoring it would let the user make the Use the Force check again unless the original check result is retained? |
| Options | None recorded from a source |
| Recommended ruling | None |
| Implementation impact | Not changed: the power stays spent and the refused damage is reported as refused by the shared notices |
## HR-DEATH-001: deathSystem (standard / threeStrikes / negative CON), deathSaveDC, strike fields (registered 2026-12-30, Wave 20 R5 house-rule restore, condition/death/recovery group)

| Field | Record |
|---|---|
| Decision ID | HR-DEATH-001 |
| Rules domain | Death / dying |
| Feature | deathSystem (standard / threeStrikes / negative CON), deathSaveDC, strike fields |
| Source | None printed. These are project house-rule settings; the only text is each setting's registered name and hint. Analysis: `post-1294/wave20/houserule-restore-condition-death.md` (local) |
| Evidence | Hint: object { system, strikesUntilDeath, returnToHP, strikeRemoval, displayStrikes, deathAtNegativeCon, massiveDamageThreshold }; manifest text "Standard uses -10 HP. Three Strikes uses death saves. Negative CON uses negative constitution score"; deathSaveDC "Used only in the Three Strikes system". Sole reader CombatRules getters (protected); no caller. Existing authority: threshold-engine eliminateInstantDeath (live), and AMEND-32 (PR 1371) which persists the single `dead` status for Coup de Grace only. |
| Confirmed behavior | Ordinary death/unconscious handling is the existing threshold and condition-track path; CDG-RD-009 (persisting `dead` for ordinary threshold deaths) is already deferred. |
| Unresolved question | Are Three Strikes and Negative CON intended variants and what are their exact rules (save timing, strike removal, return HP, what -10 HP means in SWSE)? How do they relate to CDG-RD-009? |
| Options | None from a book |
| Recommended ruling | None |
| Implementation impact | Settings stay hidden. No competing death hook is registered. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### FORCE-POWER-REFUSED-USE-001: owner ruling and implementation record (2026-12-30)

Original question preserved above. Owner ruling (2026-12-30): Force Lightning and Force Slam against damage held for GM adjudication return an honest refused result; the Force Point and the suite use are restored without a reroll, under the pending / terminal rules (a PENDING operation keeps its original roll results and identity until adjudicated; a TERMINALLY refused operation cannot exploit provisional refunds). Implemented in the existing executor and settle route (`phase6-force-direct-damage.js` middleware, `force-executor.js` returns the Force Point receipt) using the same stored-roll ledger as the Sith talents (`scripts/utils/damage-refusal.js`). Offline verified, live validation pending. Limitation recorded: the bonus-die Force Point is finalized by RollCore before damage resolves, so its provisional return is a plain `gainForcePoints` of the normal-pool point (confirmed by the resulting total); a spend that included bonus-pool entries is not returned and the result says so.

## PENDING-REFUSED-OPERATION-LIFETIME-001: how long a pending refused operation (stored roll, provisionally refunded Force Point) may remain open (registered 2026-12-30)

| Field | Entry |
|---|---|
| Decision ID | PENDING-REFUSED-OPERATION-LIFETIME-001 |
| Rules domain | Force Points; damage refusal / GM adjudication; encounter timing |
| Feature | Sith talents (Dark Healing, Dark Healing Field, Channel Aggression), Affliction, Force Lightning, Force Slam |
| Source | Owner transaction policy and pending / terminal ruling, 2026-12-30 (no printed source) |
| Evidence (paraphrased) | The ruling says a pending operation keeps its roll and identity until adjudicated. Scoping the held record to the encounter would let it lapse at encounter end, after which a fresh use rolls again while the earlier refusal's Force Point was already returned: a free reroll |
| Confirmed behavior | Implemented per the ruling as written: a held operation does not expire with the encounter; it ends only when its damage lands or a GM clears it (terminal; the Force Point is charged again at the clear and the clear is recorded with its reason). A different target is blocked while one is held |
| Unresolved question | Should a held operation lapse at some point other than landing or a GM clear (for example the end of the encounter), and if so what happens to its Force Point and roll? |
| Options | None recorded from a source |
| Recommended ruling | None |
| Implementation impact | None until ruled; as implemented a held operation can outlast the encounter |
## HR-REC-001: recoveryTiming and the Treat Injury family (healingSkillEnabled, firstAid*, longTermCare*, performSurgery*, surgeryFailureDamage, criticalCare*, revivifyEnabled, revivifyWindow) (registered 2026-12-30, Wave 20 R5 house-rule restore, condition/death/recovery group)

| Field | Record |
|---|---|
| Decision ID | HR-REC-001 |
| Rules domain | Recovery / healing house rules |
| Feature | recoveryTiming and the Treat Injury family (healingSkillEnabled, firstAid*, longTermCare*, performSurgery*, surgeryFailureDamage, criticalCare*, revivifyEnabled, revivifyWindow) |
| Source | None printed. These are project house-rule settings; the only text is each setting's registered name and hint. Analysis: `post-1294/wave20/houserule-restore-condition-death.md` (local) |
| Evidence | recoveryTiming hint: "When recovery applies during rest periods" (afterRest / perDay / both). Family hints name formulas ("levelPlusDC", "characterLevel", "conBonus", "fixed") without defining them. The live GM recovery console (gm-combat-recovery-service.js:30-34) hard-codes its own DCs and amounts (First Aid 5, Surgery 10, Critical Care/Stabilize 1, Revivify 1) which differ from the settings text; its "Critical Care" is a stabilize action, not the "repeated Medpac use" the setting describes. revivifyWindow text says its enforcement is not implemented. |
| Confirmed behavior | The GM console performs recovery and Treat Injury workflows manually and is the live authority; RecoveryMechanics.performRecovery is live through it. |
| Unresolved question | Do the settings replace the console amounts, and what do the named formulas mean? What does "perDay" / "both" timing mean for a GM-confirmed rest? Is the console "Critical Care" the setting's Critical Care? |
| Options | None from a book |
| Recommended ruling | None |
| Implementation impact | Settings stay hidden. No automatic rest recovery hook is registered; the console is unchanged. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## FORCE-SLAM-PARTIAL-REFUSAL-001: Force Slam when some targets resolve and some are refused for GM adjudication (registered 2026-12-30)

| Field | Entry |
|---|---|
| Decision ID | FORCE-SLAM-PARTIAL-REFUSAL-001 |
| Rules domain | Force powers; damage refusal / GM adjudication |
| Feature | Force Slam (`phase6-force-direct-damage.js`) |
| Source | See DARK-HEALING-FIELD-PARTIAL-REFUSAL-001 and FORCE-POWER-REFUSED-USE-001 |
| Evidence (paraphrased) | One use affects every creature in the cone with one damage roll |
| Confirmed behavior | Implemented: if every target is refused the use is restored; if at least one target resolves the use and Force Point stay spent, resolved targets stay resolved, the refused targets are reported with their rolled damage and receive no damage and no Prone |
| Unresolved question | Does a refused target the GM later resolves (damage and Prone) change the use or the Force Point? No late resolution is automated |
| Options | None recorded from a source |
| Recommended ruling | None |
| Implementation impact | A refused target in a partial use is never rerolled and never automatically retried |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

### DARK-HEALING-REFUSED-DAMAGE-001 / FORCE-SLAM-REFUSED-DAMAGE-001: terminal clear takes back every restored cost (implementation record, 2026-12-30)

Owner ruling applied (no new rules question): a terminally refused operation must not allow repeat attempts through provisional refunds. The GM clear (`clearHeldOperation`) takes back everything the refusal restored, all or nothing; if any step cannot be confirmed nothing changes and the operation stays pending. Restored-cost table: Force Lightning / Force Slam restore the suite use (power un-discarded) and, when a Force Point was spent and its refund confirmed, the Force Point; Dark Healing restores the Force Point and the debited standard action (action re-debited only in the same combat turn, otherwise the expiry is recorded); Dark Healing Field and Channel Aggression restore the Force Point only (no printed action contract). Residual limitation: two GMs on different clients clearing at the same instant are narrowed (serialized per client, held record re-read inside, pre-commit identity check) but there is no cross-client lock. Test: `tests/held-operation-gm-clear.test.mjs`. OFFLINE VERIFIED, LIVE VALIDATION PENDING.
## DROID-SIZE-SCALE-001: scale of a creature with no recorded size (registered 2026-12-30, FC-028/FC-144 part 2)
| Field | Value |
|---|---|
| Decision ID | DROID-SIZE-SCALE-001 |
| Rules domain | Scale (character vs starship scale) |
| Feature | `ScaleEngine.getActorScale` (`scripts/engine/combat/scale-engine.js`), 9 callers: an actor with no recorded size is treated as character scale |
| Source | Not yet researched; the printed scale rules and which creature sizes (if any) operate at starship scale have not been confirmed from the books for this entry |
| Evidence | The code treats a vehicle as starship scale, Gargantuan and the Colossal sizes as starship scale, and everything else, including a creature with a blank size, as character scale |
| Confirmed behavior | Vehicles are starship scale (code); sized creatures follow the size lists above |
| Unresolved question | Does a creature whose size is unknown count as character scale, or must scale-dependent calculations refuse or go to the GM like the other size-dependent operations? |
| Options | None recorded from a book |
| Recommended ruling | None |
| Implementation impact | `getActorScale` is unchanged by AMEND-36. Until ruled, a creature with no recorded size is assumed character scale in mixed-scale comparisons |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## FC024-NPC-RD-001 — Published NPC stat blocks that print no species

| Field | |
|---|---|
| Decision ID | FC024-NPC-RD-001 |
| Rules domain | Equipment readiness / NPC anatomy |
| Feature | Drawing a weapon on published archetype NPCs whose stat block prints no species (about 37 generic nonheroic archetypes: Brute, Bureaucrat, Citizen, Con Artist, Trader, Technician, and others; names in `docs/audits/fc024-npc-weapon-readiness/README.md`) |
| Source | Threats of the Galaxy and Core-era archetype entries, for example "Brute CL 1 / Medium nonheroic 3" and "Bureaucrat CL 1 / Medium nonheroic 3" (headings in the supplied OCR text; no page numbers recorded here) |
| Evidence | The printed header gives size and class only. `system.race` holds the class word "Nonheroic". Weapon draw needs certified anatomy, which comes only from a species record. |
| Confirmed behavior | The adapter refuses the draw (`species-evidence-unavailable`, reason `species-not-in-registry`), writes nothing and defaults nothing. A GM-declared species on the sheet (`system.species`) lets the draw proceed (tested). |
| Unresolved question | Whether such archetypes may be treated as a default humanoid anatomy for equipment purposes, or must keep requiring a GM-declared species. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | Until ruled, these NPCs keep the GM-declared-species workflow. No default is applied. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |

## FC024-NPC-RD-002 — Publication of a multi-publication species on a published NPC

| Field | |
|---|---|
| Decision ID | FC024-NPC-RD-002 |
| Rules domain | Species / source selection |
| Feature | Published NPCs of Bith, Chadra-Fan, Chagrian, Chiss, Neimoidian, Krevaaki and Barabel (Ananah Kragana, Bith Black Sun Vigo, Haako, Kaah Ohtok, Darth Wyyrlok, Chiss Mercenary, Fehlaaur, Thrawn, Dool Pundar, Vodo-Siosk Baas, Yissk) |
| Source | SPECIES-RD-001 resolution (explicit publication selection; "the system never silently selects a sourcebook") |
| Evidence | The NPC records do not record the book they were printed in, and several of these NPCs appear in more than one book. |
| Confirmed behavior | The adapter refuses the draw (`publication-selection-NO_VERSION_SELECTED`); nothing is chosen. |
| Unresolved question | Whether an NPC's own stat-block book may stand as its publication selection (recording `system.speciesVariant.id` on the record), which would unblock these NPCs, or whether the GM must select it. |
| Options | None derivable from the sources. |
| Recommended ruling | None |
| Implementation impact | These NPCs stay blocked with a plain reason. |
| Status | `DEFERRED_RULES_REVIEW` |
| Decision authority | Project owner |
| Resolution | |
