/**
 * Phase 3 findings. Same schema as findings.mjs, plus the diagnostic fields:
 *   kind      failure category
 *   boundary  the last step that worked, and the first one that did not
 *   who       actor type, user and way in
 *   cause     CONFIRMED ROOT CAUSE | PROBABLE ROOT CAUSE | HYPOTHESIS | UNKNOWN, with the reason
 *   left      what is still to be examined
 * `fix` is an optional short note. This phase does not plan repairs.
 */
const NOTE = 'No repair proposed: this phase only records facts.';
const F = (id, severity, evidence, title, o) => ({ id, severity, evidence, scope: 'fix', label: evidence === 'reproduced' ? 'CONFIRMED' : evidence === 'traced' ? 'HIGH-CONFIDENCE STATIC FINDING' : 'LIVE-TEST REQUIRED', title, fix: NOTE, ...o });
const MSG = 'scripts/holonet/subsystems/holonet-messenger-service.js';

export const PHASE3_FINDINGS = [
  F('FC-049', 'P3', 'suspected', 'The sidebar Store with no actor always says a purchase is in progress', {
    kind: 'VALIDATION', detail: 'Opened without an actor, the older Store window refuses checkout with "A purchase is already in progress." and never names the missing actor.',
    who: 'GM or player, sidebar Store, no character selected', boundary: 'The window opens and fills a cart. Checkout is the first step that fails.', cause: 'PROBABLE ROOT CAUSE: the missing actor is reported with the busy message.',
    where: ['scripts/apps/store/store-main.js', 'scripts/infrastructure/hooks/actor-sidebar-controls.js:400'], repro: 'Open the Store without an actor, add an item, check out: the busy message, every time.', left: 'Whether the live sidebar button can open it without an actor.' }),
  F('FC-050', 'P2', 'traced', 'The actor directory never gets its NPC creation buttons', {
    kind: 'ENTRY', detail: 'registerDirectoryHooks is exported but nothing calls it, so its Heroic NPC, Nonheroic NPC and related buttons are never drawn.',
    who: 'GM, actor directory', boundary: 'The directory opens. The buttons are never added.', cause: 'CONFIRMED ROOT CAUSE: no caller.', where: ['scripts/infrastructure/hooks/directory-hooks.js:102'], repro: 'Search for callers of registerDirectoryHooks: only its definition.', left: 'Live look at the directory.' }),
  F('FC-051', 'P1', 'reproduced', 'Droid character creation stops at Droid Systems', {
    kind: 'VALIDATION', detail: 'The droid path cannot satisfy the Droid Systems step, so the droid is never finished.', who: 'Player or GM, droid, Home > Training', boundary: 'Steps up to Droid Systems work. Next stays blocked there.',
    cause: 'UNKNOWN: the missing size data of FC-028 is a candidate, not shown.', where: ['scripts/apps/progression-framework/steps/droid-builder-step.js'], repro: 'Create a droid and walk to Droid Systems: the step never completes.', left: 'Which requirement stays unmet.' }),
  F('FC-052', 'P2', 'reproduced', 'The NPC character creation tile runs the whole heroic creation and then cannot finish', {
    kind: 'TRANSACTION FINALIZATION', detail: 'The tile leads an NPC through every step. The last one is refused, and the choices are lost.', who: 'GM, NPC, Home > character creation tile', boundary: 'Every selection step works. Finish fails.', cause: 'UNKNOWN',
    where: ['scripts/ui/shell/HomeSurfaceService.js', 'scripts/apps/progression-framework/chargen-shell.js'], repro: 'Open the tile on an NPC and complete the steps: Finish does not produce a character.', left: 'Which check refuses it, and whether an NPC should have this tile.' }),
  F('FC-053', 'P3', 'reproduced', 'Roll cards show "DC null", "DC ?" and raw markup', {
    kind: 'MISLEADING FEEDBACK', detail: 'Cards print missing difficulty values as words, and "&nbsp;" and "<br/>" as text.', who: 'Everyone, chat', boundary: 'The roll is right. Its text is not.', cause: 'PROBABLE ROOT CAUSE: missing values and markup are put into the card as they are.',
    where: ['scripts/ui/chat/chat-interaction-bridge.js'], repro: 'Roll a skill: "DC null". Roll a full attack: "&nbsp;" is visible.', left: 'Which card builders do this.' }),
  F('FC-054', 'P2', 'reproduced', 'A player cannot recover starship maneuvers by resting', {
    kind: 'PERMISSION', detail: 'Same refusal as Force powers (FC-048): rest needs the GM and offers no request.', who: 'Owning player, character, maneuvers', boundary: 'Using a maneuver works. Rest is refused.', cause: 'CONFIRMED ROOT CAUSE: the recovery service is GM-only.',
    where: ['scripts/engine/force/suite-instance-recovery.js:68'], repro: 'Player spends a maneuver and presses Rest: refused.', left: 'GM route live.' }),
  F('FC-055', 'P2', 'reproduced', 'The maneuver picker accepts more maneuvers than allowed', {
    kind: 'VALIDATION', detail: 'Nine maneuvers could be chosen where the limit was four, and the suite list stays empty after the choice.', who: 'Owning player, level-up and maneuver suite', boundary: 'The picker opens and counts. It does not stop at the limit.', cause: 'UNKNOWN',
    where: ['scripts/apps/progression-framework/steps/starship-maneuver-step.js'], repro: 'Choose nine of four allowed: all are accepted.', left: 'Whether finishing the level removes the extra ones.' }),
  F('FC-056', 'P2', 'reproduced', 'Sabacc locks up after a player stands or passes', {
    kind: 'CONTROL WIRING', detail: 'After Stand or Pass the engine can give that seat another turn, but the screen shows no buttons for a seat that has called. The table waits forever.', who: 'Player, Sabacc table', boundary: 'Bet, draw and stand work. The next turn has no controls.',
    cause: 'CONFIRMED ROOT CAUSE: the screen requires `!called`; the engine does not skip a called seat.', where: ['scripts/games/games/sabacc/sabacc-view-model.js:178', 'scripts/games/games/sabacc/sabacc-engine.js:422-497'], repro: 'Seen in 3 of 4 games, with FC-026 relaxed so the table could open.', left: 'What happens to a stake left in a locked game.' }),
  F('FC-057', 'P2', 'reproduced', 'Several windows open empty', {
    kind: 'UI VISIBILITY', detail: 'These windows name a template in a form Foundry v13 ignores, so only an empty frame opens: MentorChatDialog, the Combat Action Browser, AdoptOrAddDialog, ClassTreeAccessForm, GMGrantDialog, RecoverySessionDialog, MentorNotesApp, MentorReflectiveDialog. HouserulesConfig and its eight sub-menus match the pattern but nothing opens them.',
    who: 'GM and player, wherever the window is opened', boundary: 'The window opens. Its content is never drawn.', cause: 'CONFIRMED ROOT CAUSE: DEFAULT_OPTIONS.template without PARTS.', where: ['scripts/apps/combat-action-browser.js', 'scripts/settings/house-rules.js:78'],
    repro: 'Open each window: an empty body.', left: 'GMGrantDialog appears only in strict mode; not triggered.' }),
  F('FC-058', 'P1', 'reproduced', 'A player cannot read a secret note', {
    kind: 'UI VISIBILITY', detail: 'The GM\'s secret note reaches the player as a plain divider line with no Reveal or Decrypt button.', who: 'GM to player, Messenger', boundary: 'The note is created and delivered. The reader gets no control.',
    cause: 'CONFIRMED ROOT CAUSE: the note is sent as the system, and system messages are drawn as dividers.', where: [`${MSG}:1932`, 'templates/shell/partials/surface-messenger.hbs:880'], repro: 'GM sends a secret note. The player sees one line and nothing to press.', left: 'Notes sent by a player.' }),
  F('FC-059', 'P2', 'reproduced', 'Force alchemy is refused, and no screen can approve it', {
    kind: 'PERMISSION', scope: 'owner', detail: 'The Force Point service refuses spending whose rule is not certified. That lock is a deliberate owner ruling. It asks for a GM decision, but no screen lets the GM give one. Other uncertified spending meets the same lock.', who: 'Player and GM, Force alchemy', boundary: 'The workbench opens and a project is chosen. Spending the Force Point is refused.',
    cause: 'CONFIRMED ROOT CAUSE: no caller supplies the GM adjudication.', where: ['scripts/engine/force/force-points-service.js:320-352'], repro: 'Start an alchemy project: refused, nothing spent.', left: 'List every uncertified spender.' }),
  F('FC-060', 'P1', 'reproduced', 'Paid weapon templates change nothing in play', {
    kind: 'DOWNSTREAM INTEGRATION', detail: 'The Workbench charges for the template and keeps it on the weapon, but the attack bonus, damage and draw cost stay the same. The two fields written for Quick Draw and Eriadun Coating are read nowhere, and no combat code reads the list of applied templates.',
    who: 'Owner or GM, any weapon or armor template', boundary: 'Payment and saving work. No later system uses the result.', cause: 'CONFIRMED ROOT CAUSE: values written with no reader. A comment calls them a placeholder.', where: ['scripts/engine/customization/effect-resolver.js:475', 'scripts/engine/customization/effect-resolver.js:481'],
    repro: 'Pistol before: attack 15, damage 3d6+2. Buy Quick Draw for 50 credits. After: the same, and drawing costs the same.', left: 'Templates other than Quick Draw were read, not bought. Modifications are different: they say openly that their effects are not automated.' }),
  F('FC-061', 'P1', 'reproduced', 'Import NPC always fails with an error', {
    kind: 'ENGINE EXECUTION', detail: 'The template importer is a Foundry dialog built with no buttons, which Foundry refuses to create. The import customization wizard is built the same way.', who: 'GM, actor sidebar > Import NPC', boundary: 'The button is pressed. The window cannot be created.',
    cause: 'CONFIRMED ROOT CAUSE: DialogV2 needs at least one button.', where: ['scripts/infrastructure/hooks/actor-sidebar-controls.js:125', 'scripts/apps/npc-import-customization-wizard.js:11'], repro: 'Create the importer: "You must define at least one entry in options.buttons".', left: 'The sidebar button itself, live.' }),
  F('FC-062', 'P1', 'reproduced', 'Closing a job tied to a faction fails half way', {
    kind: 'STATE MUTATION', detail: 'When a contract changes a faction\'s standing, the service calls a function that does not exist. The objective and the first faction change are saved; the remaining changes and later steps never run.', who: 'GM, Datapad > Job Board, contracts with a client or rival faction', boundary: 'The objective is approved and the first standing changes. The next line throws.',
    cause: 'CONFIRMED ROOT CAUSE: `_emitJobFactionSync` is defined nowhere.', where: [`${MSG}:4995`, `${MSG}:5071`], repro: 'Approve an objective on a contract with a client faction: "is not a function". Contracts without factions work.', left: 'Whether pressing again applies the first change twice.' }),
  F('FC-063', 'P0', 'reproduced', 'Every click on a job payout pays the full amount again', {
    kind: 'TRANSACTION FINALIZATION', detail: 'The payout service has a guard against paying twice, but it works only when the caller sends an occurrence ID. No screen sends one. Credits, experience and the older direct payment all repeat. The contract also stays payable until someone sets its status to Paid.', who: 'GM, Datapad > Job Board > Payout Queue',
    boundary: 'The first payment is right. The job is not marked paid, so the next click pays again.', cause: 'CONFIRMED ROOT CAUSE: without an ID the guard returns "not settled"; only this service and its test mention the ID. The test passes because it supplies one.', where: [`${MSG}:5084-5092`, `${MSG}:5208`, `${MSG}:3320`, 'tests/holonet-job-payout-occurrence.test.mjs'],
    repro: 'Distribute 2,500 twice: 5,000, 7,500, 10,000. Legacy Direct Pay: 12,500. Award 500 experience twice: 1,000.', left: 'Item and asset awards were not repeated.' }),
  F('FC-064', 'P2', 'reproduced', 'GM Store category and rarity switches do not save', {
    kind: 'CONTROL WIRING', detail: 'The switch looks changed, but a call to a missing function stops the handler before it saves.', who: 'GM, Datapad > Store', boundary: 'The box changes. The setting is not written.', cause: 'CONFIRMED ROOT CAUSE: `_syncCategoryCardState` is defined nowhere.',
    where: ['scripts/ui/shell/gm/controllers/GMStoreControlSurfaceController.js:135', 'scripts/ui/shell/gm/controllers/GMStoreControlSurfaceController.js:151'], repro: 'Turn a category off: the visible types setting is unchanged.', left: '' }),
  F('FC-065', 'P2', 'reproduced', 'Intel is reported as released to players who cannot see it', {
    kind: 'MISLEADING FEEDBACK', detail: 'Intel whose visibility is still GM only is announced as released to the player Intel Locker, and the locker stays empty.', who: 'GM, Datapad > Intel', boundary: 'Release is recorded and announced. No player receives it.', cause: 'PROBABLE ROOT CAUSE: release does not check visibility.',
    where: ['scripts/ui/shell/gm/controllers/GMIntelSurfaceController.js'], repro: 'Release a GM-only draft: success message, locker 0. With a player selected it arrives.', left: 'Which visibility the creation form uses by default.' }),
  F('FC-066', 'P1', 'reproduced', 'The full codebreaker and the Asset Bay are dead when opened on a sheet', {
    kind: 'CONTROL WIRING', detail: 'The sheet replaces the shared function that connects screen buttons and leaves out some screens. The codebreaker and the Asset Bay (also behind the Home tiles Shipyard and Garage) draw, but their buttons do nothing. By reading, the Atlas, the Holonet alerts drawer and the overlay controls are left out too.', who: 'Every sheet, player and GM',
    boundary: 'The screen opens and draws. No button is connected.', cause: 'CONFIRMED ROOT CAUSE: actor-sheet-base._wireShellEvents hides ShellHost._wireShellEvents.', where: ['scripts/sheets/v2/actor-sheet-base.js:427', 'scripts/ui/shell/ShellHost.js:363', 'scripts/ui/shell/ShellHost.js:445-473'],
    repro: 'Allies > Open Full Codebreaker, press any button: nothing. Give a character a ship and a droid, press the Asset Bay, Shipyard or Garage tile, then Open Sheet or Modify: nothing, as player and as GM.', left: 'The Atlas, drawer and overlay were read, not run. Home shows the tiles from links on the character, while the Asset Bay checks the owner recorded on the asset; whether every purchase and grant writes both was not checked.' }),
  F('FC-067', 'P2', 'traced', 'Seven canvas tools only write a debug line', {
    kind: 'ENGINE EXECUTION', detail: 'Force Push, Force Move, Force Sense, Slice Terminal, Deploy Gadget, Aim and Full Attack are offered as canvas tools. Their code calls them placeholders, and each one only logs.', who: 'Everyone, scene controls', boundary: 'The tool is offered. Pressing it has no result and no message.', cause: 'CONFIRMED ROOT CAUSE: placeholder handlers.',
    where: ['scripts/scene-controls/init.js:31-108'], repro: 'Each onClick is a single debug log.', left: 'What the live toolbar shows.' }),
  F('FC-068', 'P2', 'traced', 'Twelve typed commands were never switched on', {
    kind: 'ENTRY', detail: '/damage, /heal, /sethp, /temphp, /force, /xp, /levelup, /condition, /recalc, /rollswse, /rest and /stamina are written, but nothing registers them. /temphp would be the only way to set temporary hit points.', who: 'Everyone, chat box', boundary: 'The text is typed. No handler exists.', cause: 'CONFIRMED ROOT CAUSE: registerChatCommands has no caller.',
    where: ['scripts/chat/chat-commands.js:7'], repro: 'Search for callers: only the definition.', left: 'Whether they are meant to stay. Some write fields directly and /rollswse is a stub.' }),
  F('FC-069', 'P3', 'reproduced', 'Firing a torpedo at a character shows only an internal code', {
    kind: 'MISLEADING FEEDBACK', detail: 'The attack is refused, and nothing is spent, but the message is "STOCK_AREA_CHARACTER_SCALE_AREA_NOT_IMPLEMENTED". The refusal itself is a deliberate limit.', who: 'Owner and GM, ship with a configured launcher', boundary: 'The launcher is set up and loaded. Fire is refused with a code instead of a sentence.', cause: 'CONFIRMED ROOT CAUSE: the reason code is shown as it is.',
    where: ['scripts/sheets/v2/vehicle-actor-sheet.js'], repro: 'X-wing, GM configures the launcher, target a character, press Fire Weapon.', left: 'A torpedo fired at another ship.' })
];

export const PHASE3_CAUSES = [
  { id: 'RC-12', title: 'Code calls a function that does not exist', findings: ['FC-005', 'FC-034', 'FC-062', 'FC-064'] },
  { id: 'RC-13', title: 'A value is written and paid for, but nothing reads it', findings: ['FC-012', 'FC-014', 'FC-015', 'FC-060'] },
  { id: 'RC-14', title: 'Finished code that nothing switches on or connects', findings: ['FC-050', 'FC-066', 'FC-067', 'FC-068'] },
  { id: 'RC-15', title: 'Success is reported without checking the result', findings: ['FC-001', 'FC-040', 'FC-063', 'FC-065'] }
];
