# FC-083 personal energy shield: source-backed mechanics review (documents only, no code, no rulings)

Status: DEFERRED_RULES_REVIEW input for the project owner. Written 2026-12-29. Recommended ruling: none (not requested).
Evidence: books under /mnt/project-files (OCR text). The OCR carries no printed page numbers, so each citation gives the book, the section heading and the OCR line number. **Printed pages are not established and the PDFs were not available; verify against the PDF before any ruling is recorded.**
Related engineering analysis: wave20/agent19-vehicle-defense-shields.md (PR 1330). This document adds the rules evidence only.

## 1. What the published text establishes
Source A, Core Rulebook, Combat chapter, "Shield Rating (SR)" (OCR line ~15357):
- Characters, devices and vehicles can have a shield rating. Whenever the target takes damage from an attack, the damage is reduced by the SR; remaining damage goes to hit points, and damage reduction applies normally to what remains (OCR is garbled at "...reduction normally"; verify wording).
- Shield Damage: if the damage from an attack **exceeds** the target's SR, the SR drops by 5, cumulatively, to a minimum of zero.
- Recharge (devices/vehicles): three swift actions on the same or consecutive rounds, DC 20 Mechanics, restores 5 SR up to the normal maximum. A droid recharges its own shield by three swift actions and a DC 20 Endurance check.
- Core, Weapons, Lightsabers (line ~11458): lightsabers ignore DR, but a target's shield rating reduces a lightsaber's damage normally.
Source B, Knights of the Old Republic Campaign Guide, Equipment, "Energy Shields" under the armor section (OCR lines 6592-6652; Table 5-4 referenced for prices but the price rows are not in the OCR):
- Energy shields give a character a Shield Rating that "functions exactly as vehicle and starship shields".
- The generator is worn on a forearm or upper arm and is activated as a swift action. Shields typically have 5 charges and can be activated only once per encounter. Each activation uses one charge and lasts through the end of the encounter.
- An energy shield protects only against weapons that deal **energy damage**; a weapon that deals any other damage type bypasses the SR entirely.
- Three varieties: light, medium, heavy, matching armor types. Using an active shield without the matching Armor Proficiency: -5 penalty to Reflex Defense and no Dexterity bonus to Reflex, though the shield still works. The armor check penalty always applies while active. Maximum Dexterity bonus applies only while activated. Required proficiency by SR: 5 and 10 light, 15 and 20 medium, 25+ heavy. An energy shield can be added to armor as an accessory. Armor templates apply only if the template says it can be used on energy shields, and only while the shield is active.
- Light/medium/heavy shield rows (KOTOR table, OCR 6575-6584) list equipment bonuses of +4 / +3 / +2 with weight 1 kg. The column header alignment is garbled in OCR; verify which defense the bonus applies to.
- Sonic damage is energy damage "in all ways" (KOTOR, Sonic Damage, OCR ~6497).
Source C, KOTOR Campaign Guide, soldier talent **Shield Expert** (Armor Specialist tree, OCR ~2680): once per encounter, swift action, regain 10 SR on an active personal shield, up to the shield's maximum; prerequisite Armor Proficiency (light).
Source D, KOTOR, Field Detection (Force Sight/Brawler list, OCR ~5655): against a person or droid using a personal shield, a successful check reduces its SR by 5 against the user's attacks until the end of the user's turn.
Source E, Rebellion Era Campaign Guide, Shield Gauntlet (OCR ~4506): light armor worn over other armor; it gives no benefit to the untrained, and talents of the Kilian Ranger tree use it to deflect ranged attacks; needs an energy cell. Describes a different device from the KOTOR energy shield; the Kilian talents are not part of FC-083.

