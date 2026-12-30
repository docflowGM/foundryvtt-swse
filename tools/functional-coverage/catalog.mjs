/**
 * Functional coverage catalog: what SWSE lets a person do, and which code is responsible.
 *
 * Reviewed by hand; everything measurable (sites, handlers, tests) is computed by build.mjs, not typed here.
 * fn(id, name, role, authority, entry, options)
 *   role       player | gm | both
 *   authority  the module(s) that own the outcome, relative to scripts/
 *   entry      controls the function owns. 'x' means data-action="x"; 'a=b' means data-a="b"; '*' is a wildcard;
 *              '@file#text' is an entry point that is not a named control (a hook, drag-drop, menu) and must exist in live code.
 *   options    kind 'passive' (no input of its own); state + findings when a verified defect applies; note
 * Every rendered control must belong to exactly one function: a new control needs a line here.
 */
export const DOMAINS = [];
const domain = (key, title, prefix, functions) => DOMAINS.push({ key, title, functions: functions.map((f) => ({ ...f, id: `${prefix}-${f.id}` })) });
const fn = (id, name, role, authority, entry, options = {}) => ({ id, name, role, authority: [authority].flat().map((a) => `scripts/${a}`), entry: [entry].flat(), kind: 'action', ...options });
const PF = 'apps/progression-framework';

domain('chargen', 'Character creation', 'CHR', [
  fn('open', 'Start character creation', 'both', `${PF}/chargen-shell.js`, ['cmd-chargen', 'continue', 'skip-intro', '@scripts/infrastructure/hooks/actor-sidebar-controls.js#Chargen'], { findings: ['FC-004'] }),
  fn('resume', 'Resume or restart an unfinished draft', 'player', `${PF}/shell/chargen-persistence.js`, ['resume', 'start-fresh', 'start-over']),
  fn('navigate', 'Move between steps and steer the browser panels', 'player', `${PF}/shell/progression-shell.js`, ['next-step', 'previous-step', 'jump-step', 'card-action=true', 'commit-item', 'focus-item', 'toggle-progress-rail', 'toggle-summary-panel', 'toggle-utility-bar', 'reset-utility-filters', 'toggle-mentor', 'ask-mentor', 'close-dialog']),
  fn('species', 'Choose species, variant and Near-Human traits', 'player', `${PF}/steps/species-step.js`, ['cmd-select-species', 'enter-near-human', 'confirm-near-human', 'back-to-species', 'select-species-*', 'reset-species-browser', 'toggle-species-*']),
  fn('attributes', 'Set ability scores', 'player', `${PF}/steps/attribute-step.js`, ['attribute-auto-assign', 'attribute-lock', 'roll-attributes']),
  fn('class', 'Choose a class', 'both', `${PF}/steps/class-step.js`, ['cmd-select-class']),
  fn('survey', 'Answer the mentor survey', 'player', `${PF}/steps/mentor-survey-step.js`, 'msurvey-*'),
  fn('background', 'Choose background, homeworld or profession', 'player', `${PF}/steps/background-step.js`, ['reset-background-browser', 'select-background-category', 'toggle-background-*', 'confirm-choice', 'cancel-choice', 'submit-dialog', 'cancel-dialog', 'toggle-custom-language']),
  fn('skills', 'Train skills', 'player', `${PF}/steps/skills-step.js`, ['skill-train', 'skill-untrain', 'skill-reset']),
  fn('languages', 'Choose languages', 'player', `${PF}/steps/language-step.js`, ['select-language', 'remove-bonus-language', 'add-custom-language', 'close', 'confirm']),
  fn('droid', 'Build a droid character', 'player', `${PF}/steps/droid-builder-step.js`, ['install-system', 'remove-system', 'filter-systems', 'select-component', 'set-degree', 'set-size', 'confirm-droid-build']),
  fn('nonheroic', 'Pick Nonheroic starting feats', 'both', `${PF}/steps/nonheroic-starting-feats-step.js`, 'remove-feat'),
  fn('profile', 'Start from a Galactic Profile', 'player', `${PF}/steps/galactic-profile-step.js`, ['galactic-profile', 'profile-*']),
  fn('finish', 'Name, portrait, credits, hit points and finalize', 'player', `${PF}/shell/progression-finalizer.js`, ['generate-name', 'generate-droid-name', 'summary-*', 'enter-store', 'roll-credits', 'use-max-credits', 'roll-hp', 'use-max-hp'])
]);

