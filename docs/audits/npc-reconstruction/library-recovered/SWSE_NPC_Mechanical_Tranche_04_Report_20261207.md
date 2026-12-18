# SWSE NPC Reconstruction - Mechanical Phase 3, Tranche 04

**Date:** 2026-12-07  
**Book:** *Threats of the Galaxy*  
**Work scope:** Full printed mechanical-source transcription of nine known NPC statblocks on printed pages 24-28 and 31-35.  
**Source authority:** `SAGA EDITION - Threats of the Galaxy.pdf`; SHA-256 `63e62aa5acca70469b22a957c4e72a0a099d57fa99f7023a915ed5f584d1d62f`.  
**Repository authority for item identities only:** `docflowGM/foundryvtt-swse`, `main` `25052d6c576504ba014575c14cb973bb789054cb`.  
**Mutation boundary:** Local JSON evidence and audit notes only. No repo push, live compendium edit, UUID fabrication, or Foundry Actor import.

## Outcome

Nine more NPCs have mechanically transcribed printed statblocks. The nine source records contain **79 printed feat clauses, 44 talent clauses, 28 Force-power clauses, two Force techniques, one Force secret, 18 distinct attack rows, 33 possession/equipment clauses, and 60 skill entries**. Top-line Force/Dark Side/Destiny, flat-footed defenses, key conditions, and special actions were retained separately. None of these claims is yet certified as a Foundry owned Item instance or an executed actor behavior.

| NPC | Printed page | Mechanical distinctions preserved |
|---|---:|---|
| Con Artist | 24 | Printed knife damage `1d4`, not OCR `144`; corrected skill-training/weapon-proficiency punctuation; Nonheroic 3/Scoundrel 2. |
| Crime Lord | 25 | Eight talent clauses, including ranked `Inspire Fear I` and `Sneak Attack +1d6`; enforcers and 8th-level minion are separate actor/follower references, not a new equipment item. |
| Hutt Crime Lord | 27 | Base Will 29 versus conditional Will 34 against mind-influencing effects; Force resistance, speed 1 square, stun weapon, and external minion. |
| Dark Jedi | 28 | Base Reflex 21 versus conditional Lightsaber Defense 22; standard and Rapid Strike lightsaber alternatives; three Force powers. |
| Jerec | 31 | Two +17 lightsaber strikes for Double Attack, `Lightsaber Defense (2)`, `Force lightning (2)`, Force secret/technique, and the printed class split. The adjacent Miraluka species sidebar is not a second set of NPC-owned talents. |
| Dark Side Adept | 32 | Nonheroic 3/Noble 5; preserved the printed **combined** `Skill Training (Knowledge (galactic lore), Persuasion)` clause as a source fact, without inventing a V2 dual-choice grant. |
| Primitive Dark Side Adept | 33 | `Force Sensitive` printed spelling, `Force Training (2)`, `Force slam (2)`, Evasion, and ranged autofire option kept distinct from printed attack rows. |
| Desann | 33 | Damage reduction 2, Evasion, species rage, Force powers, and *Doomgiver* as a starship reference rather than a personal attack/item. |
| Diplomat | 35 | Nonheroic 6/Noble 1, Presence talent/action, and full printed feat/skill/equipment list. |

Page 26's **two different Black Sun Vigos** were already separately transcribed in Tranche 01, and page 34 contains narrative/encounter content rather than a new printed NPC statblock. No census additions were made in this tranche.

## Foundry base-pack identity crosswalk

Read-only inspection of `packs/feats.db` (blob `2eafb7d58521b49dd9d9a2a5558e5fafc1bc7742`) and `packs/talents.db` (blob `17e62815f67a42d0b7dca67bca9d75328a4a7f7f`) established **123/123 base-pack name/identity candidates** for the printed feat and talent clauses. This is *not* instance legality or function certification.

**Nontrivial identity and instance blockers:**

- **Notorious** appears as two different canonical talent pack records: `09744041cdcc9e22` (Infamy tree, Core p.210) and `c67cbd59abd1cc53` (Bounty Hunter tree, Core p.209). Both Crime Lord NPCs print the talent name. The intended Infamy-tree identity is plausible from context, but name-only automatic binding is prohibited pending authoritative tree confirmation.
- `Force Sensitive` (printed in Primitive Dark Side Adept and Desann) is source spelling; the feat pack names `Force Sensitivity`. The crosswalk records a non-exact alias; original source text remains unchanged.
- `Point Blank Shot` is printed without the hyphen; base feat pack is `Point-Blank Shot`. Do not treat name normalization as proof of parameter or effect correctness.
- Weapon Proficiency/Focus, Skill Training/Focus, Double Attack, repeated Force Training and ranked talents require the V2 choice/instance and resource contract. Jerec's `Lightsaber Defense (2)` must not silently become rank one.
- `Skill Training (Knowledge (galactic lore), Persuasion)` prints two skill names in one clause. The source claim is preserved, but V2 legality requires explicit resolution rather than a synthetic dual-choice feat.

The complete per-claim evidence is in `SWSE_NPC_Threats_Tranche_04_Pack_Identity_Crosswalk_20261207.json`; each row explicitly says `instanceBindingAndLegalityCertified: false` and `actorRuntimeCertified: false`. The live V2 compendium `canonicalUuid` fields remain null.

## Validation and state

The independent QA completed **42 passing checks**, including baseline source identity/CL preservation, exact nine printed-mechanics evidence changes, exactly five prior queue-metadata normalizations, 123 printed feat/talent crosswalk clauses, the two Notorious duplicate-name collisions, no droid catalog changes, no other mechanical-book changes, no invented canonical UUIDs, and no runtime certification claims. No changes were made to Heroic/Nonheroic catalogs.

Previous Tranche 01 queue records used `fullStatblockPrintedFieldsChecked` while newer ones used `fullPublishedStatblockSourceReviewed`. Five historic queue rows were normalized to expose the newer field *without removing the old flag or changing any mechanics*. The Threats evidence file and review queue now both report **22 records with explicit full printed statblock transcriptions**. Remaining *Threats* records without this evidence tier: **77**.

**Corpus:** 559 known non-droid NPCs (482 Heroic, 77 Nonheroic); 154 droid NPCs remain excluded. All 559 known NPCs have their earlier *selected numerical fields* checked against printed pages. **Full mechanical and runtime certifications: 0 newly granted.** Book-wide unindexed-statblock exhaustiveness is not certified.

## Open blockers / next execution tranche

1. Continue explicit printed-field transcriptions for the next *Threats* NPCs after page 35. Prioritize Doctor, Emergency Crew Member, Engineer, and other statblocks with attack variants or OCR-column contamination.
2. Adjudicate `Notorious` tree identity and the printed dual-skill `Skill Training` source line against published class and talent authorities before creating any V2 Item instances.
3. Check the actual V2 feat and talent choice schemas, multiattack action rules, resources and conditional defense application in source code and Foundry runtime. A base-pack ID does not establish execution.
4. Resolve equipment and weapons, including minion/ship references, to the existing V2 item and Actor contract. Never create a second mechanics authority.
5. Preserve KOTOR's printed `Untrained 3` ambiguity and Clone Trooper Battalion's nonordinary ground-unit status as import blocks. Continue independent census-exhaustiveness review.

**Durable output:** Full checkpoint ZIP, changed-files ZIP, source transcript, identity crosswalk, read-only independent QA, and source-page images. **No GitHub commit or Foundry write.**