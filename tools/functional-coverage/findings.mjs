/**
 * Functional coverage findings: verified defects behind the catalog's non-ready states.
 *
 *   evidence   'reproduced'  the real production module was executed offline and showed the fault
 *              'traced'      every link was read in source; not executed
 *              'suspected'   depends on Foundry behavior that offline evidence cannot settle
 *   scope      fix        engineering, intended behavior is already established
 *              owner      needs an owner decision before any code
 * Line numbers describe the audited commit (see AUDITED_COMMIT). They are evidence, not a gate: fixing a finding must never fail CI.
 */
export const AUDITED_COMMIT = '266e84f';
export const AUDITED_ON = '2026-12-23';

export const FINDINGS = [
  { id: 'FC-001', severity: 'P0', evidence: 'reproduced', scope: 'fix', title: 'A failed "Apply Damage" click locks that damage for everyone',
    detail: 'The chat handler writes the "already applied" receipt whether or not damage was applied. DamageSystem catches its own errors and returns null, and returns null when no token is selected. The next click, including the GM\'s, is refused as a duplicate. On an attack without a target, one receipt key also covers every token selected later, so a second target is refused too.',
    where: ['scripts/ui/chat/chat-interaction-bridge.js:408-415', 'scripts/combat/damage-system.js:27-34', 'scripts/combat/damage-system.js:97-106'],
    fix: 'Record the receipt only when damage was really applied, one receipt per actor. tests/phase4-damage-application-receipt.test.mjs states this intent but checks only statement order; make it run the handler.' },
  { id: 'FC-002', severity: 'P0', evidence: 'traced', scope: 'owner', title: 'Players cannot draw, stow or ready a weapon, so they cannot attack with it',
    detail: 'Every weapon posture change runs in a GM-only context and returns REJECTED_NOT_GM on a player client. The attack gate then refuses a weapon that is not in hand. A player can attack only with a weapon a GM drew for them, or unarmed. The player-to-GM route exists but is switched off until its sender check is proven live.',
    where: ['scripts/engine/inventory/InventoryEngine.js:273', 'scripts/engine/equipment/equipment-state-coordinator.js:449-451', 'scripts/engine/equipment/equipment-player-request-route.js:26', 'scripts/combat/rolls/attack-readiness-gate.js:48-53', 'tests/weapon-readiness-production-path.test.mjs:82-85'],
    known: 'docs/audits/equipment-workspace-post-redesign-review.md section 1',
    fix: 'Owner decision: run the Gate 1 identity probe and enable the route, or let an owner change posture on their own actor directly.' },
  { id: 'FC-003', severity: 'P1', evidence: 'suspected', scope: 'owner', title: 'Player actions that change someone else\'s actor have no GM relay',
    detail: 'Damage, conditions, Force effects, grapples, poison and healing talents write to the target from the acting client. Foundry normally refuses that for an actor the player does not own. Only Holonet and the minigames send requests to a GM. The GM can click Apply Damage instead, but most other effects have no such button.',
    where: ['scripts/engine/combat/canonical-special-effects.js', 'scripts/engine/combat/weapon-control-effects.js', 'scripts/engine/force/force-power-effects-engine.js', 'scripts/engine/talent/sith-talent-actions.js', 'scripts/combat/systems/grappling-system.js', 'scripts/holonet/subsystems/holonet-socket-service.js:66'],
    known: 'F-TAL-002 (docs/audits/architecture-census/phase-2-finding-register.md); relay deliberately not built in docs/audits/architectural-completion-handoff.md',
    fix: 'Confirm live with one player and one GM. Then decide: a shared GM relay, or "the GM applies it" with clear wording and a button for each effect.' },
  { id: 'FC-004', severity: 'P1', evidence: 'traced', scope: 'fix', title: 'Two choices of a visible world setting switch off character creation and level-up',
    detail: '"Rollout Mode" offers GM Opt-In and Legacy Fallback. Both make the chargen and level-up shells refuse and tell the user to use the legacy version, which no longer exists.',
    where: ['scripts/engine/progression/rollout-settings.js:32-47', 'scripts/engine/progression/rollout-settings.js:231', 'scripts/apps/progression-framework/chargen-shell.js:113-124', 'scripts/apps/progression-framework/levelup-shell.js:48-59'],
    fix: 'Remove the two dead choices, treat stored values as the default, and hide the setting.' },
  { id: 'FC-005', severity: 'P1', evidence: 'traced', scope: 'owner', title: 'The Token HUD Combat Action Browser fails on every action',
    detail: 'Clicking an action calls SWSECombat.runCombatAction, which does not exist in the running system. The only file that defines it, an Aid Another patch, is never loaded. The browser is also the only screen that lists the 30 ship combat action records.',
    where: ['scripts/apps/combat-action-browser.js:299', 'scripts/engine/combat/aid-another-action-adapter.js:266', 'scripts/infrastructure/hooks/init-hooks.js:116'],
    fix: 'Recommended: retire the HUD button and open the sheet\'s Combat tab, after checking which ship actions the vehicle sheet lacks. Otherwise route the click to the sheet\'s canonical combat action.' },
  { id: 'FC-006', severity: 'P1', evidence: 'traced', scope: 'fix', title: 'Eight buttons in the Mentor app do nothing',
    detail: 'Change mentor, open and close topics, answer a survey question and retake the survey have no listener. The view model already supports the state they need. Choosing a topic or path works, and the survey in character creation is separate and works.',
    where: ['templates/shell/partials/surface-mentor.hbs:11,64,65,156,160,166,182,190', 'scripts/ui/shell/MentorSurfaceService.js'],
    fix: 'Wire the eight controls to the existing view-model options.' },
  { id: 'FC-007', severity: 'P1', evidence: 'traced', scope: 'fix', title: 'Converting a stock droid to a playable droid has no button',
    detail: 'Inspect, convert, view original, roll back and reconcile are implemented and tested, but the card that holds their seven buttons is included only by a droid sheet tab that is no longer drawn.',
    where: ['templates/actors/droid/v2/partials/droid-build-status-card.hbs', 'scripts/sheets/v2/character-like-sheet.js:2805-2850', 'scripts/domain/droids/droid-statblock-conversion-service.js'],
    fix: 'Include the existing card in the current sheet\'s Droid Systems tab.' },
  { id: 'FC-008', severity: 'P1', evidence: 'traced', scope: 'owner', title: 'Natural weapons and integrated weapon items can never attack',
    detail: 'The readiness reader marks both as pending until their identity is certified, and the attack gate refuses pending weapons for players and GMs alike. This affects species natural weapons granted in character creation. NPC stat block attacks and droid parts use other paths.',
    where: ['scripts/engine/equipment/equipment-state-reader.js:99-105', 'scripts/combat/rolls/attack-readiness-gate.js:48-53', 'scripts/engine/progression/helpers/apply-canonical-species-to-actor.js:731'],
    known: 'Planned as WP7 in docs/audits/equipment-ecosystem-e4c1-wp5-checkpoint.md',
    fix: 'Schedule WP7. Until then, show the weapon with the reason it cannot be used.' },
  { id: 'FC-009', severity: 'P1', evidence: 'traced', scope: 'owner', title: 'Destiny Points cannot be spent for most of their effects',
    detail: 'The Destiny dialog has no launcher, and the hook its effects listen for is never emitted, so opening it would still change nothing. One reaction spends Destiny Points. The sheet shows the total but offers no way to edit it.',
    where: ['scripts/apps/destiny-spending-dialog.js', 'scripts/infrastructure/hooks/destiny-hooks.js:23-41', 'scripts/actors/base/swse-actor-base.js:390', 'scripts/engine/combat/reactions/reaction-registry.js:1100'],
    fix: 'Owner decision: automate the effects, or certify them as table-resolved. Either way the sheet needs a way to spend and set the points.' },
  { id: 'FC-010', severity: 'P1', evidence: 'traced', scope: 'owner', title: 'Players cannot open the Atlas',
    detail: 'The Atlas screen, its service and its controller are complete, and GMs create facts and leads for it. No tile, button or route opens it, so player leads never arrive.',
    where: ['scripts/ui/shell/ShellSurfaceRegistry.js:50', 'scripts/ui/shell/ShellHost.js:439', 'scripts/ui/shell/HomeSurfaceService.js'],
    fix: 'Recommended: add a Home tile. Confirm the Atlas was not hidden on purpose.' },
  { id: 'FC-011', severity: 'P2', evidence: 'traced', scope: 'owner', title: 'Most Force techniques and all Force secrets are text only',
    detail: 'The coverage matrix lists 56 of 58 techniques and all 15 secrets as registry-only: players can select them, and nothing applies them when a power is used. Table resolution is a valid outcome, but it has not been certified, and the power card does not say so.',
    where: ['data/force-v2/coverage-matrix.json', 'scripts/engine/force/force-executor.js'],
    fix: 'Certify each as manual or automate it. Show the owned technique on the power it changes.' },
  { id: 'FC-012', severity: 'P2', evidence: 'traced', scope: 'fix', title: 'Sith Poison never recurs when a Force Point is spent',
    detail: 'The poison waits for the hook swse.forcePointSpent. No code emits it.',
    where: ['scripts/engine/poison/poison-engine.js:30', 'scripts/engine/poison/poison-definitions.js:55', 'scripts/governance/actor-engine/actor-engine.js:1088'],
    fix: 'Emit the hook once from ActorEngine.spendForcePoints after a committed spend.' },
  { id: 'FC-013', severity: 'P2', evidence: 'traced', scope: 'fix', title: 'The "Feint Skill" house rule has no effect',
    detail: 'The rule is applied only through the hook swse.preSkillRoll. No code emits it.',
    where: ['scripts/houserules/houserule-mechanics.js:268', 'scripts/engine/skills/SkillRules.js:71'],
    fix: 'Read SkillRules.getFeintSkill() where the feint check chooses its skill.' },
  { id: 'FC-014', severity: 'P2', evidence: 'traced', scope: 'owner', title: 'Other house rules that nothing reads',
    detail: 'allowAbilityReroll, allowDroidDestiny and weaponsOperatorsRollInit can be switched on in the GM Datapad without any effect. republicCloneAbilityAllocation, initiativeRolePriority, houserulePreset and characterCreation are stored but unused. revivifyWindow and limitMoveObjectDamage declare themselves partial.',
    where: ['scripts/houserules/houserules-manifest.js', 'scripts/ui/shell/gm/GMHouseRulesSurfaceService.js:76'],
    fix: 'Label each as not active, then implement or remove it one by one.' },
  { id: 'FC-015', severity: 'P2', evidence: 'traced', scope: 'owner', title: 'Visible settings with no effect',
    detail: 'autoDamageThreshold, safeMode, enableCinematicShields and enableRawCustomizationWorkbench are shown to users and read by nothing. Eleven progression feature switches are read only by a controller nothing uses.',
    where: ['scripts/core/settings.js', 'scripts/engine/progression/rollout-settings.js:196-225'],
    fix: 'Hide them. Removing them needs approval.' },
  { id: 'FC-016', severity: 'P2', evidence: 'traced', scope: 'fix', title: 'Character sheet controls lost in the redesign',
    detail: 'Adding and removing languages, reopening a feat\'s unmade choice, entering temporary hit points and entering Destiny Points still have code behind them, but their controls exist only in old panels that are never drawn. Changing a finished character\'s background works only by dropping an item on the sheet.',
    where: ['templates/actors/character/v2/partials/languages-panel.hbs', 'templates/actors/character/v2/partials/feats-panel.hbs', 'templates/actors/character/v2-concept/partials/panels/hp-condition-panel.hbs', 'scripts/sheets/v2/character-like-sheet.js:5177'],
    fix: 'Add these controls to the current tabs. The handlers exist.' },
  { id: 'FC-017', severity: 'P2', evidence: 'traced', scope: 'fix', title: 'Most chat commands are announced but unavailable',
    detail: '135 of 150 commands say they are unavailable. They are honest about it, and most have a working sheet or GM Datapad equivalent. 110 wait only for a handler.',
    where: ['scripts/commands/command-definitions.js', 'docs/audits/command-system-architecture.md'],
    fix: 'Low urgency. Add handlers by domain, or hide the unavailable ones from help.' },
  { id: 'FC-018', severity: 'P2', evidence: 'traced', scope: 'owner', title: 'The vehicle importer has no launcher',
    detail: 'The import wizard is complete but nothing opens it. The vehicle sheet button is deliberately disabled and says so.',
    where: ['scripts/apps/vehicle-import-wizard.js', 'scripts/engine/import/vehicle-import-engine.js'],
    fix: 'Decide whether vehicle import is supported. If so, launch the wizard beside Import NPC.' },
  { id: 'FC-019', severity: 'P3', evidence: 'traced', scope: 'owner', title: 'Older apps with no launcher',
    detail: 'DamageApp, HouseRulesApp, HouserulesConfig and its menus, ModifierInspectorApp, SWSEXPCalculator, WelcomeDialog, HardeningStatusPanel, GMSuggestionPanel, RebuildOrchestratorModal, SlotResolutionModal, MentorReflectiveDialog, two MentorSuggestionDialogs, the repair panel and the custom item dialog. Most have a current replacement. This is a review queue, not a deletion list.',
    where: ['docs/audits/h1-module-disposition-review.md'],
    fix: 'Check each for value to recover, then settle it through the H1 disposition review.' },
  { id: 'FC-020', severity: 'P3', evidence: 'traced', scope: 'fix', title: 'Credit grants post no chat receipt',
    detail: 'The receipt listens for swseCreditGrantComplete, which is never emitted. Transfers and adjustments do post receipts.',
    where: ['scripts/chat/store-receipt-chat.js:414', 'scripts/engine/store/credit-grant-settlement.js'],
    fix: 'Emit the event when a grant settles.' },
  { id: 'FC-021', severity: 'P3', evidence: 'traced', scope: 'fix', title: 'Store Dashboard filters and column sorting do nothing',
    detail: 'The actor, time and buy or sell filters and the sortable headers have no listener.',
    where: ['templates/apps/gm-store-dashboard.hbs:24-53', 'scripts/apps/gm-store-dashboard.js'],
    fix: 'Wire them or remove them.' },
  { id: 'FC-022', severity: 'P3', evidence: 'traced', scope: 'owner', title: 'Mentor and combat advice wait for events that never come',
    detail: 'MentorSystem listens for four progression events nobody emits, and the combat suggestion hooks are never registered. Players see less advice, but nothing breaks.',
    where: ['scripts/engine/suggestion/MentorSystem.js:131-151', 'scripts/engine/suggestion/equipment/combat-hooks.js'],
    fix: 'Decide with the suggestion work already awaiting an owner ruling (shakedown backlog 4e).' }
];