domain('progression', 'Progression', 'PRG', [
  fn('levelup', 'Level up', 'both', [`${PF}/levelup-shell.js`, `${PF}/shell/progression-finalizer.js`], 'cmd-levelup', { findings: ['FC-004'] }),
  fn('feats', 'Browse and select feats', 'player', `${PF}/steps/feat-step.js`, ['jump-feat-prerequisite', 'reset-feat-browser', 'retry-feat-hydration', 'select-feat-category', 'toggle-feat-category-sidebar', 'toggle-show-all-feats']),
  fn('feat-choice', 'Make the choice a feat asks for', 'player', `${PF}/steps/feat-step.js`, ['confirm-feat-choice', 'cancel-feat-choice'], { state: 'PARTIAL', findings: ['FC-016'], note: 'Asked when the feat is added. A cancelled choice cannot be reopened from the sheet.' }),
  fn('talents', 'Browse talent trees and select talents', 'player', `${PF}/steps/talent-step.js`, ['jump-talent-prerequisite', 'enter-tree', 'focus-tree', 'retry-talent-*', 'center-talent-node', 'focus-talent']),
  fn('force-powers', 'Select Force powers', 'player', `${PF}/steps/force-power-step.js`, ['increment-quantity', 'decrement-quantity', '*force-power-browser', '*force-power-category*']),
  fn('force-secrets', 'Select Force secrets', 'player', `${PF}/steps/force-secret-step.js`, ['reset-force-secret-browser', '*force-secret-category*']),
  fn('force-techniques', 'Select Force techniques', 'player', `${PF}/steps/force-technique-step.js`, ['reset-force-technique-browser', '*force-technique-category*', 'toggle-force-technique-show-all']),
  fn('starship-maneuvers', 'Select starship maneuvers', 'player', `${PF}/steps/starship-maneuver-step.js`, '@scripts/apps/progression-framework/steps/starship-maneuver-step.js#export class'),
  fn('sheet-advancement', 'Add or remove feats and talents from the sheet', 'both', 'engine/progression/utils/acquisition-authority.js', ['add-feat', 'add-talent', 'delete-feat', 'delete-talent', 'open-ability']),
  fn('xp', 'Award or enter experience', 'both', 'engine/progression/xp-engine.js', 'add-xp-to-actor'),
  fn('review', 'Validation report, progress review and ability-increase receipts', 'both', 'governance/actor-engine/actor-engine.js', ['open-progress-review', 'open-validation-report', '*-acknowledgment', '*-ability-increase', '*-finding']),
  fn('suggestions', 'Ask a mentor what to pick', 'player', `${PF}/shell/mentor-recommendation-controller.js`, ['choose-suggestion', 'dismiss']),
  fn('custom-tree', 'Create a custom talent tree or Force tradition', 'gm', ['apps/talent-tree-workbench/custom-talent-tree-workbench.js', 'apps/force-tradition/custom-force-tradition-wizard.js'], ['create-custom-talent-tree', 'create-custom-force-tradition', 'custom-tree-*'])
]);

