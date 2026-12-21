# Canonical prerequisite integrity — census and repair (2026-12-21)

Scope: the P0 "Canonical Prerequisite Integrity and Feat Browser Repair" directive. Generated from
`data/generated/canonical-prerequisite-index.json` by `tools/build-canonical-prerequisite-index.mjs`; do not hand-edit the table.

## Root causes

1. **Incomplete structures certified `COMPILED`.** `tools/lib/prq-facts.mjs` validated only ability minimums and BAB against the
   printed text. A structure that dropped a feat, talent or trained-skill clause (Echani Training without Martial Arts I) passed and
   was evaluated permissively.
2. **Compiled skill leaves never matched a trained actor.** Leaves name skills by canonical id (`6d2ac22d9fcf402f`) or compact slug
   (`usetheforce`). `canonicalizeSkillKey` returned both unchanged, so trained characters (keyed `stealth`, `useTheForce`) were refused,
   and the raw id reached the player ("Requires training in 6d2ac22d9fcf402f"). All 42 COMPILED records with a skill leaf were affected,
   including Force Training after PG-RD-002 (#1251).
3. **Fail-open text path.** An unparsed prerequisite clause is advisory (passes). While the canonical feat registry is not loaded, a feat
   name ("Martial Arts I") is unparsed, so feat chains passed.
4. **Feat browser.** Search always used the full catalog regardless of the Legal Only toggle, and selection trusted the cached
   `isAvailable` flag.

## Repair

- Index builder: a structure that omits a clause naming a canonical feat/talent, has fewer `skillTrained` leaves than "Trained in"
  clauses, or names no canonical skill is demoted to the new state `STRUCTURE_INCOMPLETE`. The runtime then evaluates the full printed
  text (stricter, never more permissive). Source disputes keep `TEXT_STRUCTURE_CONFLICT` (owner rulings PRQ-SRC-001..004).
- `canonicalizeSkillKey` resolves canonical skill ids and compact slugs (one shared table, `CANONICAL_SKILL_ID_TO_KEY`); messages use
  `skillDisplayLabel` ("Requires training in Stealth").
- `PrerequisiteChecker`: an unparsed clause is unmet while the canonical feat registry is not loaded.
- Feat step: Available Only (default) / Show All governs browsing and search; selection re-evaluates prerequisites through
  `AbilityEngine.evaluateAcquisition` (fails closed on error). Finalization already re-checks through
  `validateFinalProgressionPrerequisites`, now proven for Echani Training.

No prerequisite was added to, or removed from, any structure. Completing the demoted structures (adding the omitted uuid leaves to
`data/canonical/feats.json` / talent sources) is follow-up data work; until then those records are evaluated from their printed text.

## Census: records demoted to STRUCTURE_INCOMPLETE

| Domain | Record | Printed prerequisite text | Omitted from structure |
|---|---|---|---|
| feat | Attack Combo (Fire and Strike) | Attack Combo (Melee), Attack Combo (Ranged), Base Attack Bonus +9 | Attack Combo (Melee); Attack Combo (Ranged) |
| feat | Collateral Damage | Rapid Shot, Base Attack Bonus +6 | Rapid Shot |
| feat | Coordinated Barrage | Coordinated Attack, Base Attack Bonus +5 | Coordinated Attack |
| feat | Crossfire | Point-Blank Shot, Precise Shot, Base Attack Bonus +6 | Point-Blank Shot; Precise Shot |
| feat | Deadeye | Point-Blank Shot, Precise Shot, Base Attack Bonus +4 | Point-Blank Shot; Precise Shot |
| feat | Deadly Sniper | Sniper, Trained in Stealth, Base Attack Bonus +9 | Sniper |
| feat | Dual Weapon Mastery II | Dexterity 15, Dual Weapon Mastery I, Base Attack Bonus +6 | Dual Weapon Mastery I |
| feat | Dual Weapon Mastery III | Dexterity 17, Dual Weapon Mastery I, Dual Weapon Mastery II, Base Attack Bonus +11 | Dual Weapon Mastery I; Dual Weapon Mastery II |
| feat | Echani Training | Dexterity 13, Martial Arts I | Martial Arts I |
| feat | Force Regimen Mastery | Force Sensitivity, Trained in Use the Force | Force Sensitivity |
| feat | Knife Trick | Lightning Draw, Quick Draw, Trained in Stealth | Lightning Draw; Quick Draw |
| feat | Knock Heads | Strength 13, Dexterity 13, Multi-Grab | Multi-Grab |
| feat | Martial Arts II | Martial Arts I, Base Attack Bonus +3. | Martial Arts I |
| feat | Martial Arts III | Martial Arts I, Martial Arts II, Base Attack Bonus +6 | Martial Arts I; Martial Arts II |
| feat | Rancor Crush | Strength 15, Crush, Pin, Base Attack Bonus +1 | Crush; Pin |
| feat | Return Fire | Dexterity 15, Quick Draw, Weapon Focus (Chosen Weapon) | Quick Draw |
| feat | Sniper | Point-Blank Shot, Precise Shot, Base Attack Bonus +4 | Point-Blank Shot; Precise Shot |
| feat | Superior Tech | Intelligence 17, Tech Specialist, 9th Character Level | Tech Specialist |
| feat | Vehicle Systems Expertise | Tech Specialist, Trained in Mechanics. | Tech Specialist |
| talent | Blaster Turret III | Blaster Turret I, Blaster Turret II | Blaster Turret I |
| talent | Bodyguard II | Attract Minion, Bodyguard I | Attract Minion |
| talent | Bodyguard III | Attract Minion, Bodyguard I, Bodyguard II | Attract Minion; Bodyguard I |
| talent | Confounding Attack | Tangle Up, Uncanny Instincts | Uncanny Instincts |
| talent | Cramped Quarters Fighting | Spacehound, Starship Raider | Spacehound |
| talent | Crippling Hit | Expert Gunner, System Hit | Expert Gunner |
| talent | Cunning Strategist | Disruptive, Walk the Line | Disruptive |
| talent | Custom Model | Improvised Device, Tech Specialist | Tech Specialist |
| talent | Disarming Attack | Improved Disarm, Intelligence 13, Weapon Specialization with the chosen weapon | Improved Disarm |
| talent | Double Up | Find an Opening, Seize the Moment | Seize the Moment |
| talent | Dread | Hunter's Mark, Hunter's Target | Hunter's Mark |
| talent | Engineer | Educated, trained in the Knowledge (technology) skill | trained skills: text 1 vs structure 0 |
| talent | Experienced Brawler | Melee Smash, Stunning Strike | Melee Smash |
| talent | Extreme Explosion | Skilled Demolitionist, Shaped Explosion | Skilled Demolitionist |
| talent | Fear Me! | Attract Minion, Inspire Fear I, Inspire Fear II | Inspire Fear I |
| talent | Fluster | Presence, trained in Persuasion | trained skills: text 1 vs structure 0 |
| talent | Force Reflexes | Force Sensitivity, Starship Tactics, Force Pilot | Force Sensitivity; Starship Tactics |
| talent | Get Into Position | Base attack bonus +5, Reconnaissance Team Leader | Reconnaissance Team Leader |
| talent | Get Some Distance | Advantageous Positioning, Shift | Shift |
| talent | Greater Devastating Attack | Greater Weapon Focus; Devastating Attack; Weapon Focus with the chosen weapon | Greater Weapon Focus |
| talent | Greater Focused Force Talisman | Force Talisman, Focused Force Talisman | Force Talisman |
| talent | Greater Weapon Specialization | Greater Weapon Focus; Weapon Focus with the chosen weapon; Weapon Specialization with the chosen weapon | Greater Weapon Focus |
| talent | Hide in Plain Sight | Hidden Movement, Improved Stealth | Improved Stealth |
| talent | Ignore Damage Reduction | Teräs Käsi Basics, Martial Arts I | Martial Arts I |
| talent | Impel Ally III | Impel Ally I, Impel Ally II | Impel Ally I |
| talent | Improved Surveillance | Surveillance, trained in the Perception skill | trained skills: text 1 vs structure 0 |
| talent | Improved Weaken Resolve | Presence; Weaken Resolve | Presence |
| talent | Inspire Wrath | Impel Ally I, Impel Ally II | Impel Ally I |
| talent | Inspire Zeal | Bolster Ally, Inspire Confidence, Ignite Fervor. | Bolster Ally; Inspire Confidence |
| talent | Intimidating Defense | Presence, trained in Persuasion | trained skills: text 1 vs structure 0 |
| talent | Make a Break for It | Spacehound, Stellar Warrior | Spacehound |
| talent | Noble Fencing Style | Trained in Deception and Persuasion | skill "deceptionandpersuasion": structure names no canonical skill |
| talent | Nowhere to Run | Hunter's Mark, Hunter's Target, Nowhere to Hide | Hunter's Mark |
| talent | Outmaneuver | Deployment Tactics, Field Tactics. | Deployment Tactics |
| talent | Persistent Haze | Clear Mind, Force Haze | Clear Mind |
| talent | Powerful Friends | Connections, Influential Friends | Connections |
| talent | Rally | Born Leader, Distant Command. | Born Leader |
| talent | Reactionary Attack | Born Leader, trained in Persuasion | trained skills: text 1 vs structure 0 |
| talent | Relentless | Hunter's Mark, Hunter's Target. | Hunter's Mark |
| talent | Reset Initiative | Acute Senses, Improved Initiative, trained in the Initiative skill | Acute Senses; trained skills: text 1 vs structure 0 |
| talent | Revenge | Dark Presence; Power of the Dark Side | Power of the Dark Side |
| talent | Roll With It | Bodyguard's Sacrifice, Take the Hit | Bodyguard's Sacrifice |
| talent | Shadow Striker | Hidden Movement, Improved Stealth | Improved Stealth |
| talent | Shift Defense III | Shift Defense I; Shift Defense II | Shift Defense I |
| talent | Sniping Master | Sniping Assassin, Sniping Marksman | Sniping Assassin |
| talent | Swift Strider | Long Stride, Sidestep | Long Stride |
| talent | Tag | Hunter's Mark, Hunter's Target | Hunter's Mark |
| talent | Telepathic Influence | Telepathic Link, trained in Use the Force | trained skills: text 1 vs structure 0 |
| talent | Teräs Käsi Mastery | Teräs Käsi Basics, Martial Arts I, Martial Arts II, Martial Arts III | Martial Arts I; Martial Arts II; Martial Arts III |
| talent | Terrify | Frighten, Inspire Fear I, Inspire Fear II | Inspire Fear I |
| talent | Total Concealment | Hidden Movement, Improved Stealth. | Improved Stealth |
| talent | Treacherous | Improved Soft Cover, Innocuous | Innocuous |
| talent | True Betrayal | Cast Suspicion, Friend or Foe | Cast Suspicion |
| talent | Two-Faced | Dirty Tactics, Misplaced Loyalty | Dirty Tactics |
| talent | Unarmed Counterstrike | Teräs Käsi Basics, Unarmed Parry, Martial Arts I, Martial Arts II | Teräs Käsi Basics; Martial Arts I; Martial Arts II |
| talent | Unarmed Parry | Teräs Käsi Basics, Martial Arts I, Martial Arts II | Martial Arts I; Martial Arts II |
| talent | Uncanny Dodge I | Acute Senses; Improved Initiative | Acute Senses |
| talent | Uncanny Dodge II | Acute Senses; Improved Initiative; Uncanny Dodge I | Acute Senses; Improved Initiative |
| talent | Unsavory Reputation | Inspire Fear I, Inspire Fear II, Inspire Fear III, Notorious | Inspire Fear I; Inspire Fear II |
| talent | Unseen Eyes | Clear Mind, Force Haze | Clear Mind |
| talent | Urgency | Impel Ally I, Impel Ally II, Impel Ally III | Impel Ally I; Impel Ally III |
| talent | Virus | Electronic Sabotage, trained in Use Computer | trained skills: text 1 vs structure 0 |
| talent | Weak Point | Acute Senses, Keen Shot | Acute Senses |
| talent | Whirling Death | Melee Smash, Unrelenting Assault | Melee Smash |