/** Causes behind more than one finding. */
export const ROOT_CAUSES = [
  { id: 'RC-1', title: 'Player clients have no route for changes that need a GM', findings: ['FC-002', 'FC-003'] },
  { id: 'RC-2', title: 'The sheet redesign moved panels but left their controls behind', findings: ['FC-007', 'FC-009', 'FC-016'] },
  { id: 'RC-3', title: 'Code listens for events nobody sends', findings: ['FC-009', 'FC-012', 'FC-013', 'FC-020', 'FC-022'] },
  { id: 'RC-4', title: 'Finished screens were never given a way in', findings: ['FC-006', 'FC-010', 'FC-018', 'FC-019', 'FC-021'] },
  { id: 'RC-5', title: 'Settings outlived the feature they controlled', findings: ['FC-004', 'FC-014', 'FC-015'] },
  { id: 'RC-6', title: 'Tests read the source text instead of running it', findings: ['FC-001', 'FC-006', 'FC-021'] }
];

/** Lifecycles followed link by link. Everything else was traced only from its control to its handler and authority. */
export const LIFECYCLES = {
  'CMB-attack': { needs: 'An owned weapon, verified in hand', steps: ['attack button', 'readiness gate', 'roll dialog', 'action and ammunition spent', 'roll', 'chat card'], changes: 'Actor action economy; weapon ammunition', refuse: 'Not in hand: refused before anything is spent', cancel: 'Dialog cancel spends nothing', broken: 'Readiness gate for players (FC-002)' },
  'CMB-apply-damage': { needs: 'A damage card, and permission on the target', steps: ['Apply button', 'duplicate check', 'damage packet', 'ActorEngine.applyDamage', 'receipt on the message'], changes: 'Target hit points, temporary hit points, condition track', refuse: 'Superseded or stale card: refused with a reason', cancel: 'Not applicable', broken: 'Receipt is written after a failure (FC-001)' },
  'EQP-draw': { needs: 'GM client, known species anatomy, a free hand', steps: ['Draw button', 'plan', 'hand choice', 'action spent', 'coordinator writes posture'], changes: 'Weapon posture and hands; action economy', refuse: 'Player client: REJECTED_NOT_GM, nothing written', cancel: 'Hand choice cancel writes nothing', broken: 'Always refused for players (FC-002)' },
  'EQP-reload': { needs: 'A weapon with ammunition', steps: ['Reload button', 'sheet reload workflow', 'fire state store'], changes: 'Weapon ammunition; action economy', refuse: 'Workflow returns skipped', cancel: 'Nothing written', broken: null },
  'CMB-sheet-action': { needs: 'A combat action on the actor', steps: ['Use button', 'CombatWorkflowRegistry', 'pre-roll', 'action spent', 'roll', 'chat card'], changes: 'Action economy; whatever the action owns', refuse: 'Not enough actions', cancel: 'Pre-roll cancel happens before the action is spent', broken: null },
  'CMB-hud-browser': { needs: 'A selected token', steps: ['HUD button', 'browser', 'action click', 'runCombatAction'], changes: 'None', refuse: 'None', cancel: 'Close the window', broken: 'The last step does not exist (FC-005)' },
  'CHR-open': { needs: 'An actor', steps: ['Chargen button', 'rollout mode check', 'shell opens'], changes: 'None until finalize; choices stay in the session', refuse: 'Blocked by two setting values', cancel: 'Draft can be resumed', broken: 'FC-004 when that setting was changed' },
  'PRG-levelup': { needs: 'Enough experience for the next level', steps: ['Level Up', 'rollout mode check', 'steps', 'finalizer'], changes: 'Actor levels, items and derived values, through ActorEngine', refuse: 'Not eligible: refused with a reason', cancel: 'Draft kept', broken: 'FC-004 when that setting was changed' },
  'SOC-mentor': { needs: 'A mentor', steps: ['Mentor button', 'surface', 'topic or path'], changes: 'None', refuse: 'None', cancel: 'Close the drawer', broken: 'Eight controls have no listener (FC-006)' },
  'SOC-atlas': { needs: 'Published locations', steps: ['(no way in)', 'surface', 'attempt a fact', 'lead sent to GM'], changes: 'Atlas state on the actor', refuse: 'Not reached', cancel: 'Not reached', broken: 'First step is missing (FC-010)' },
  'SHT-destiny': { needs: 'Destiny Points', steps: ['(no way in)', 'dialog', 'point spent', 'effect hook'], changes: 'Destiny Points', refuse: 'No points or no Destiny', cancel: 'Dialog cancel', broken: 'First and last steps are missing (FC-009)' },
  'DRD-convert': { needs: 'An imported stock droid', steps: ['(no way in)', 'inspect', 'convert', 'reconcile', 'roll back'], changes: 'Droid mode, systems and snapshot', refuse: 'Unsupported actor', cancel: 'Inspection changes nothing', broken: 'First step is missing (FC-007)' },
  'CMB-poison': { needs: 'A poisoned actor', steps: ['trigger', 'recurrence attack', 'damage and condition'], changes: 'Hit points, condition track, poison state', refuse: 'Neutralized or treated', cancel: 'Not applicable', broken: 'Force Point trigger never fires (FC-012)' }
};