domain('sheet', 'Character sheet', 'SHT', [
  fn('tabs', 'Open the sheet, switch tabs, refresh and use help mode', 'both', 'sheets/v2/character-like-sheet.js', ['sheet-tab', 'tab', 'refresh-sheet', 'toggle-help-mode', 'toggle-abilities', 'modal-yes', 'modal-no']),
  fn('ability-roll', 'Roll an ability check', 'both', 'sheets/v2/character-like-sheet.js', 'roll-ability'),
  fn('condition', 'Move the condition track and mark conditions persistent', 'both', 'governance/actor-engine/damage-condition-orchestration.js', ['set-condition-step', 'toggle-condition-persistent']),
  fn('hp', 'Edit hit points', 'both', 'sheets/v2/character-sheet/resource-editor.js', '@templates/actors/character/v2-concept/partials/frame/resource-gauge.hbs#data-resource-path'),
  fn('force-points', 'Spend and regain Force Points', 'both', 'governance/actor-engine/actor-engine.js', ['spend-force-point', 'gain-force-point']),
  fn('destiny', 'Spend a Destiny Point for its published effects', 'player', 'apps/destiny-spending-dialog.js', [], { state: 'UNREACHABLE', findings: ['FC-009'] }),
  fn('temp-hp', 'Set temporary hit points', 'both', 'engine/HP/bonus-hp-pool.js', [], { state: 'UNREACHABLE', findings: ['FC-016'], note: 'Rules that grant temporary hit points write them; a person cannot enter them on the character sheet.' }),
  fn('dark-side', 'Track the Dark Side Score', 'both', 'governance/actor-engine/actor-engine.js', 'set-dark-side-score'),
  fn('biography', 'Write a background, campaign log and profile', 'both', ['sheets/v2/character-sheet/form.js'], ['@templates/actors/character/v2-concept/partials/tabs/biography-tab.hbs#character.biography'], { findings: ['FC-107'], note: 'Added in phase 3, batch 10. The first count missed it because its boxes are plain fields, not buttons.' }),
  fn('languages', 'Add or remove a language', 'both', 'governance/actor-engine/actor-engine.js', [], { state: 'UNREACHABLE', findings: ['FC-016'] }),
  fn('credits', 'Adjust credits on the sheet', 'both', 'engine/store/transaction-engine.js', 'add-credits-to-actor'),
  fn('settings', 'Open settings and pick a theme', 'player', 'ui/shell/SettingsSurfaceController.js', ['open-settings-app', 'apply-theme', 'skip-theme-picker', 'reset-theme-defaults']),
  fn('holopad', 'Use the holopad: home, overlays, drawers, move and resize', 'both', 'ui/shell/ShellHost.js', ['shell-action=*', 'shell-overlay-action=*', 'tablet-drag', 'tablet-resize', 'cancel', 'close-app']),
  fn('derived', 'Defenses, hit points and bonuses recalculate', 'both', 'actors/derived/derived-calculator.js', '@scripts/actors/derived/derived-calculator.js#class DerivedCalculator', { kind: 'passive' })
]);

domain('combat', 'Combat', 'CMB', [
  fn('initiative', 'Roll initiative or Take 10', 'both', 'engine/combat/SWSEInitiative.js', ['roll-initiative', '@scripts/rolls/roll-config.js#data-check-mode="take10"']),
  fn('attack', 'Attack with a weapon', 'both', ['combat/rolls/attacks.js', 'combat/rolls/attack-readiness-gate.js'], ['roll-attack', 'roll-weapon'], { state: 'BLOCKED_FOR_PLAYERS', findings: ['FC-002'], note: 'Works once the weapon is in hand. A player cannot put it there; a GM must.' }),
  fn('unarmed', 'Make an unarmed attack', 'both', 'engine/combat/unarmed-attack-helper.js', ['roll-unarmed-attack', 'roll-follower-unarmed']),
  fn('natural', 'Attack with a natural weapon', 'both', 'combat/rolls/attack-readiness-gate.js', '@scripts/engine/equipment/equipment-state-reader.js#natural-weapon', { state: 'BROKEN', findings: ['FC-008'] }),
  fn('full-attack', 'Make a full attack', 'both', 'engine/combat/full-attack-executor.js', '@scripts/engine/combat/full-attack-card-renderer.js#swse-roll-damage', { state: 'BLOCKED_FOR_PLAYERS', findings: ['FC-002'], note: 'Needs the same weapon in hand as a single attack.' }),
  fn('roll-damage', 'Roll damage from the attack card', 'both', ['combat/rolls/damage.js', 'patches/runtime-bugfix-hotfixes.js'], '@templates/chat/holo-roll.hbs#swse-roll-damage'),
  fn('apply-damage', 'Apply damage from the chat card', 'both', ['ui/chat/chat-interaction-bridge.js', 'combat/damage-system.js'], '@templates/chat/holo-roll.hbs#swse-apply-damage-btn', { state: 'BROKEN', findings: ['FC-001', 'FC-003'], note: 'Works when the clicker owns the target. Any failed click locks the card for everyone.' }),
  fn('reroll', 'Reroll an attack, skill check or Force power from chat', 'both', 'ui/chat/chat-interaction-bridge.js', ['@scripts/ui/chat/chat-interaction-bridge.js#swse-attack-reroll-btn', 'telekinetic-power-repeat']),
  fn('sheet-action', 'Use a combat action from the Combat tab', 'both', 'engine/combat/workflow/combat-workflow-registry.js', ['swse-v2-use-action', 'open-item', 'toggle-combat-feature-favorite', 'toggle-combat-features-compact', 'view-combat-feature-details']),
  fn('hud-browser', 'Use the Token HUD Combat Action Browser', 'both', 'apps/combat-action-browser.js', '@scripts/apps/combat-action-browser.js#renderTokenHUD', { state: 'BROKEN', findings: ['FC-005'] }),
  fn('economy', 'Track actions, undo and start a new round', 'both', 'engine/combat/action/action-economy-consumption.js', ['new-round', 'swse-action-economy-undo']),
  fn('stance', 'Set cover, defensive mode, prone and Cover Allies', 'both', 'sheets/v2/character-like-sheet.js', ['swse-combat-*', 'apply-temp-defense']),
  fn('second-wind', 'Catch a Second Wind and restore it', 'both', ['governance/actor-engine/damage-condition-orchestration.js', 'engine/combat/SecondWindEngine.js'], ['use-second-wind', 'rest-second-wind']),
  fn('reactions', 'React to an attack', 'both', 'engine/combat/reactions/reaction-engine.js', '@scripts/ui/chat/chat-interaction-bridge.js#data-swse-reaction-key'),
  fn('grapple', 'Grab, grapple, pin, trip and crush', 'both', ['combat/systems/grappling-system.js', 'engine/combat/grapple-state-engine.js'], '@scripts/ui/chat/chat-interaction-bridge.js#swse-grapple-action', { state: 'PARTIAL', findings: ['FC-003'] }),
  fn('target-effects', 'Apply an effect or condition to another actor', 'both', 'engine/combat/combat-target-effect-adapter.js', '@scripts/ui/chat/chat-interaction-bridge.js#applyCanonicalSpecialEffects', { state: 'PARTIAL', findings: ['FC-003'] }),
  fn('threshold', 'Damage threshold moves the condition track', 'both', 'engine/combat/threshold-engine.js', '@scripts/engine/combat/threshold-engine.js#deleteCombat', { kind: 'passive' }),
  fn('recurring', 'Recurring damage ticks on the turn', 'both', 'engine/combat/recurring-damage-engine.js', '@index.js#RecurringDamageEngine.initializeHooks', { kind: 'passive' }),
  fn('poison', 'Poison recurs until treated', 'both', 'engine/poison/poison-engine.js', '@index.js#PoisonEngine.initializeHooks', { kind: 'passive', state: 'PARTIAL', findings: ['FC-012'] })
]);

