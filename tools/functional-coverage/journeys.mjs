/**
 * Player and GM journeys, and the contexts each can start from (Phase 2). Data only; audit-reports.mjs renders it.
 * A journey succeeds only when `final` is true in the game state. `cls` is the overall classification; a context has its own.
 *
 * Journey: [id, name, who, functions, entry, final, cls, stage, player experience, unverified, findings, gm step]
 */
export const CLASSES = {
  LIVE_VERIFIED_COMPLETE: 'Completed in Foundry V13. None yet.',
  INTEGRATION_VERIFIED_COMPLETE: 'Completed in the emulator, and the result checked across the systems involved.',
  BEHAVIORALLY_SUPPORTED: 'The main step ran correctly; a later step was not checked.',
  STATICALLY_TRACED: 'Read in source only.',
  PARTIALLY_COMPLETE: 'Works for some cases or people, not all.',
  BLOCKED_BY_MISSING_UI: 'No button or list leads to the next step.',
  BLOCKED_BY_MISSING_ENGINE: 'The step has no working code behind it.',
  BLOCKED_BY_PERMISSIONS: 'Foundry or the system refuses the player.',
  BLOCKED_BY_GM_HANDOFF: 'It needs the GM, but the request does not reach them.',
  BROKEN_TRANSACTION: 'Something is spent or reported without the result.',
  BROKEN_DOWNSTREAM_EFFECT: 'The step succeeds but later systems do not use it.',
  INTENTIONALLY_MANUAL: 'Resolved at the table by design.',
  UNKNOWN: 'Not enough evidence.'
};
const IV = 'INTEGRATION_VERIFIED_COMPLETE', BS = 'BEHAVIORALLY_SUPPORTED', ST = 'STATICALLY_TRACED', PC = 'PARTIALLY_COMPLETE', UI = 'BLOCKED_BY_MISSING_UI', EN = 'BLOCKED_BY_MISSING_ENGINE', PM = 'BLOCKED_BY_PERMISSIONS', GH = 'BLOCKED_BY_GM_HANDOFF', BT = 'BROKEN_TRANSACTION';

