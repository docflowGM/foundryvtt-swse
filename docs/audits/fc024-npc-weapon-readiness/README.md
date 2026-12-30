# FC-024 published NPC weapon readiness (follow-up to #1304 and #1319)

Evidence: OFFLINE VERIFIED, LIVE VALIDATION PENDING. Test: `tests/fc024-published-npc-weapon-readiness.test.mjs` (real planner/executor, production species adapter, canonical weapon registry, attack gate). Census: `readiness-census.json` (regenerate with `FC024_WRITE_REPORT=1 node tests/fc024-published-npc-weapon-readiness.test.mjs`). Repair record: `link-manifest.json`.

## Shared root cause found after #1304 / #1319
Weapon identity is resolved only from a stamp or the compendium source id (never from a name). The NPC importer stored every weapon it could not resolve as a **placeholder** Item (`flags.foundryvtt-swse.placeholder`, `unresolved` = printed name) with no source id, so Knife, Spear, Quarterstaff, Force Pike, Short/Dueling Lightsaber, Amphistaff, Vibroknucklers, Mythosaur Axe and others had no weapon facts and could never be drawn, even when the NPC's species was recorded.

## Repair (data only, existing tooling pattern; no engine or protected file changed)
`tools/npc-rebuild/link-npc-weapon-sources.mjs` links a placeholder only when its printed name (minus a trailing attack-option qualifier such as `(with Rapid Strike)` or `(*)`) is the exact name of ONE equipment-compendium weapon that has a canonical identity, or its inverted `Noun, Modifier` form ("Short Lightsaber" = "Lightsaber, Short"), or the one spelling variant "Vibro-Axe" = "Vibro-ax" (Core Rulebook weapon table and description heading "Vibro-Ax"; Galaxy at War prints "vibro-axes"). It writes `flags.core.sourceId` and a provenance note and removes the placeholder markers. Printed flat attack and damage values are untouched. No species or stat was changed or invented; nothing is defaulted.

| Pack | Records before / after | Placeholder items linked |
|---|---|---|

| heroic | 405 / 405 | 136 |
| nonheroic | 434 / 434 | 151 |
| npc | 956 / 956 | 287 |

Total linked: 574 items. Skipped (left exactly as imported): the rest, see below.

## Result (all 956 distinct published NPCs, every weapon Item)

Ready to draw and attack: **3602** weapons (was 3,192 before the link repair). Virtual unarmed strike (owner-approved virtual source, not an Item): 1252. Still blocked: 912 weapon Items on 210 NPCs, all with a recorded reason below. Blocking is deliberate fail-closed behaviour; none is defaulted.

## NPCs that cannot be sourced (species), by name