domain('equipment', 'Equipment', 'EQP', [
  fn('draw', 'Draw, stow and ready a weapon', 'both', ['engine/inventory/InventoryEngine.js', 'engine/equipment/equipment-state-coordinator.js'], ['toggle-weapon-readiness', 'reconcile-weapon-transaction'], { state: 'BLOCKED_FOR_PLAYERS', findings: ['FC-002'] }),
  fn('ignite', 'Draw and ignite a lightsaber', 'both', ['engine/inventory/InventoryEngine.js', 'engine/equipment/equipment-state-coordinator.js'], 'draw-and-ignite-lightsaber', { state: 'BLOCKED_FOR_PLAYERS', findings: ['FC-002'] }),
  fn('wear', 'Wear armor and equip gear', 'both', 'engine/inventory/InventoryEngine.js', 'equip'),
  fn('activate', 'Activate items and shields; set fire mode, configuration and power source', 'both', 'engine/inventory/InventoryEngine.js', ['toggle-activated', 'change-weapon-configuration', 'set-power-source']),
  fn('reload', 'Reload a weapon', 'both', 'engine/combat/fire-state-store.js', 'eqw-action=reload'),
  fn('implants', 'Install, activate and tag implants', 'both', 'engine/inventory/InventoryEngine.js', 'toggle-implant-*'),
  fn('items', 'Add, edit and delete items', 'both', 'items/swse-item-sheet.js', ['add-item', 'edit', 'delete', 'adopt', 'add']),
  fn('customize', 'Modify an item in the Workbench', 'both', 'apps/customization/item-customization-workbench.js', ['configure', 'upgrade-action=*', 'finalize-upgrades', 'apply-item', 'reset-item', 'inspect-structural', 'inspect-template', 'inspect-upgrade', 'install-v2-modification', 'remove-v2-modification', 'search-items', 'select-category', 'select-item', 'set-workbench-tab', 'reset-filter', 'close-workbench'], { note: 'The live matrix notes that most modifications only record that they are installed.' }),
  fn('lightsaber', 'Build, colour and attune a lightsaber', 'player', 'engine/crafting/lightsaber-construction-engine.js', ['construct-*lightsaber', 'lightsaber-step-*', 'lightsaber-action=*', 'attempt-lightsaber-construction', 'begin-lightsaber-attunement', 'attune-lightsaber', 'start-lightsaber-construction', 'dismiss-lightsaber-success', 'inspect-lightsaber-component', 'open-color-picker', 'open-lightsaber-blade-color-editor', 'set-lightsaber-check-mode', 'set-lightsaber-finish', 'set-lightsaber-tab'])
]);