## 2. Where the sources agree and disagree
- Agree: SR is a property of the shield itself (the maximum is "the shield's maximum"; Shield Expert restores "the shield's" SR). This is rules evidence that SR belongs to the shield, which bears on the item-versus-actor question below without settling the engineering choice.
- **Conflict / ambiguity 1 (trigger for losing 5 SR).** Core's general rule says damage that **exceeds** the SR lowers it. Core's droid shield generator entry (Droid Systems, "Shield Generator", OCR ~18556) says damage **equal to or greater than** the SR lowers it. KOTOR says personal shields work "exactly as vehicle and starship shields" without saying which trigger applies. The code or data cannot choose between "exceeds" and "equal or greater" without a ruling.
- **Ambiguity 2 (which damage counts as "energy").** KOTOR says only energy damage is stopped, and says sonic counts as energy. The books searched do not list which other damage types (ion, fire, cold, acid, electricity, force) count as energy for this purpose. Do not infer from lore.
- **Ambiguity 3 (stacking with other SR).** Neither source says what happens when a creature has a personal shield and also has a vehicle or droid generator SR, or two personal shields. The engineering note says the resolver keeps "highest only"; no source here establishes it.
- **Ambiguity 4 (recharge and recovery of personal shields).** Core's recharge text covers devices, vehicles and droids; KOTOR adds only the Shield Expert talent. No text found says whether a person can recharge a worn personal shield by the Mechanics action, or what refreshes the five charges.
- **Ambiguity 5 (charges versus once per encounter).** KOTOR says 5 charges and once per encounter; it does not say how charges recover (between adventures, by recharge, by cost). Not specified in the text found.
- **Ambiguity 6 (interaction with Reflex Defense bonus).** The shield table gives an equipment bonus, while the text describes only the penalty case; whether the bonus applies while the shield is merely worn and inert is not stated ("when activated" is stated only for Max Dex and for templates).

## 3. What this means for the open questions (b), (d), (e)
- (d) Who holds the shield rating: the books place SR on the shield and refer to "the shield's maximum", but they do not say where Foundry should store it. That remains the engineering choice in agent19 (item with derived projection versus actor mirror). No rules decision is needed for it.
- The rules questions that block implementation are ambiguities 1-6 above. Until ruled, a personal energy shield should keep its verified description and stay unautomated, as DEFERRED_RULES_REVIEW. Nothing in this review changes any code.

## 4. Proposed register entries (not applied; the append-only register was not edited)
Decision IDs to assign by the register owner. Domain: equipment/combat. Feature: Energy shields (KOTOR CG) and Shield Rating (Core). Confirmed behavior: section 1. Unresolved: ambiguities 1-6. Options: only those the text supports (ambiguity 1: "exceeds" per Core general rule, or "equal to or greater" per Core droid generator). Recommended ruling: none. Implementation impact: FC-083 behavior, personal shield absorption in the protected ShieldMitigationResolver and derived calculator, Shield Expert and Field Detection talent actions. Status DEFERRED_RULES_REVIEW.

## 5. Source evidence for the droid questions (b), (e) found while searching
Core Rulebook, Droids chapter, "Speed (by droid size)" table, OCR ~17810 (the table is "Droid Locomotion"; verify the printed table number and page):
- Walking: up to Small 4 squares, Medium 6, Large or bigger 8.
- Wheeled: 6 / 8 / 10. Tracked: 4 / 6 / 8. Hovering: 6 / 6 / 6. Flying: 9 / 12 / 12.
- Cost formula by locomotion: 10, 5, 20, 100 or 200 x cost factor x speed squared (OCR truncates the end of each row).
The first column is "Up to Small", so the printed table assigns speeds for Fine, Diminutive and Tiny droids as well, using the Small column. That addresses the "Fine/Diminutive speeds missing source data" concern: the data is not missing from the Core table, if the PDF confirms the header. This review does not apply it to any droid.
Core, "Droids as characters" (OCR ~17640): a player may choose a Medium or Small droid; other sizes are GM-controlled. Medium droids have a walking locomotion with speed 6; Small droids have a tracked locomotion with speed 4 (+2 Dex, -2 Str). So the default locomotion by size is stated for those two sizes only.
Not settled by the text: any default for an unsized stock droid (the 23), the builder's initial selection when none is made, and Core's Table 11-2 size rows for Fine/Diminutive droid ability modifiers (not read here).