- **race token `Nonheroic`** (species-not-in-registry), 37 NPC(s): Animated Corpse, Believer Cultist, Believer Zealot, Bridge Crew, Brute, Bureaucrat, Citizen, Commando, Commando Squad Leader, Con Artist, Dark Side Adept, Detective, Diplomat, Elite Espo Trooper, Elite Warrior, Emergency Crew, Engineer, Espo Trooper, Force Parasite, Force Sage, Hired Muscle, Information Broker, Medic, Mystic, Pirate, Police Officer, Privateer, Resistance Combatant, Security Personnel, Ship Gunner, Soldier Commander, SpecForce Heavy Weapons Specialist, Starfighter Pilot, Swoop Gang Member, Technician, Trader, Veteran Politician. The printed stat block states no species (e.g. Core-era archetypes: 'Brute CL 1, Medium nonheroic 3'). Nonheroic is a class, not a species. Cannot be sourced; the GM declares a species on the sheet (system.species) and the draw then works.
- **race token `Yuuzhan`** (species-not-in-registry), 5 NPC(s): Choka Skell, Liaan Lah, Praetorite Vong Priest, Shimrra Jamaane, Supreme Overlord, Yuuzhan Vong Advance Agent. Yuuzhan Vong is a multi-publication species (SPECIES-RD-001 / RD-002); the owner deferred these. Stat blocks for Choka Skell, Liaan Lah found (Legacy Era Campaign Guide); no publication chosen.
- **race token `4th-Degree`** (species-not-in-registry), 4 NPC(s): HK-47, IG-88, PROXY, RX-7246. Droid. Published droid stat blocks give no appendage/hand data, and the record carries an explicit isDroid=false. Needs the droid refactor, not a species.
- **race token `Chiss`** (publication-selection-NO_VERSION_SELECTED), 3 NPC(s): Chiss Mercenary, Fehlaaur, Thrawn, Admiral. SPECIES-RD-001: several verified publications; the record does not name one. Choosing a publication for an NPC is an owner decision (stat-block book is not recorded on the record).
- **race token `2nd-Degree`** (species-not-in-registry), 3 NPC(s): G0-T0, R2-D2, T3-M4. Droid, as above.
- **race token `3rd-Degree`** (species-not-in-registry), 3 NPC(s): 0T-3PO, 4-LOM, Switch. Droid, as above.
- **race token `Tridactyl`** (species-not-in-registry), 3 NPC(s): Vandar Tokare, Yoda, Yoda, Grand Master. No such species record (Yoda's species is unnamed in the books); not invented.
- **race token `Ugnaught`** (species-not-in-registry), 3 NPC(s): Ugnaught Boss, Ugnaught Rigger, Ugnaught Worker. No Ugnaught species record exists in species.db; not invented.
- **race token `Bith`** (publication-selection-NO_VERSION_SELECTED), 2 NPC(s): Ananah Kragana, Bith Black Sun Vigo. SPECIES-RD-001, as above.
- **race token `Chadra-Fan`** (publication-selection-NO_VERSION_SELECTED), 2 NPC(s): Haako, Kaah Ohtok. SPECIES-RD-001, as above.
- **race token `Noble`** (species-not-in-registry), 2 NPC(s): Mandalore the Ultimate, Verinos. Class word captured; the printed block ('Medium noble 4/scoundrel 4') states no species.
- **race token ``** (actor-species-not-recorded), 1 NPC(s): Kurka. Kurka: nothing recorded; stat block not found.
- **race token `Barabel`** (publication-selection-NO_VERSION_SELECTED), 1 NPC(s): Yissk. SPECIES-RD-001 (Barabel has no verified version).
- **race token `Chagrian`** (publication-selection-NO_VERSION_SELECTED), 1 NPC(s): Darth Wyyrlok. SPECIES-RD-001, as above.
- **race token `Krevaaki`** (publication-selection-NO_VERSION_SELECTED), 1 NPC(s): Vodo-Siosk Baas. SPECIES-RD-001, as above.
- **race token `Neimoidian`** (publication-selection-NO_VERSION_SELECTED), 1 NPC(s): Dool Pundar. SPECIES-RD-001, as above.
- **race token `Raiders`** (species-not-in-registry), 1 NPC(s): Tusken Raider Scout. Stat block not found in the supplied texts.
- **race token `Replica`** (species-not-in-registry), 1 NPC(s): Guri. Guri: source header reads 'Medium Human replica droid'; Human vs Replica Droid is an identity question, not guessed.
- **race token `Sith`** (species-not-in-registry), 1 NPC(s): Karnak Tetsu. Karnak Tetsu: the record says 'Sith'; registry has only 'Sith (Pureblood)'. Not equated.
- **race token `Soldier`** (species-not-in-registry), 1 NPC(s): Darth Nihilus. Class word captured; stat block not found / no species printed.
- **race token `Soldiers`** (species-not-in-registry), 1 NPC(s): Soldier. Class word captured; no species printed.
- **race token `Sorcerer`** (species-not-in-registry), 1 NPC(s): Blackhole. Blackhole stat block not found (Unknown Regions narrative only).
- **race token `Ugor`** (species-not-in-registry), 1 NPC(s): Ugor Forager. No Ugor species record; stat block not found in the supplied texts.
- **race token `and`** (species-not-in-registry), 1 NPC(s): Gamorrean Basher. Parse fragment ('Medium Gamorrean Soldier 3' only in the record's own import header); stat block not found in the supplied texts.
- **race token `or`** (species-not-in-registry), 1 NPC(s): Infiltrator. Parse fragment; stat block not found in the supplied texts.

## NPCs with a documented weapon that stays blocked (species fine), by name

### grip:weapon-facts-missing (109 NPCs)
the weapon has no canonical weapon facts: no compendium weapon of that printed name exists, or the Item is an attack-option fragment imported as a weapon (Rapid Strike, Weapon System, Double Attack, damage fragments). Weapon-facts additions are a weapon-authority change, not an NPC data fix.

181st Imperial Pilot (Rapid Shot, Weapon System, Weapon System (with Double Attack), Weapon System (with Rapid Shot)); Ace Starfighter Pilot (Weapon System, Weapon System (with Double Attack)); Aldren Dayos (Rapid Strike); Anj Dahl (Weapon System); Army Soldier (Gun Club); Assassin (Baton); Believer Cultist Leader (Electrostaff -5 (2d8 ())); Biggs Darklighter (Weapon System); Black Sun Agent (Heavy Knife); Bo-Katan Kryze (Riot Shield, Whipcord); Bo-Katan Kryze, Liberator (Riot Shield, Whipcord); BoShek (Weapon System); Boba Fett (Whipcord (See Below)); Boba Fett, Avenger (Whipcord (See Below)); Braxus Lyn (Lightsaber -1 (2d8 ())); Captain Ness (Shrapnel Pistol); Captain Panaka (Naboo Royal Blaster, S-5 Heavy Blaster Pistol, S-5 Heavy Blaster Pistol (plus Paralytic Poison)); Count Dooku (Double Attack, Triple Attack); Cuy'val Dar Sergeant (Weapons)); Darth Bane (Lightsaber Throw); Darth Malak (Sith War Sword); Darth Vader (Rapid Strike); Death Star Trooper (Baton); Deliah Blue, Bounty Hunter (Wrist Launcher (; 1d20+5 vs Fortitude Defense ( Unconscious for 1d4+2 Rounds))); Derek "Hobbie" Klivian (Weapon System); Detention Block Guard (Baton); Dob and Del Moomo (Bellow); Drexl's Gang Member (Weapons)); Durge (Rapid Shot, Spiked Flail (* with Mighty Swing), Spiked Flail (*)); Elder Ruthic (Ceremonial Gloves, Ceremonial Staff); Elite Death Star Trooper (Baton); Elite Senate Guard (Stun Bayonet); Elite Shadow Guard (Rapid Strike, Savage Attack, and Flurry); Elite Starfighter Pilot (Weapon System); Enforcer (Gun Club); Ewok Scout (Knife -1 (1d4 ()), Small Axe, Small Axe -1 (1d6 ())); Exar Kun (Rapid Strike); Field Medic (Laser Scalpel); First Order Riot Trooper (Riot Shield, Riot Shield -4 (2d6 ()), Stun Baton -4 (2d6 ())); First-Generation Imperial Sentinel (Weapons)); Galactic Alliance Pilot (Weapon System); Galen Marek, Vader's Apprentice (Rapid Strike); Genetically Modified Felucian (Fused Blade, Fused Blade (with Mighty Swing)); Gunn Yage (Weapon System, Weapon System (with Rapid Shot)); Han Solo, Galactic Hero (Trigger Work); Han Solo, Smuggler (Weapon System, Weapon System (with Trigger Work)); Herdr'tui (Club); Human Force Adept (Quarterstaff -1 (1d6 ())); Imperial Detention Guard (Baton); Imperial Gunner (Blast Cannon); Imperial Navy Trooper (Baton); Jacen Solo (Rapid Strike); Jango Fett (Rocket Dart Launcher (with Trigger Work), Saberdart Launcher, Whipcord (See Below)); Jedi Youngling (Training Lightsaber); Jhoram Bey (Weapon System); Jodo Kast (Trigger Work); Juhani (Lightsaber Throw); Kagen Brendel (Sniper Shot); Kargrek and Hagark (Fused Blade (* with Mighty Swing), Fused Blade (*)); Kazdan Paratus (Spider Claw); Kyle Katarn (Rapid Strike); Leia Organa (Deadeye); Lucien Draay (Rapid Strike); Lumiya, Dark Lady of the Sith (Palm Blaster); Mace Windu (Rapid Strike); Mandalore the Preserver (Blaster Gauntlet, Dagger Gauntlet); Mandalorian Crusader (Burning Assault); Merumeru (Battle Staff); Mira (Wrist Launcher); Monia Gahan (Weapon System); Neo-Crusader Shock Trooper (Weapons)); Nera Dantels (Weapon System, Weapon System (with Rapid Shot)); Niffla (Blaster Pistol -2 (3d6)); Nightsister of Dathomir (Whip* ((2d4+5))); Nu Toreena (Bellow); Nyriaanan Scout (Machete); Pol Virten (Malfunctioning Double-Bladed Lightsaber); Quarren Isolationist (Trident); Rahm Kota (Rapid Strike); Rebel Honor Guard (Ceremonial Staff, Ceremonial Staff -2 (1d6 ())); Rebel Vanguard (HH-15 Projectile Launcher (4)); Republic Brigadier (Gun Club); Rodian Black Sun Vigo (Gun Club); Rogue Squadron Pilot (Weapon System, Weapon System (with Rapid Shot)); Rohlan Dyre (Burning Assault); Ronto (Weapon System); Rulf Yage (Weapon System, Weapon System (with Rapid Shot)); Samar (Rapid Strike); Seatrooper (Harpoon); Security Specialist (Riot Shield); Shadow Trooper (Stealth Blaster Carbine); Sith Apprentice (Lightsaber Throw); Sith Bladeborn (Sith Tremor Sword, Sith Tremor Sword (with Improved Rapid Strike), Sith Tremor Sword (with Rapid Strike)); Skull Squadron Pilot (Weapon System, Weapon System (with Rapid Shot)); Sorcerer of Tund (Defense); Spacetrooper (Laser Cutters, Wrist-Blades); Sugi (Rapid Shot); Tamith Kai (Whip ((2d4+7))); Tarfful (Rapid Shot); The Exile (Rapid Strike); Trandoshan Elite Mercenary Squad (Controlled Burst); Trandoshan Raider (Trigger Work); Trandoshan Sergeant (Controlled Burst); Twi'lek Poisoner (Weapons)); Tycho Celchu (Weapon System); Varan Cormin (Welding Torch); Wedge Antilles (Weapon System); Wes Janson (Weapon System); Zam Wesell (Deadly Sniper)