export const JOURNEYS = [
  // Character
  ['J-01', 'Create a character', 'player', ['CHR-open', 'CHR-navigate', 'CHR-species', 'CHR-attributes', 'CHR-class', 'CHR-survey', 'CHR-background', 'CHR-skills', 'CHR-languages', 'CHR-finish'], 'Home > Training', 'A level 1 actor with its choices, hit points and credits, still there after a reload', IV, '', 'Completes', 'Unspent skill training; editing after a mistake', ['FC-046'], ''],
  ['J-02', 'Stop creation and come back later', 'player', ['CHR-resume'], 'Home > Training', 'The same draft reopens at the same step', ST, '', '', 'Whole path', [], ''],
  ['J-03', 'Create a droid, Nonheroic or profile character', 'both', ['CHR-droid', 'CHR-nonheroic', 'CHR-profile'], 'Home > Training', 'A finished actor of that kind', ST, '', '', 'Whole path', ['FC-028'], ''],
  ['J-04', 'Level up', 'player', ['PRG-levelup', 'PRG-feats', 'PRG-feat-choice', 'PRG-talents', 'PRG-suggestions', 'PRG-review'], 'Sheet > Level Up', 'Level, feats, talents and hit points updated and kept', IV, '', 'Completes', 'Prestige classes, multiclass, every level', ['FC-004', 'FC-016', 'FC-047'], ''],
  ['J-05', 'Gain Force powers, techniques, secrets or maneuvers', 'player', ['PRG-force-powers', 'PRG-force-secrets', 'PRG-force-techniques', 'PRG-starship-maneuvers'], 'Level-up steps', 'The new item is owned and usable', ST, '', '', 'Whole path', ['FC-011'], ''],
  ['J-06', 'Add a feat or talent outside level-up', 'both', ['PRG-sheet-advancement', 'PRG-custom-tree'], 'Talents tab', 'Item owned and its effect counted', ST, '', '', 'Finishing the pick', [], ''],
  ['J-07', 'Earn experience', 'both', ['PRG-xp'], 'Overview tab', 'New total kept, level-up offered', IV, '', 'Completes', 'The level-up offer', [], ''],
  ['J-08', 'Track hit points and condition', 'both', ['SHT-hp', 'SHT-condition', 'SHT-derived', 'SHT-tabs'], 'Overview tab', 'Values kept, penalties applied', IV, '', 'Completes', 'Condition penalty on a roll', [], ''],
  ['J-09', 'Catch a Second Wind', 'player', ['CMB-second-wind'], 'Overview tab', 'Hit points up once, use spent', IV, '', 'Completes', '', [], ''],
  ['J-10', 'Spend and regain Force Points', 'player', ['SHT-force-points'], 'Overview tab', 'Count correct and kept', IV, '', 'Completes', '', [], ''],
  ['J-11', 'Spend a Destiny Point', 'player', ['SHT-destiny'], 'None', 'Point spent and its effect applied', UI, 'Start', 'Cannot find the action', '', ['FC-009'], ''],
  ['J-12', 'Set temporary hit points, languages or Dark Side', 'both', ['SHT-temp-hp', 'SHT-languages', 'SHT-dark-side'], 'None for the first two', 'Values kept', UI, 'Start', 'Cannot find the first two', 'Dark Side', ['FC-016'], ''],
  ['J-13', 'Change theme and settings', 'player', ['SHT-settings', 'SHT-holopad'], 'Home > Settings', 'Choice kept', PC, 'Theme picker', 'Picker does not open; presets work', 'Move and resize', ['FC-036'], ''],
  // Combat
  ['J-14', 'Shoot or strike with an owned weapon', 'player', ['EQP-draw', 'EQP-ignite', 'CMB-attack', 'CMB-roll-damage'], 'Combat or Gear tab', 'Attack rolled, target loses hit points, ammunition and action spent', PM, 'Draw', 'Cannot start: weapon not in hand', 'Ignite', ['FC-002'], 'A GM draws the weapon on the player\'s sheet'],
  ['J-15', 'Make a full attack', 'player', ['CMB-full-attack'], 'Combat tab', 'Each attack rolled at its penalty', PM, 'Draw', 'Same block', 'Whole path for the GM', ['FC-002'], ''],
  ['J-16', 'Make an unarmed attack', 'player', ['CMB-unarmed'], 'Combat tab', 'Attack, damage and hit points lost', BT, 'Apply damage', 'Damage is marked applied but was refused, and nobody can apply it again', '', ['FC-001', 'FC-003'], 'GM applies first'],
  ['J-17', 'Apply damage to a target', 'both', ['CMB-apply-damage', 'CMB-threshold'], 'Damage card', 'Target loses hit points once', PC, 'Player click', 'Works for the GM; a failed click locks the card', 'Threshold', ['FC-001', 'FC-003'], ''],
  ['J-18', 'Attack with a natural or built-in weapon', 'both', ['CMB-natural', 'DRD-integrated'], 'Combat tab', 'Attack and damage rolled', EN, 'Attack', 'Refused, or no button', '', ['FC-008', 'FC-028'], ''],
  ['J-19', 'Defend: cover, prone, fight defensively, full defense', 'player', ['CMB-stance'], 'Combat tab', 'Defenses change until the stance ends', UI, 'Fight Defensively and Full Defense', 'Cannot find the two stances; cover and prone work', 'Where the bonus is applied', ['FC-026', 'FC-034'], ''],
  ['J-20', 'Use a listed combat action', 'player', ['CMB-sheet-action', 'CMB-hud-browser', 'CMB-economy', 'CMB-reroll'], 'Combat tab', 'The named action happens and costs its action', PC, 'Execute', 'Some fail, some roll something else', 'Costs in an encounter', ['FC-005', 'FC-033'], ''],
  ['J-21', 'React to an attack', 'player', ['CMB-reactions'], 'Prompt or card', 'The reaction changes the result', ST, '', '', 'Two clients', [], ''],
  ['J-22', 'Grapple or affect another creature', 'player', ['CMB-grapple', 'CMB-target-effects'], 'Combat tab', 'Target carries the effect', PM, 'Write to target', 'Refused on a creature they do not own', 'Each effect', ['FC-003'], ''],
  ['J-23', 'Suffer poison or ongoing damage', 'both', ['CMB-recurring', 'CMB-poison'], 'Automatic, on the turn', 'Damage each turn until treated', PC, 'Force Point trigger', 'Sith poison trigger never fires', 'Turn change', ['FC-012'], ''],
  ['J-24', 'Start a fight and roll initiative', 'both', ['CMB-initiative'], 'Sheet or tracker', 'Order set in the tracker', BS, '', 'Roll works', 'Tracker order', [], ''],
  // Gear
  ['J-25', 'Wear armor and use a shield', 'player', ['EQP-wear', 'EQP-activate'], 'Gear tab', 'Defense and shield rating used when hit', BS, '', 'Armor works', 'Raising the shield; reload', [], ''],
  ['J-26', 'Reload a weapon', 'player', ['EQP-reload'], 'Combat tab', 'Ammunition full, action spent', BS, '', 'Told tracking is off', 'With tracking on', [], ''],
  ['J-27', 'Install an implant', 'player', ['EQP-implants'], 'Gear tab', 'Installed and its effect counted', ST, '', '', 'Whole path', [], ''],
  ['J-28', 'Upgrade a weapon at the Workbench', 'player', ['EQP-customize'], 'Home > Workbench', 'Paid once, kept, and used in combat', BS, '', 'Template bought and kept', 'That attacks use it; modifications by the GM', ['FC-040'], 'GM installs modifications'],
  ['J-29', 'Build and attune a lightsaber', 'player', ['EQP-lightsaber'], 'Home > Workbench', 'New lightsaber owned and usable', ST, '', '', 'Whole path', [], ''],
  ['J-30', 'Add, edit, drop or delete an item', 'both', ['EQP-items', 'WLD-drop', 'WLD-hotbar'], 'Gear tab, drag', 'Inventory matches', BS, '', 'Adding works', 'Edit, drag, delete, macro', [], ''],
  // Skills and healing
  ['J-31', 'Roll a skill or ability check', 'both', ['SKL-roll', 'SKL-browse', 'SKL-ability', 'SKL-custom', 'SHT-ability-roll'], 'Skills tab', 'Correct total in chat', BS, '', 'Works; wording is rough', 'Every modifier', ['FC-046'], ''],
  ['J-32', 'Treat another character\'s injury', 'player', ['SKL-use'], 'Skills tab', 'Patient regains hit points, supplies and time spent', PM, 'Write to patient', 'Roll opens; healing someone else\'s character is expected to be refused', 'End of the path not run', ['FC-003'], 'GM First Aid works'],
  // Force
  ['J-33', 'Use a Force power on oneself or a scene', 'player', ['FRC-use', 'FRC-maintain'], 'Force tab', 'Check rolled, power spent', IV, '', 'Completes', 'Maintain and End', [], ''],
  ['J-34', 'Use a damaging Force power on an enemy', 'player', ['FRC-use'], 'Force tab', 'Enemy hurt, power spent', BT, 'Write to target', 'Loses the power, enemy unhurt', '', ['FC-003', 'FC-029'], 'GM must apply it by hand'],
  ['J-35', 'Recover Force powers', 'player', ['FRC-recover'], 'Force tab', 'Powers ready again', PC, 'Rest', 'Force Point works; rest is refused', 'Natural 20 and Savant talents', ['FC-048'], 'GM presses Rest on the sheet; no request button'],
  ['J-36', 'Use other Force features', 'player', ['FRC-regimen', 'FRC-talents', 'FRC-form', 'FRC-alchemy', 'FRC-techniques', 'FRC-guardian', 'FRC-maneuvers'], 'Force tab', 'Effect applied and cost paid', ST, '', '', 'Whole path', ['FC-011'], ''],
  // Vehicles and droids
  ['J-37', 'Crew a ship and act from a station', 'player', ['VEH-crew', 'VEH-crew-action', 'VEH-stations'], 'Vehicle > Crew', 'Station held and its action affects the fight', BS, '', 'Assignment and roll work', 'Effect on the ship; ship weapons', ['FC-005'], ''],
  ['J-38', 'Fly a ship through a turn', 'both', ['VEH-phase', 'VEH-power', 'VEH-ordnance'], 'Vehicle > Operations', 'Phase, power, shields and orders change', PC, 'Every button', 'Buttons do nothing unless a house rule is on', 'Ordnance', ['FC-030'], ''],
  ['J-39', 'Supply and arm a ship', 'both', ['VEH-ammo', 'VEH-logistics'], 'Vehicle sheet', 'Stores updated and paid for', GH, 'Approval request', 'Expected to be refused for players', 'Whole path', ['FC-025', 'FC-042'], 'Request is not delivered'],
  ['J-40', 'Modify a starship', 'both', ['VEH-shipyard', 'SOC-asset-bay'], 'Vehicle > Shipyard', 'System installed, paid for and used', EN, 'Open', 'An internal code instead of a list', 'Asset Bay', ['FC-031', 'FC-032'], ''],
  ['J-41', 'Buy a vehicle', 'player', ['STO-buy'], 'Store > Vehicles', 'Ship owned, credits paid once', EN, 'New or Used', '"Cannot be purchased right now"', 'Cause', ['FC-041', 'FC-027'], ''],
  ['J-42', 'Import a vehicle', 'gm', ['VEH-import'], 'None', 'Actor created', UI, 'Start', 'Cannot find it', '', ['FC-018'], ''],
  ['J-43', 'Buy a droid', 'player', ['STO-buy'], 'Store > Droids', 'Droid owned, credits paid once', PM, 'Create actor', 'Refused by default', '', ['FC-027'], ''],
  ['J-44', 'Modify a droid', 'both', ['DRD-customize', 'DRD-systems'], 'Droid > Systems > Open Garage', 'System installed, paid for and usable', EN, 'Choose a system', 'Every Install button is off, no reason', '', ['FC-028', 'FC-023'], ''],
  ['J-45', 'Turn a stock droid into a playable one', 'both', ['DRD-convert'], 'None', 'Playable droid with its systems', UI, 'Start', 'Cannot find it', '', ['FC-007'], ''],
  // Commerce
  ['J-46', 'Buy equipment', 'player', ['STO-browse', 'STO-buy', 'STO-receipt'], 'Home > Store', 'Paid once, item delivered, receipt written', IV, '', 'Completes', 'Using the bought weapon (see J-14)', [], ''],
  ['J-47', 'Buy something that needs approval', 'player', ['STO-buy', 'STO-approve'], 'Store', 'GM approves, item delivered', GH, 'Send request', 'Expected to be refused by default', 'Run for sales only', ['FC-025'], 'Request is not delivered'],
  ['J-48', 'Sell equipment', 'player', ['STO-sell', 'STO-approve'], 'Store > Sell', 'Item gone, credits paid once', GH, 'Send request', 'Nothing happens, no message', '', ['FC-025', 'FC-039'], 'Works once the permission is granted'],
  ['J-49', 'Send credits to another person', 'both', ['SOC-trade', 'SHT-credits'], 'Holonet conversation', 'Both wallets right, once', PC, 'Choose recipient', 'GM to player works; player to GM cannot', 'Player to player', ['FC-044'], ''],
  ['J-50', 'Give an item or asset to another character', 'player', ['SOC-trade'], 'Holonet conversation', 'Item in one inventory only', ST, '', '', 'Whole path', ['FC-044'], ''],
  ['J-51', 'Review, reverse or repair transactions', 'gm', ['STO-dashboard', 'STO-repair'], 'Datapad > Store', 'Reversal leaves both sides right', EN, 'Open', 'Screen fails after the first sale', 'Reversal itself', ['FC-037', 'FC-038', 'FC-021'], ''],
  // Social
  ['J-52', 'Send and receive messages', 'both', ['SOC-messages', 'WLD-receipts'], 'Home > Messenger', 'Both sides see it', IV, '', 'Completes', 'Buttons in chat', [], ''],
  ['J-53', 'Send a secret note or decrypt a message', 'both', ['SOC-secret-notes', 'SOC-decrypt'], 'Messenger', 'Only the reader sees it', ST, '', '', 'Whole path', [], ''],
  ['J-54', 'Take a job and get paid', 'player', ['SOC-jobs'], 'Messenger > Jobs', 'Objectives approved, credits paid once', UI, 'Open the job', 'Told there is one job, but no card is shown', 'Final payout', ['FC-026'], 'GM approval works'],
  ['J-55', 'Gain and build a follower', 'player', ['SOC-followers', 'SOC-allies'], 'Home > Allies', 'Follower owned by the player, linked and usable', PM, 'Confirm', 'All steps done, then it fails', 'Reassign, dismiss', ['FC-027', 'FC-043'], 'GM can do it instead'],
  ['J-56', 'Talk to a mentor', 'player', ['SOC-mentor'], 'Sheet > Mentor', 'Advice shown, mentor changed', PC, 'Topics, change, survey', 'Eight buttons do nothing', '', ['FC-006'], ''],
  ['J-57', 'Explore the Atlas', 'player', ['SOC-atlas'], 'None', 'Lead recorded', UI, 'Start', 'Cannot find it', '', ['FC-010'], ''],
  ['J-58', 'Play a game', 'player', ['GAM-lobby', 'GAM-pazaak', 'GAM-sabacc', 'GAM-dejarik', 'GAM-hintaro'], 'Home > Games', 'Game played to a result, stakes settled once', UI, 'Open the table', 'Table starts, but nothing leads to it', 'Finishing any game', ['FC-026'], ''],
  // GM
  ['J-59', 'Heal, harm and rest the party', 'gm', ['GMT-healing', 'GMT-datapad'], 'Datapad > Healing', 'Right people changed', PC, 'Rest', 'Rests report 0 recovered', '', ['FC-045'], ''],
  ['J-60', 'Tell the players something', 'gm', ['GMT-bulletin'], 'Datapad > Bulletin', 'Players see it on Home', IV, '', 'Completes', '', [], ''],
  ['J-61', 'Prepare factions, intel and locations', 'gm', ['GMT-factions', 'GMT-intel', 'GMT-locations'], 'Datapad', 'Saved, and released to players', BS, '', 'Intel and locations save', 'Release; faction save', ['FC-010'], ''],
  ['J-62', 'Run an NPC in a fight', 'gm', ['GMT-npc', 'CMB-attack', 'EQP-draw'], 'NPC sheet', 'NPC attacks with its own weapon', EN, 'Draw', 'Weapon refused; only unarmed works', '', ['FC-024', 'FC-035'], ''],
  ['J-63', 'Bring in or adjust an NPC', 'gm', ['GMT-npc-import', 'GMT-npc-repair'], 'Compendium, NPC sheet', 'Correct, playable NPC', BS, '', 'Level-up and normalize work', 'Importer, revert', ['FC-024'], ''],
  ['J-64', 'Set house rules and world settings', 'gm', ['GMT-house-rules', 'GMT-world-settings'], 'Datapad > House Rules', 'Rule changes play', PC, 'Effect', 'Saved, but some rules are read by nothing', 'Each rule', ['FC-004', 'FC-013', 'FC-014', 'FC-015'], ''],
  ['J-65', 'Run a skill challenge', 'gm', ['SKL-challenge'], 'Datapad > Skill Challenges', 'Tracked to success or failure', 'UNKNOWN', 'New', 'New shows no visible change', 'Whole path', [], ''],
  ['J-66', 'Roll dice or type a command', 'both', ['WLD-dice', 'WLD-commands'], 'Canvas tool, chat', 'Result in chat', ST, '', '', 'Whole path', ['FC-017'], '']
].map(([id, name, who, functions, entry, final, cls, stage, experience, unverified, findings, gm]) => ({ id, name, who, functions, entry, final, cls, stage, experience, unverified, findings, gm }));