domain('skills', 'Skills', 'SKL', [
  fn('roll', 'Roll a skill check', 'both', ['rolls/skills.js', 'engine/skills/skill-resolution-layer.js'], 'roll-skill'),
  fn('use', 'Use a trained or special skill use', 'both', 'utils/skill-use-filter.js', 'execute-extra-skill-use'),
  fn('browse', 'Filter, sort, favorite and expand skills', 'both', 'sheets/v2/character-like-sheet.js', ['filter-skills', 'reset-skills-tools', 'set-skills-filter', 'sort-skills', 'toggle-favorite', 'toggle-skill-expand']),
  fn('ability', 'Change the ability a skill uses', 'both', 'engine/skills/SkillRules.js', 'change-skill-ability'),
  fn('custom', 'Add, roll and delete custom skills', 'both', 'sheets/v2/custom-skills-helpers.js', ['add-custom-skill', 'delete-custom-skill', 'roll-custom-skill', 'change-custom-skill-ability']),
  fn('challenge', 'Run a skill challenge', 'gm', 'ui/shell/gm/GMSkillChallengeSurfaceService.js', ['skill-challenge-action=*', 'skill-challenge-chat-action=*'])
]);

domain('force', 'The Force and maneuvers', 'FRC', [
  fn('use', 'Use a Force power', 'both', 'engine/force/force-executor.js', ['activate-force', 'force-suite-toggle-fp-boost', 'force-suite-flip-card', 'force-sort', 'force-tag-filter']),
  fn('maintain', 'Maintain or end a power', 'both', 'engine/force/force-power-maintenance.js', 'swse-maintained-action=*'),
  fn('recover', 'Recover spent powers', 'both', 'engine/force/force-executor.js', ['force-suite-recover-*', 'force-suite-pick-*', 'forceful-recovery-recover']),
  fn('regimen', 'Practice a Force regimen', 'player', 'engine/force/force-regimen-executor.js', '*-force-regimen'),
  fn('talents', 'Use Force talents from the Force tab', 'player', 'engine/force/force-talent-actions.js', 'force-talent-*'),
  fn('form', 'Set lightsaber form and Force tradition', 'player', 'engine/talent/lightsaber-form-engine.js', ['*-lightsaber-form', 'set-force-tradition']),
  fn('alchemy', 'Perform Force alchemy', 'player', 'engine/force/alchemy/force-alchemy-mechanics-service.js', ['force-alchemy', 'open-force-alchemy-workbench', 'force-alchemy-action=*']),
  fn('techniques', 'Force techniques and secrets change a power', 'player', 'engine/force/force-definition-registry.js', '@scripts/engine/force/force-definition-registry.js#export', { kind: 'passive', state: 'MANUAL', findings: ['FC-011'] }),
  fn('guardian', 'Use Guardian Spirit actions', 'player', 'engine/talent/guardian-spirit-actions.js', '@scripts/sheets/v2/character-like-sheet.js#claimBonusForcePoint'),
  fn('maneuvers', 'Use and recover starship maneuvers', 'player', 'engine/force/starship-maneuver-suite.js', ['activate-starship-maneuver', 'starship-suite-*', 'add-starship-maneuver'])
]);