### grip:weapon-size-unknown (21 NPCs)
Combat Gloves carry no canonical size, so no grip can be certified.

Anjiliac Thug (Combat Gloves, Combat Gloves (with Mighty Swing)); Black Sun Agent (Combat Gloves); Bo-Katan Kryze (Combat Gloves); Bo-Katan Kryze, Liberator (Combat Gloves); Bothan Commando (Combat Gloves); Brawler (Combat Gloves, Combat Gloves (with Mighty Swing)); Consortium Defiler (Combat Gloves); Demagol (Combat Gloves); Jango Fett (Combat Gloves); Mandalorian Commando (Combat Gloves); Mandalorian Crusader (Combat Gloves); Mandalorian Scout (Combat Gloves); Mandalorian Soldier (Combat Gloves); Mandalorian Supercommando (Combat Gloves); Martial Artist (Combat Gloves); Mynock Man (Combat Gloves, Combat Gloves (with Rapid Strike)); Noghri Infiltrator (Combat Gloves, Combat Gloves (with Double Attack), Combat Gloves (with Unarmed Stun)); Rohlan Dyre (Combat Gloves); Sugi (Combat Gloves); Tyrnia Masak (Combat Gloves); Wheel Security (Combat Gloves)

### grip:worn-weapon-configuration-uncertified (4 NPCs)
worn weapons (wrist blaster, concealed dart launcher) have uncertified hand semantics; legitimate restriction preserved.