/**
 * One row per real way in.
 * [journey, actor type, user, application, control, opens, payer, receiver, needs, status, level, actual result, defect kind, findings]
 */
export const CONTEXTS = [
  ['J-46', 'character', 'owning player', 'Home', 'Store tile', 'Store in the sheet', 'character', 'character', 'Owner', IV, 3, 'Paid once, item delivered, receipt, kept after reload', '', []],
  ['J-46', 'follower', 'owning player', 'Home', 'Store tile', 'Store in the sheet', 'follower', 'follower', 'Owner', IV, 3, 'Follower pays from its own credits and receives the item', '', []],
  ['J-46', 'follower', 'owning player', 'Gear tab', 'Store button', 'Older separate Store window', 'follower', 'follower', 'Owner', PC, 3, 'Completes in the emulator: 1,500 paid, item delivered. Reported live: no way to check out', 'CONTEXT_UI_DIVERGENCE, CONTEXT_LEGACY_ROUTE', ['FC-042']],
  ['J-46', 'droid', 'owning player', 'Home', 'Store tile', 'Store in the sheet', 'droid', 'droid', 'Owner', IV, 3, 'Droid pays and receives', '', []],
  ['J-46', 'NPC', 'GM', 'Gear tab', 'Store button', 'Older separate Store window', 'NPC', 'NPC', 'GM', ST, 1, 'Same older window; checkout not run', 'CONTEXT_LEGACY_ROUTE', ['FC-042']],
  ['J-46', 'vehicle', 'owner or GM', 'Home', 'Store tile', 'Store in the sheet', 'none: a vehicle has no credits', 'vehicle', 'Owner', EN, 2, 'Store opens but nothing can be paid for', 'CONTEXT_PAYMENT_MISMATCH', ['FC-041']],
  ['J-39', 'vehicle', 'owner', 'Vehicle sheet', 'Ammunition shortcut', 'Older separate Store window', 'the ship\'s recorded owner', 'vehicle', 'Owner', GH, 1, 'Not run', 'CONTEXT_LEGACY_ROUTE', ['FC-025', 'FC-042']],
  ['J-46', 'character', 'owning player', 'Character creation, last step', 'Visit Store', 'Older separate Store window', 'character', 'character', 'Owner', ST, 1, 'Not run', 'CONTEXT_LEGACY_ROUTE', ['FC-042']],
  ['J-43', 'character', 'owning player', 'Store', 'Buy droid', 'Droid checkout', 'character', 'new droid', 'Create New Actors', PM, 3, 'Refused by default; completes when granted', 'CONTEXT_PERMISSION_FAILURE', ['FC-027']],
  ['J-41', 'character', 'owning player and GM', 'Store', 'New or Used', 'None', 'character', 'new vehicle', 'Create New Actors', EN, 2, 'Refused for both', 'CONTEXT_FINALIZATION_MISSING', ['FC-041']],
  ['J-48', 'character', 'owning player', 'Store', 'Sell', 'Sell request', 'buyer: the Store', 'character', 'Modify World Settings', GH, 3, 'No request stored, no message', 'CONTEXT_PERMISSION_FAILURE', ['FC-025']],
  ['J-48', 'character', 'player with the permission', 'Store', 'Sell', 'GM sale queue', 'the Store', 'character', 'Modify World Settings', IV, 3, 'GM approves or denies; receipt correct', '', ['FC-039']],
  ['J-28', 'character', 'owning player', 'Home', 'Workbench tile', 'Workbench', 'character', 'owned weapon', 'Owner', BS, 3, 'Template bought once and kept', '', ['FC-040']],
  ['J-28', 'character', 'GM', 'Home', 'Workbench tile', 'Workbench', 'character', 'owned weapon', 'GM', PC, 2, 'Template works; modification window asks for a ruling and was not finished', '', []],
  ['J-44', 'droid, NPC-owned by a player', 'owning player', 'Droid systems tab', 'Open Garage', 'Droid Garage', 'the player\'s character', 'droid', 'Asset ownership record', EN, 2, 'Blocked: the character is not a recorded owner', 'CONTEXT_PAYMENT_MISMATCH', ['FC-028']],
  ['J-44', 'droid as the player\'s character', 'owning player', 'Droid systems tab', 'Open Garage', 'Droid Garage', 'droid', 'droid', 'Owner', EN, 2, 'Ready to apply, but every system is unavailable', 'CONTEXT_FINALIZATION_MISSING', ['FC-028']],
  ['J-44', 'published droid', 'GM', 'Droid systems tab', 'Open Garage', 'Droid Garage', 'droid', 'droid', 'GM', EN, 2, 'All 108 Install buttons off, no reason', 'CONTEXT_FINALIZATION_MISSING', ['FC-028']],
  ['J-40', 'published ship', 'GM', 'Vehicle sheet', 'Shipyard', 'Starship Shipyard', 'not reached', 'ship', 'GM', EN, 2, 'Internal code, no systems', 'CONTEXT_LEGACY_ROUTE', ['FC-031']],
  ['J-49', 'character', 'GM to player', 'Messenger', 'Offer Transfer', 'Deposit card', 'GM', 'character', 'GM', IV, 3, '5,000 to 5,250, once', '', []],
  ['J-49', 'character', 'player to GM', 'Messenger', 'Send Credits', 'None', 'character', 'nobody listed', 'Owner', UI, 2, 'Empty recipient list, no message', 'CONTEXT_RECIPIENT_MISMATCH', ['FC-044']],
  ['J-14', 'character', 'owning player', 'Combat tab', 'Draw, Attack', 'None', '', 'target', 'GM client', PM, 3, 'Refused', 'CONTEXT_PERMISSION_FAILURE', ['FC-002']],
  ['J-14', 'character', 'GM', 'Combat tab', 'Draw, Attack', 'Roll dialog', '', 'target', 'GM', IV, 3, 'Draw, attack, damage, apply', '', []],
  ['J-14', 'follower', 'owning player', 'Gear and Combat tabs', 'Draw, Attack', 'None', '', 'target', 'GM client', PM, 3, 'Refused', 'CONTEXT_PERMISSION_FAILURE', ['FC-002']],
  ['J-62', 'published NPC', 'GM', 'Combat tab', 'Draw, Attack', 'None', '', 'target', 'GM', EN, 3, 'Refused: species not recorded', 'CONTEXT_ACTOR_MISMATCH', ['FC-024']],
  ['J-14', 'droid', 'player and GM', 'Combat tab', 'Draw', 'None', '', 'target', 'GM client', EN, 3, 'Refused: no appendage recorded', 'CONTEXT_ACTOR_MISMATCH', ['FC-028']],
  ['J-18', 'published droid', 'GM', 'Combat tab', 'None', 'None', '', 'target', 'GM', UI, 2, 'Stat block weapon has no button', 'CONTEXT_ENTRY_MISSING', ['FC-008', 'FC-028']],
  ['J-37', 'vehicle', 'station operator', 'Vehicle > Weapons', 'Attack', 'None', '', 'target', 'Owner', 'UNKNOWN', 1, 'The tested YT-1300 showed no weapon to roll', 'CONTEXT_ENTRY_MISSING', ['FC-005']],
  ['J-16', 'character', 'owning player', 'Combat tab', 'Roll attack', 'Roll dialog', '', 'target', 'Owner of the target', BT, 3, 'Rolled, damage refused, card locked', 'CONTEXT_PERMISSION_FAILURE', ['FC-001', 'FC-003']],
  ['J-16', 'NPC', 'GM', 'Combat tab', 'Roll attack', 'Roll dialog', '', 'target', 'GM', IV, 3, 'Rolled and applied', '', []],
  ['J-20', 'any', 'both', 'Token HUD', 'Combat actions', 'Combat Action Browser', '', '', 'Owner', EN, 1, 'Fails on every action', 'CONTEXT_LEGACY_ROUTE', ['FC-005']],
  ['J-19', 'character and droid', 'both', 'Combat tab', 'Stance buttons', 'None', '', 'self', 'Owner', UI, 3, 'Two of three stances not drawn', 'CONTEXT_ENTRY_MISSING', ['FC-026']],
  ['J-34', 'character', 'owning player', 'Force tab', 'Use Power', 'Roll dialog', 'character', 'target', 'Owner of the target', BT, 3, 'Power spent, target unhurt', 'CONTEXT_PERMISSION_FAILURE', ['FC-029']],
  ['J-35', 'character', 'owning player', 'Force tab', 'Spend Force Point', 'Pick mode', 'character', 'character', 'Owner', IV, 3, 'One point, one power', '', []],
  ['J-35', 'character', 'owning player', 'Force tab', 'Rest (1 min)', 'None', '', 'character', 'GM', GH, 2, 'Refused; no request route', 'CONTEXT_PERMISSION_FAILURE', ['FC-048']],
  ['J-35', 'character', 'GM', 'Force tab', 'Rest (1 min)', 'None', '', 'character', 'GM', IV, 3, 'All powers returned', '', []],
  ['J-32', 'character treating another', 'owning player', 'Skills tab', 'Treat Injury use', 'Roll dialog', '', 'patient', 'Owner of the patient', PM, 1, 'Roll opens; end not run', 'CONTEXT_PERMISSION_FAILURE', ['FC-003']],
  ['J-59', 'party', 'GM', 'Datapad', 'First Aid, Heal', 'None', '', 'patient', 'GM', IV, 3, 'Hit points restored', '', []],
  ['J-55', 'character', 'owning player', 'Home > Allies', 'Add Follower', 'Follower builder', '', 'new follower', 'Create New Actors', PM, 3, 'Fails at Confirm, even with the permission', 'CONTEXT_FINALIZATION_MISSING', ['FC-027']],
  ['J-55', 'character', 'GM', 'Home > Allies', 'Add Follower Slot', 'Follower builder', '', 'new follower', 'GM', IV, 3, 'Built, and owned by the player', '', []],
  ['J-04', 'character', 'owning player', 'Sheet', 'Level Up', 'Level-up steps', '', 'character', 'Owner', IV, 3, 'Level 6 kept', '', []],
  ['J-04', 'follower', 'owning player', 'Home', 'Training tile', 'Player character creation', '', 'follower', 'Owner', PC, 2, 'Wrong screen opens', 'CONTEXT_ACTOR_MISMATCH', ['FC-043']],
  ['J-04', 'NPC', 'GM', 'NPC sheet', 'Level Up', 'Level-up steps', '', 'NPC', 'GM', BS, 2, 'Opens; finish not run', '', []],
  ['J-01', 'character', 'owning player', 'Home', 'Training tile', 'Character creation', '', 'character', 'Owner', IV, 3, 'Finished and kept', '', ['FC-046']],
  ['J-03', 'droid', 'owning player', 'Home', 'Training tile', 'Droid builder', '', 'droid', 'Owner', ST, 1, 'Not run', '', ['FC-028']],
  ['J-37', 'vehicle', 'owner', 'Vehicle > Crew', 'Assign Crew', 'Picker', '', 'vehicle', 'Owner', IV, 3, 'Crew kept', '', []],
  ['J-38', 'vehicle', 'GM, default rules', 'Vehicle > Operations', 'Turn, order, power, repair', 'None', '', 'vehicle', 'GM', EN, 2, 'No change, no message', 'CONTEXT_FINALIZATION_MISSING', ['FC-030']],
  ['J-38', 'vehicle', 'GM, rules on', 'Vehicle > Operations', 'Turn, order, power', 'None', '', 'vehicle', 'GM', BS, 2, 'Works; tab jumps away', '', ['FC-030']],
  ['J-58', 'character', 'owning player', 'Home > Games', 'Sit at table', 'Table', 'stake from character', 'winner', 'Owner', UI, 3, 'Table exists, no Resume', 'CONTEXT_ENTRY_MISSING', ['FC-026']],
  ['J-54', 'character', 'player', 'Messenger > Jobs', 'Job card', 'Job detail', 'GM', 'character', 'Player', UI, 3, 'Counted but not drawn', 'CONTEXT_ENTRY_MISSING', ['FC-026']]
].map(([journeyId, actorType, actingUserRole, entryApplication, entryControl, launchedApplication, payingActor, receivingActor, requiredPermissions, completionStatus, evidenceLevel, actualFinalState, defectKinds, confirmedBlockers], i) => ({ contextId: `C-${String(i + 1).padStart(2, '0')}`, journeyId, actorType, actingUserRole, entryApplication, entryControl, launchedApplication, payingActor, receivingActor, requiredPermissions, completionStatus, evidenceLevel, actualFinalState, defectKinds, confirmedBlockers }));

/** Functions that need no button: what starts them, and what they change. */
export const PASSIVE = {
  'SHT-derived': ['Any change to the actor or its items', 'Defenses, hit points and bonuses'],
  'CMB-threshold': ['Damage above the damage threshold', 'Condition track'],
  'CMB-recurring': ['Start of the actor\'s turn in combat', 'Hit points'],
  'CMB-poison': ['Its recurrence interval; for Sith poison, spending a Force Point', 'Hit points and condition'],
  'FRC-techniques': ['Using the named Force power', 'Text only today (FC-011)'],
  'STO-receipt': ['A finished transaction', 'A chat message']
};