domain('vehicles', 'Vehicles and starships', 'VEH', [
  fn('crew', 'Assign and remove crew', 'both', 'engine/crew/vehicle-crew-assignment-service.js', ['vehicle-assign-crew', 'vehicle-remove-crew', 'vehicle-open-crew']),
  fn('crew-action', 'Act from a crew station', 'both', 'engine/crew/vehicle-crew-action-catalog.js', ['vehicle-crew-skill', 'vehicle-action=pilot-check', 'vehicle-weapon-station-select']),
  fn('stations', 'Define custom stations', 'both', 'engine/crew/vehicle-custom-station-service.js', 'vehicle-custom-station-*'),
  fn('phase', 'Run the turn phase, orders and maneuvers', 'both', 'sheets/v2/vehicle-actor-sheet.js', ['advance-phase', 'reset-turn', 'set-order', 'set-maneuver', 'useManeuver', 'regainManeuver']),
  fn('power', 'Shields, power and subsystem repair', 'both', 'sheets/v2/vehicle-actor-sheet.js', ['shield-*', 'power-adjust', 'repair-subsystem']),
  fn('ammo', 'Buy, grant and configure ammunition and fire mode', 'both', 'engine/vehicles/vehicle-ammunition-service.js', ['weapon-action=*ammo*', 'weapon-action=battery-*', 'weapon-action=fire-mode-*', 'show-vehicle-ammunition', 'vehicle-ammo-*']),
  fn('logistics', 'Track fuel, supplies and occupants', 'both', 'engine/vehicles/vehicle-logistics-service.js', ['weapon-action=buy-fuel', 'weapon-action=buy-supplies', 'weapon-action=logistics-*']),
  fn('ordnance', 'Mines, ion bombs and interdiction', 'both', ['engine/vehicles/vehicle-mine-service.js', 'engine/vehicles/vehicle-ion-bomb-service.js', 'engine/vehicles/vehicle-interdiction-service.js'], ['weapon-action=mine-*', 'weapon-action=ion-bomb-drop', 'weapon-action=gravity-project', 'weapon-action=interdiction-*']),
  fn('shipyard', 'Modify a ship in the shipyard', 'both', 'engine/customization/vehicle-customization-engine.js', ['customize-vehicle', 'shipyard-action=*']),
  fn('edit', 'Edit a ship\'s name, hit points and notes', 'both', 'sheets/v2/vehicle-actor-sheet.js', ['save-vehicle'], { findings: ['FC-110', 'FC-111'], note: 'Split from the shipyard in phase 3, batch 11.' }),
  fn('import', 'Import a vehicle stat block', 'gm', 'engine/import/vehicle-import-engine.js', '@templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs#import-vehicle', { state: 'UNREACHABLE', findings: ['FC-018'], note: 'The sheet button is hidden (D8, 2026-12-29); its markup is kept as a template comment.' })
]);

domain('droids', 'Droids and customization', 'DRD', [
  fn('systems', 'Use droid systems and integrated tools', 'both', 'sheets/v2/droid-actor-sheet.js', ['use-droid-part', 'open-droid-system-item']),
  fn('size-override', 'Set the size of a stock droid with no published size (GM override, recorded)', 'gm', 'engine/droids/droid-size-override.js', ['droid-size-override']),
  fn('customize', 'Customize a droid or ship in the Customization Bay', 'both', 'apps/customization/customization-bay-app.js', ['customize-droid', 'apply-build', 'apply-system-search', 'browse-systems', 'close-bay', 'designate-signature-device', 'inspect-system', 'open-tech-specialist', 'request-gm-approval', 'reset-build', 'reset-system-filters', 'save-draft', 'set-context', 'set-mode', 'set-system-*', 'store-quote', 'toggle-tech-signature-trait', 'validate-build'], { state: 'PARTIAL', findings: ['FC-023'] }),
  fn('convert', 'Convert a stock droid to a playable one and reconcile its systems', 'both', 'domain/droids/droid-statblock-conversion-service.js', ['inspect-droid-conversion', 'convert-droid-to-playable', 'view-original-droid-statblock', 'rollback-droid-conversion', 'inspect-droid-reconciliation', 'reconcile-droid-systems', 'rollback-droid-reconciliation'], { state: 'UNREACHABLE', findings: ['FC-007'] }),
  fn('integrated', 'Attack with an integrated weapon item', 'both', 'combat/rolls/attack-readiness-gate.js', '@scripts/engine/equipment/equipment-state-reader.js#integrated-droid-weapon', { state: 'BROKEN', findings: ['FC-008'] })
]);