Bo-Katan Kryze (Wrist Blaster); Bo-Katan Kryze, Liberator (Wrist Blaster (with Trigger Work)); Deliah Blue (Concealed Dart Launcher); Nyna Calixte (Concealed Dart Launcher, Concealed Dart Launcher (with Rapid Shot))

### grip:physical-occupancy-indeterminate (2 NPCs)
Dug anatomy (limbs reversed in use) is not certified for hand allocation (E2B-RD-07); legitimate restriction preserved.

Andurgo (Blaster Pistol, Vibroblade); Dug Fringer (Blaster Pistol, Blaster Pistol (with Rapid Shot))

### grip:physical-occupancy-indeterminate+weapon-facts-missing (1 NPCs)
as above plus missing weapon facts.

Andurgo (Weapon System)

### grip:tripod-state-unestablished (1 NPCs)
E-Web 'Braced': whether it is on a tripod is not established; needs a declared context.

Byss Elite Stormtrooper Gunner (E-Web Repeating Blaster ( Braced ), E-Web Repeating Blaster ( Braced ) (with Burst Fire))

### grip:too-large-to-wield (1 NPCs)
Heavy Blaster Cannon is too large for the wielder size; legitimate restriction preserved.

Joker Squad Heavy Weapons Specialist (Heavy Blaster Cannon)

## Not changed (by design)
- No species or equipment record was invented or defaulted; no data outside the weapon link fields changed; EQ-1 deferred records (#1319) are untouched.
- Open owner decisions are recorded in `docs/audits/swse-rules-decisions-pending.md` (FC024-NPC-RD-001, FC024-NPC-RD-002).