domain('commerce', 'Store and trade', 'STO', [
  fn('browse', 'Browse the store', 'player', 'ui/shell/StoreSurfaceController.js', ['cmd-store', 'store-hot-deal-open', 'store-splash-continue', 'store-build-from-scratch', 'store-load-more', 'store-retry', 'choose-purchaser', 'standalone-store-retry', 'category-nav', 'family-nav', 'subcategory-nav', 'clear-filters', 'expand-product', 'show-browse', 'show-history', 'detail-back', 'detail-customize-item', 'detail-save-for-later']),
  fn('buy', 'Fill a cart and check out', 'player', 'engine/store/transaction-engine.js', ['add-to-cart', 'detail-add-to-cart', 'remove-from-cart', 'remove-cart-row', 'clear-cart', 'view-cart', 'return-to-cart', 'proceed-checkout', 'confirm-checkout']),
  fn('sell', 'Sell an item', 'player', 'engine/store/resale-service.js', 'sell-item'),
  fn('approve', 'Approve, price or refuse store requests', 'gm', 'ui/shell/gm/GMApprovalOperationsService.js', ['approval-*', 'select-approval', '*-sale-request', 'approve-custom', 'deny-custom', 'accept-pending', 'deny-pending', 'set-amount-pending', 'edit-approval', 'preview-approval']),
  fn('dashboard', 'Review and reverse transactions', 'gm', 'engine/store/rollback-settlement.js', ['rollback-transaction', 'reverse-transaction'], { state: 'PARTIAL', findings: ['FC-021'] }),
  fn('repair', 'Repair stuck trades and game escrow', 'gm', 'ui/shell/gm/GMTradeConsoleSurfaceService.js', 'economy-action=*'),
  fn('receipt', 'Receive credit receipts in chat', 'both', 'chat/store-receipt-chat.js', '@scripts/chat/store-receipt-chat.js#swseCreditTransferComplete', { kind: 'passive', state: 'PARTIAL', findings: ['FC-020'] })
]);

domain('social', 'Holonet, allies and mentors', 'SOC', [
  fn('messages', 'Message, manage threads and pin', 'both', 'holonet/subsystems/holonet-messenger-service.js', ['holonet-action=send-message', 'holonet-action=create-thread', 'holonet-action=quick-thread', 'holonet-action=open-thread', 'holonet-action=open-compose', 'holonet-action=open-credit-composer', 'holonet-action=open-item-composer', 'holonet-action=open-asset-composer', 'holonet-action=close-composer', 'holonet-action=manage-members', 'holonet-action=set-app-mode', 'holonet-action=set-presence', 'holonet-action=*thread*', 'holonet-action=clear-*', 'holonet-action=load-older-messages', 'holonet-action=mark-all-read', 'holonet-action=create-persona', 'holonet-action=toggle-inventory-picker', 'holonet-action=*intel*', 'thread-action=*thread', 'thread-action=*-invite', 'thread-action=*-message', 'thread-action=remove-member']),
  fn('trade', 'Transfer credits, items and assets', 'both', ['holonet/subsystems/holonet-messenger-service.js', 'engine/store/transaction-engine.js'], ['holonet-action=*-counter-offer', 'holonet-action=item-transfer', 'holonet-action=transfer-credits', 'holonet-action=party-fund', 'holonet-action=submit-credit-composer', 'holonet-action=submit-item-composer', 'holonet-action=submit-asset-composer', 'thread-action=*-counter', 'thread-action=*transfer', 'thread-action=*-credit-request']),
  fn('secret-notes', 'Send, decrypt and destroy secret notes', 'both', ['holonet/subsystems/holonet-messenger-service.js', 'holonet/subsystems/holonet-decryption-service.js'], ['holonet-action=*secret-note*', 'secret-note-*']),
  fn('jobs', 'Track jobs and objectives', 'both', 'ui/shell/gm/GMJobBoardSurfaceService.js', ['holonet-action=*job*']),
  fn('decrypt', 'Decrypt an intercepted transmission', 'player', 'ui/shell/TransmissionDecryptionSurfaceController.js', ['decrypt-action=*', 'transmission-action=*']),
  fn('allies', 'Manage allies, bases, factions and intel', 'player', 'ui/shell/AlliesSurfaceController.js', 'allies-action=*'),
  fn('followers', 'Create, open, level and reassign followers and other NPC allies', 'both', 'engine/crew/follower-slot-service.js', ['open-follower-advancement', 'open-related-actor', 'swse-action=reassign-orphan-follower']),
  fn('mentor', 'Talk to a mentor in the Mentor app', 'player', 'ui/shell/MentorSurfaceService.js', ['open-mentor', 'mentor-ui-action=*'], { state: 'BROKEN', findings: ['FC-006'] }),
  fn('atlas', 'Browse the Atlas and investigate leads', 'player', ['ui/shell/AtlasSurfaceService.js', 'ui/shell/AtlasSurfaceController.js'], 'atlas-action=*', { state: 'UNREACHABLE', findings: ['FC-010'] }),
  fn('asset-bay', 'Manage owned ships in the Asset Bay', 'player', 'ui/shell/AssetBaySurfaceService.js', 'asset-bay-action=*')
]);

domain('games', 'Minigames', 'GAM', [
  fn('lobby', 'Start, join and close games', 'player', 'ui/shell/GamesSurfaceController.js', ['games-action=accept-invite', 'games-action=decline-invite', 'games-action=create-game-invite', 'games-action=open-*', 'games-action=select-*', 'games-action=start-solo-*', 'games-action=close-table']),
  fn('pazaak', 'Play Pazaak', 'player', 'games/games/pazaak/pazaak-engine.js', ['games-action=pazaak-*', 'games-action=lock-pazaak-side-deck']),
  fn('sabacc', 'Play Sabacc', 'player', 'games/games/sabacc/sabacc-engine.js', 'games-action=sabacc-*'),
  fn('dejarik', 'Play Dejarik', 'player', 'games/games/dejarik/dejarik-engine.js', 'games-action=dejarik-*'),
  fn('hintaro', 'Play Hintaro', 'player', 'games/games/hintaro/hintaro-engine.js', 'games-action=hintaro-*')
]);

domain('gm', 'GM tools', 'GMT', [
  fn('datapad', 'Open the GM Datapad', 'gm', 'apps/gm-datapad.js', '@scripts/infrastructure/hooks/actor-sidebar-controls.js#GM Datapad'),
  fn('healing', 'Heal, damage, rest and treat the party', 'gm', 'holonet/subsystems/gm-combat-recovery-service.js', ['combat-recovery-action=*', 'combat-actor-action=*']),
  fn('bulletin', 'Publish bulletins and HoloNews', 'gm', 'ui/shell/gm/GMBulletinSurfaceService.js', ['bulletin-*', 'holonews-*', 'bulletin-preview-delivery-action=*']),
  fn('factions', 'Run factions and contacts', 'gm', 'ui/shell/gm/GMFactionRelationshipSurfaceService.js', 'gm-faction-action=*'),
  fn('intel', 'Create and release intel', 'gm', 'ui/shell/gm/GMIntelSurfaceService.js', 'intel-action=*'),
  fn('locations', 'Manage locations, scenes and leads', 'gm', 'ui/shell/gm/GMLocationsSurfaceService.js', 'location-action=*'),
  fn('house-rules', 'Change house rules', 'gm', 'ui/shell/gm/GMHouseRulesSurfaceService.js', '@scripts/ui/shell/gm/controllers/GMHouseRulesSurfaceController.js#class GMHouseRulesSurfaceController', { state: 'PARTIAL', findings: ['FC-013', 'FC-014'] }),
  fn('world-settings', 'Change world settings that take effect', 'gm', 'core/settings.js', '@index.js#init', { state: 'PARTIAL', findings: ['FC-004', 'FC-015'] }),
  fn('npc', 'Run NPC stat blocks: attack, damage, add weapons', 'gm', 'sheets/v2/npc-actor-sheet.js', ['roll-npc-*', 'add-npc-weapon', 'open-npc-levelup']),
  fn('npc-repair', 'Advance, normalize or revert an NPC', 'gm', 'sheets/v2/npc-actor-sheet.js', ['npc-repair-*', 'revert-npc-progression', 'heroic', 'nonheroic', 'revert', 'revert-statblock']),
  fn('npc-import', 'Import NPCs and templates', 'gm', 'apps/npc-template-importer.js', '@scripts/infrastructure/hooks/actor-sidebar-controls.js#Import NPC')
]);

domain('world', 'World utilities', 'WLD', [
  fn('dice', 'Roll dice in the Dice Console', 'both', ['apps/custom-roll/custom-roll-dialog.js', 'engine/roll/custom-roll-engine.js'], ['build-guided', 'cancel-pending', 'finish-challenge', 'launch-mechanical', 'new-challenge', 'reset', '@scripts/infrastructure/hooks/custom-roll-sidebar-control.js#export']),
  fn('commands', 'Type a chat command', 'both', ['commands/command-registry.js', 'commands/command-dispatcher.js'], '@scripts/infrastructure/hooks/ui-hooks.js#registerSwseCommands', { state: 'PARTIAL', findings: ['FC-017'] }),
  fn('hotbar', 'Drag an item to the hotbar', 'both', 'macros/item-macro.js', '@scripts/infrastructure/hooks/ui-hooks.js#hotbarDrop'),
  fn('drop', 'Drag items and actors onto a sheet', 'both', 'sheets/v2/character-like-sheet.js', '@scripts/sheets/v2/character-like-sheet.js#_onDrop'),
  fn('receipts', 'Use store and Holonet buttons in chat', 'both', 'ui/chat/chat-interaction-bridge.js', '@scripts/ui/chat/chat-interaction-bridge.js#data-store-action')
]);
