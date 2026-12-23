/**
 * SWSE command catalog (declarative data only).
 *
 * The command system is an input and orchestration layer. It never owns game mechanics: every definition names the existing V2 authority that
 * performs the work. A definition is operational only when `availability` is AVAILABLE or LAUNCHER and a handler is bound in command-handlers.js
 * (enforced by tests/command-registry-catalog.test.mjs; effective availability is computed by command-registry.js, never stored here). Everything else is registered, discoverable, and honestly reported as unavailable.
 *
 * 50 player commands + 100 GM commands. Short GM verbs (/grant, /add, /remove, /set, /adjust, /spawn) are namespace aliases for `/swse gm <verb>`
 * and never bypass the GM permission policy.
 */

/** Authority names (the module each one maps to is verified in tests/command-registry-catalog.test.mjs, so the catalog holds no module path). */
export const AUTHORITY_NAMES = Object.freeze(['ActorEngine', 'TransactionEngine', 'ProgressionShell', 'LevelupShell', 'ProgressionFinalizer', 'RollEngine', 'SWSEChat', 'ConditionEngine', 'ForceExecutor', 'HouseRuleService', 'SecondWindEngine', 'DamageEngine', 'AbilityEngine', 'PrerequisiteChecker', 'CustomizationBayApp', 'AssetGrantService', 'StoreEngine', 'CombatEngine', 'GrappleStateEngine', 'AidAnotherAdapter', 'GameCreditEscrowService', 'HolonetMessage', 'VehicleCrewAssignmentService', 'FollowerSlotService', 'CustomRollEngine']);

export const AVAILABILITY = Object.freeze({
  AVAILABLE: 'AVAILABLE',                 // executes through a verified V2 authority
  LAUNCHER: 'LAUNCHER',                   // opens an existing V2 workflow/application
  NOT_YET_AVAILABLE: 'NOT_YET_AVAILABLE'  // registered, discoverable, no handler; `blocker` says why
});

/** Why a command is not yet available. */
export const BLOCKERS = Object.freeze({
  HANDLER_PENDING: 'A verified V2 authority exists; the command adapter is not yet bound and tested.',
  NO_V2_AUTHORITY: 'No canonical V2 operation exists for this; the mechanic must not be invented here.',
  UNIFIED_DIALOGUE: 'Needs guided input or a surface owned by the Unified Dialogue workstream.',
  PHASE_5C: 'Depends on feat mechanics owned by the Phase 5C workstream.',
  RULES_REVIEW: 'Depends on an unresolved rules decision (docs/audits/swse-rules-decisions-pending.md).',
  FOUNDRY_ACCEPTANCE: 'Needs live Foundry runtime evidence before it may be enabled.'
});

// [path, description, category, params, targets, flags, authority, blocker]
// params: 'name:type' (suffix ? = optional). targets: '-' none, '1' one actor, 'n' many actors. flags: m=mutating c=confirm r=roll(pre-roll) $=credit.
const PLAYER = [
  ['help', 'List commands, or show help for one command.', 'information', ['command?:string'], '-', '', 'SWSEChat'],
  ['sheet', 'Open an owned actor sheet.', 'information', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['status', 'Show HP, conditions and resources.', 'information', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['stats', 'Show abilities, BAB, level and movement.', 'information', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['defenses', 'Show the Reflex, Fortitude and Will breakdown.', 'information', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['resources', 'Show limited-use resources.', 'information', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['skills', 'List skills and bonuses.', 'information', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['feats', 'List acquired feats.', 'information', ['actor?:actor'], '1', '', 'AbilityEngine'],
  ['talents', 'List acquired talents.', 'information', ['actor?:actor'], '1', '', 'AbilityEngine'],
  ['conditions', 'Show current conditions.', 'information', ['actor?:actor'], '1', '', 'ConditionEngine'],

  ['roll skill', 'Open the skill pre-roll dialog.', 'dice-combat', ['skill:string', 'actor?:actor'], '1', 'r', 'RollEngine'],
  ['roll ability', 'Open the ability-check pre-roll dialog.', 'dice-combat', ['ability:string', 'actor?:actor'], '1', 'r', 'RollEngine'],
  ['initiative', 'Open the initiative pre-roll dialog.', 'dice-combat', ['actor?:actor'], '1', 'r', 'CombatEngine'],
  ['attack', 'Open the attack pre-roll dialog for a weapon.', 'dice-combat', ['weapon:string', 'target?:actor'], '1', 'r', 'CombatEngine'],
  ['fullattack', 'Configure a full attack.', 'dice-combat', ['actor?:actor'], '1', 'r', 'CombatEngine'],
  ['grapple', 'Start the grapple workflow.', 'dice-combat', ['target?:actor'], '1', 'rm', 'GrappleStateEngine'],
  ['aid', 'Aid Another: help a target with a skill.', 'dice-combat', ['target:actor', 'skill:string'], '1', 'rm', 'AidAnotherAdapter'],
  ['secondwind', 'Activate Second Wind.', 'dice-combat', ['actor?:actor'], '1', 'm', 'SecondWindEngine'],
  ['force', 'Open the Force Power pre-roll dialog.', 'dice-combat', ['power:string', 'actor?:actor'], '1', 'rm', 'ForceExecutor'],
  ['use', 'Activate an ability or feature.', 'dice-combat', ['ability:string', 'actor?:actor'], '1', 'rm', 'AbilityEngine'],

  ['levelup', 'Open the canonical level-up progression.', 'progression', ['actor?:actor'], '1', '', 'LevelupShell'],
  ['xp', 'View XP and the next threshold.', 'progression', ['actor?:actor'], '1', '', 'ProgressionShell'],
  ['prereqs', 'View the prerequisites for an option.', 'progression', ['option:string'], '-', '', 'PrerequisiteChecker'],
  ['qualify', 'Check class eligibility.', 'progression', ['class:string', 'actor?:actor'], '1', '', 'PrerequisiteChecker'],
  ['forecast', 'Show the optional progression forecast.', 'progression', ['actor?:actor'], '1', '', 'PrerequisiteChecker', 'UNIFIED_DIALOGUE'],
  ['build', 'Show a character build summary.', 'progression', ['actor?:actor'], '1', '', 'ProgressionShell'],
  ['profile', 'Open the Galactic Profile.', 'progression', ['actor?:actor'], '1', '', 'ProgressionShell'],
  ['mentor', 'Show mentor guidance.', 'progression', ['actor?:actor'], '1', '', 'ProgressionShell', 'UNIFIED_DIALOGUE'],
  ['history', 'Show acquisition history.', 'progression', ['actor?:actor'], '1', '', 'ProgressionFinalizer'],
  ['rest', 'Run the supported rest and recovery workflow.', 'progression', ['actor?:actor'], '1', 'mc', 'HouseRuleService', 'RULES_REVIEW'],

  ['inventory', 'Show the inventory.', 'economy', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['equip', 'Equip an item.', 'economy', ['item:string', 'actor?:actor'], '1', 'm', 'ActorEngine'],
  ['unequip', 'Unequip an item.', 'economy', ['item:string', 'actor?:actor'], '1', 'm', 'ActorEngine'],
  ['reload', 'Reload a weapon.', 'economy', ['weapon:string', 'actor?:actor'], '1', 'm', 'ActorEngine'],
  ['customize', 'Open the Upgrade Workshop for an item.', 'economy', ['item:string', 'actor?:actor'], '1', '', 'CustomizationBayApp'],
  ['repair', 'Repair an item.', 'economy', ['item:string', 'actor?:actor'], '1', 'm$', 'TransactionEngine', 'NO_V2_AUTHORITY'],
  ['shop', 'Open the store.', 'economy', ['actor?:actor'], '1', '', 'StoreEngine'],
  ['credits', 'Show the credit balance.', 'economy', ['actor?:actor'], '1', '', 'TransactionEngine'],
  ['pay', 'Pay credits to another actor.', 'economy', ['amount:int', 'recipient:actor'], '1', 'mc$', 'TransactionEngine'],
  ['trade', 'Start a trade with another actor.', 'economy', ['recipient:actor'], '1', 'm$', 'TransactionEngine'],

  ['partyfund', 'Show Party Fund information.', 'party', [], '-', '$', 'TransactionEngine'],
  ['request', 'Send a request to the GM.', 'party', ['type:string'], '-', '', 'HolonetMessage'],
  ['followers', 'Open follower management.', 'party', ['actor?:actor'], '1', '', 'FollowerSlotService'],
  ['droid', 'Open droid controls.', 'party', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['vehicle', 'Open vehicle controls.', 'party', ['actor?:actor'], '1', '', 'ActorEngine'],
  ['crew', 'Show crew status.', 'party', ['vehicle?:actor'], '1', '', 'VehicleCrewAssignmentService'],
  ['holonet', 'Open the Holonet.', 'party', [], '-', '', 'HolonetMessage'],
  ['message', 'Open the Holonet message composer.', 'party', ['recipient:actor'], '-', '', 'HolonetMessage', 'UNIFIED_DIALOGUE'],
  ['objectives', 'Show mission objectives.', 'party', [], '-', '', 'HolonetMessage', 'NO_V2_AUTHORITY'],
  ['actions', 'Show available character actions.', 'party', ['actor?:actor'], '1', '', 'CombatEngine']
];

const GM = [
  ['grant xp', 'Award XP.', 'grant', ['amount:int'], 'n', 'mc', 'ProgressionFinalizer'],
  ['grant credits', 'Award credits through the ledger.', 'grant', ['amount:int'], 'n', 'mc$', 'TransactionEngine'],
  ['grant item', 'Grant an item.', 'grant', ['item:string'], 'n', 'mc', 'AssetGrantService'],
  ['grant feat', 'Grant a feat.', 'grant', ['feat:string'], 'n', 'mc', 'ActorEngine', 'PHASE_5C'],
  ['grant talent', 'Grant a talent.', 'grant', ['talent:string'], 'n', 'mc', 'ActorEngine'],
  ['grant forcepower', 'Grant a Force power.', 'grant', ['power:string'], 'n', 'mc', 'ActorEngine'],
  ['grant skilltraining', 'Grant skill training.', 'grant', ['skill:string'], 'n', 'mc', 'ActorEngine'],
  ['grant proficiency', 'Grant a proficiency.', 'grant', ['proficiency:string'], 'n', 'mc', 'ActorEngine'],
  ['grant forcepoints', 'Award Force Points.', 'grant', ['amount:int'], 'n', 'mc', 'ActorEngine'],
  ['grant destinypoints', 'Award Destiny Points.', 'grant', ['amount:int'], 'n', 'mc', 'ActorEngine'],

  ['add npc', 'Create an NPC actor.', 'add', ['name:string'], '-', 'mc', 'ActorEngine'],
  ['add droid', 'Create a droid actor.', 'add', ['name:string'], '-', 'mc', 'ActorEngine'],
  ['add vehicle', 'Create a vehicle actor.', 'add', ['name:string'], '-', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['add follower', 'Attach a follower.', 'add', ['follower:actor'], '1', 'mc', 'FollowerSlotService'],
  ['add minion', 'Attach a minion.', 'add', ['minion:actor'], '1', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['add loot', 'Place loot.', 'add', ['item:string'], '-', 'mc', 'AssetGrantService'],
  ['add condition', 'Apply a condition.', 'add', ['condition:string'], 'n', 'mc', 'ConditionEngine'],
  ['add effect', 'Apply an effect.', 'add', ['effect:string'], 'n', 'mc', 'ActorEngine'],
  ['add crew', 'Assign crew to a vehicle.', 'add', ['crew:actor', 'station?:string'], '1', 'mc', 'VehicleCrewAssignmentService'],
  ['add encounter', 'Build an encounter.', 'add', ['name:string'], '-', 'mc', 'ActorEngine', 'UNIFIED_DIALOGUE'],

  ['remove item', 'Remove an item.', 'remove', ['item:string'], 'n', 'mc', 'ActorEngine'],
  ['remove feat', 'Remove a feat.', 'remove', ['feat:string'], 'n', 'mc', 'ActorEngine', 'PHASE_5C'],
  ['remove talent', 'Remove a talent.', 'remove', ['talent:string'], 'n', 'mc', 'ActorEngine'],
  ['remove forcepower', 'Remove a Force power.', 'remove', ['power:string'], 'n', 'mc', 'ActorEngine'],
  ['remove condition', 'Remove a condition.', 'remove', ['condition:string'], 'n', 'mc', 'ConditionEngine'],
  ['remove effect', 'Remove an effect.', 'remove', ['effect:string'], 'n', 'mc', 'ActorEngine'],
  ['remove follower', 'Detach a follower.', 'remove', ['follower:actor'], '1', 'mc', 'FollowerSlotService'],
  ['remove minion', 'Detach a minion.', 'remove', ['minion:actor'], '1', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['remove crew', 'Unassign crew from a vehicle.', 'remove', ['crew:actor'], '1', 'mc', 'VehicleCrewAssignmentService'],
  ['remove token', 'Delete a token from the scene.', 'remove', [], 'n', 'mc', 'ActorEngine'],

  ['set hp', 'Set hit points to a value.', 'set', ['value:int'], 'n', 'm', 'ActorEngine'],
  ['set temphp', 'Set temporary hit points.', 'set', ['value:int'], 'n', 'm', 'ActorEngine'],
  ['set forcepoints', 'Set Force Points.', 'set', ['value:int'], 'n', 'm', 'ActorEngine'],
  ['set destinypoints', 'Set Destiny Points.', 'set', ['value:int'], 'n', 'm', 'ActorEngine'],
  ['set xp', 'Set XP.', 'set', ['value:int'], 'n', 'mc', 'ProgressionFinalizer'],
  ['set credits', 'Correct the balance to a value through a ledgered correction.', 'set', ['value:int'], 'n', 'mc$', 'TransactionEngine'],
  ['set conditionstep', 'Set the condition track step.', 'set', ['step:int'], 'n', 'm', 'ConditionEngine'],
  ['set initiative', 'Set initiative.', 'set', ['value:int'], 'n', 'm', 'CombatEngine'],
  ['set disposition', 'Set token disposition.', 'set', ['disposition:string'], 'n', 'm', 'ActorEngine'],
  ['set ownership', 'Change actor ownership.', 'set', ['user:string', 'level:string'], '1', 'mc', 'ActorEngine'],

  ['adjust hp', 'Apply a signed hit point change.', 'adjust', ['delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust shields', 'Apply a signed shield change.', 'adjust', ['delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust hull', 'Apply a signed hull change.', 'adjust', ['delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust forcepoints', 'Apply a signed Force Point change.', 'adjust', ['delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust destinypoints', 'Apply a signed Destiny Point change.', 'adjust', ['delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust darkside', 'Apply a signed Dark Side score change.', 'adjust', ['delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust xp', 'Apply a signed XP change.', 'adjust', ['delta:int'], 'n', 'mc', 'ProgressionFinalizer'],
  ['adjust credits', 'Apply a signed ledgered credit change.', 'adjust', ['delta:int'], 'n', 'mc$', 'TransactionEngine'],
  ['adjust ammunition', 'Apply a signed ammunition change.', 'adjust', ['weapon:string', 'delta:int'], 'n', 'm', 'ActorEngine'],
  ['adjust conditionstep', 'Apply a signed condition track change.', 'adjust', ['delta:int'], 'n', 'm', 'ConditionEngine'],

  ['damage', 'Apply damage through the damage authority.', 'combat', ['amount:int', 'type?:string'], 'n', 'mc', 'DamageEngine'],
  ['heal', 'Apply healing.', 'combat', ['amount:int'], 'n', 'm', 'ActorEngine'],
  ['stabilize', 'Stabilize a dying actor.', 'combat', [], 'n', 'm', 'ConditionEngine', 'NO_V2_AUTHORITY'],
  ['combat start', 'Start combat.', 'combat', [], '-', 'm', 'CombatEngine'],
  ['combat end', 'End combat.', 'combat', [], '-', 'mc', 'CombatEngine'],
  ['combat next', 'Advance to the next turn.', 'combat', [], '-', 'm', 'CombatEngine'],
  ['combat initiative', 'Roll initiative for combatants.', 'combat', [], 'n', 'rm', 'CombatEngine'],
  ['combat reset-actions', 'Reset action economy.', 'combat', [], 'n', 'm', 'CombatEngine'],
  ['combat grapple', 'Resolve a grapple.', 'combat', [], 'n', 'rm', 'GrappleStateEngine'],
  ['combat report', 'Report the combat state.', 'combat', [], '-', '', 'CombatEngine'],

  ['progression open', 'Open progression for an actor.', 'progression', [], '1', '', 'ProgressionShell'],
  ['progression validate', 'Validate an actor progression state.', 'progression', [], '1', '', 'PrerequisiteChecker'],
  ['progression preview', 'Preview a progression change.', 'progression', [], '1', '', 'ProgressionShell'],
  ['progression approve', 'Approve a pending progression.', 'progression', [], '1', 'mc', 'ProgressionFinalizer'],
  ['progression deny', 'Deny a pending progression.', 'progression', [], '1', 'mc', 'ProgressionFinalizer'],
  ['progression restore', 'Restore a prior progression state.', 'progression', [], '1', 'mc', 'ProgressionFinalizer', 'FOUNDRY_ACCEPTANCE'],
  ['progression reconcile', 'Reconcile progression data.', 'progression', [], '1', 'mc', 'ProgressionFinalizer', 'FOUNDRY_ACCEPTANCE'],
  ['progression history', 'Show progression history.', 'progression', [], '1', '', 'ProgressionFinalizer'],
  ['progression unlock', 'Unlock a progression step.', 'progression', [], '1', 'mc', 'ProgressionShell', 'NO_V2_AUTHORITY'],
  ['progression finalize', 'Finalize a progression.', 'progression', [], '1', 'mc', 'ProgressionFinalizer', 'FOUNDRY_ACCEPTANCE'],

  ['fund balance', 'Show the Party Fund balance.', 'economy', [], '-', '$', 'TransactionEngine'],
  ['fund deposit', 'Deposit into the Party Fund.', 'economy', ['amount:int'], '1', 'mc$', 'TransactionEngine'],
  ['fund withdraw', 'Withdraw from the Party Fund.', 'economy', ['amount:int'], '1', 'mc$', 'TransactionEngine'],
  ['fund history', 'Show Party Fund history.', 'economy', [], '-', '$', 'TransactionEngine'],
  ['trade approve', 'Approve a pending trade.', 'economy', ['trade:string'], '-', 'mc$', 'TransactionEngine'],
  ['trade deny', 'Deny a pending trade.', 'economy', ['trade:string'], '-', 'mc', 'TransactionEngine'],
  ['wager enable', 'Enable or disable credit wagering.', 'economy', ['enabled:boolean'], '-', 'm', 'GameCreditEscrowService'],
  ['wager settle', 'Settle a wager.', 'economy', ['game:string'], '-', 'mc$', 'GameCreditEscrowService'],
  ['ledger inspect', 'Inspect the credit ledger.', 'economy', ['actor?:actor'], '1', '$', 'TransactionEngine'],
  ['ledger reconcile', 'Reconcile the credit ledger.', 'economy', ['actor?:actor'], '1', 'mc$', 'TransactionEngine', 'FOUNDRY_ACCEPTANCE'],

  ['spawn npc', 'Place an NPC on the scene.', 'entities', ['npc:string'], '-', 'mc', 'ActorEngine'],
  ['spawn droid', 'Place a droid on the scene.', 'entities', ['droid:string'], '-', 'mc', 'ActorEngine'],
  ['spawn vehicle', 'Place a vehicle on the scene.', 'entities', ['vehicle:string'], '-', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['spawn encounter', 'Place an encounter on the scene.', 'entities', ['encounter:string'], '-', 'mc', 'ActorEngine', 'UNIFIED_DIALOGUE'],
  ['vehicle assigncrew', 'Assign crew to a vehicle station.', 'entities', ['crew:actor', 'station:string'], '1', 'mc', 'VehicleCrewAssignmentService'],
  ['vehicle station', 'Show or edit a vehicle station.', 'entities', ['station:string'], '1', '', 'VehicleCrewAssignmentService'],
  ['vehicle repair', 'Repair a vehicle.', 'entities', [], '1', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['vehicle refuel', 'Refuel a vehicle.', 'entities', [], '1', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['vehicle reload', 'Reload vehicle weapons.', 'entities', [], '1', 'mc', 'ActorEngine', 'NO_V2_AUTHORITY'],
  ['vehicle status', 'Show vehicle status.', 'entities', [], '1', '', 'ActorEngine'],

  ['actor inspect', 'Inspect an actor.', 'administration', [], '1', '', 'ActorEngine'],
  ['actor audit', 'Audit an actor for integrity.', 'administration', [], '1', '', 'ActorEngine'],
  ['actor repair', 'Run the actor repair workflow.', 'administration', [], '1', 'mc', 'ActorEngine', 'FOUNDRY_ACCEPTANCE'],
  ['permissions check', 'Check what a user may do.', 'administration', ['user?:string'], '-', '', 'ActorEngine'],
  ['party status', 'Show the party status.', 'administration', [], '-', '', 'ActorEngine'],
  ['encounter xp', 'Compute encounter XP.', 'administration', [], '-', '', 'ProgressionFinalizer', 'RULES_REVIEW'],
  ['session announce', 'Announce a message to the session.', 'administration', ['message:string'], '-', 'm', 'SWSEChat'],
  ['roll secret', 'Make a secret GM roll through the pre-roll dialog.', 'administration', ['formula?:string'], '-', 'r', 'CustomRollEngine'],
  ['commands history', 'Show recent command history.', 'administration', [], '-', '', 'SWSEChat'],
  ['help', 'List GM commands, or show help for one.', 'administration', ['command?:string'], '-', '', 'SWSEChat']
];

const TYPE_OK = new Set(['string', 'int', 'boolean', 'actor']);

function expand(audience, rows) {
  return rows.map(([path, description, category, params, targets, flags = '', authority, blockerCode], index) => {
    const parts = path.split(' ');
    const number = index + 1;
    return Object.freeze({
      id: `${audience}.${parts.join('.')}`,
      number,
      audience,
      path: audience === 'gm' ? `gm ${path}` : path,
      name: path,
      description,
      category,
      params: Object.freeze(params.map((spec) => {
        const [rawName, type] = spec.split(':');
        if (!TYPE_OK.has(type)) throw new Error(`command ${path}: unknown param type ${type}`);
        const optional = rawName.endsWith('?');
        return Object.freeze({ name: optional ? rawName.slice(0, -1) : rawName, type, required: !optional });
      })),
      targets: Object.freeze({ multiplicity: targets === 'n' ? 'many' : targets === '1' ? 'one' : 'none', types: targets === '-' ? [] : ['actor'] }),
      permission: audience === 'gm' ? 'gm' : (targets === '-' ? 'user' : 'owner'),
      mutating: flags.includes('m'),
      confirm: flags.includes('c'),
      producesRoll: flags.includes('r'),
      creditsInvolved: flags.includes('$'),
      authority,
      blocker: blockerCode ?? 'HANDLER_PENDING',
      aliases: Object.freeze([]),
      example: `/swse ${audience === 'gm' ? 'gm ' : ''}${path}${params.filter((p) => !p.includes('?')).map((p) => ` <${p.split(':')[0]}>`).join('')}`
    });
  });
}

export const PLAYER_COMMANDS = Object.freeze(expand('player', PLAYER));
export const GM_COMMANDS = Object.freeze(expand('gm', GM));
export const ALL_COMMANDS = Object.freeze([...PLAYER_COMMANDS, ...GM_COMMANDS]);

/** Short aliases. GM verbs expand to `/swse gm <verb>`; none may bypass the GM policy of the command they resolve to. */
export const NAMESPACE_ALIASES = Object.freeze({
  pay: 'pay',
  skill: 'roll skill',
  attack: 'attack',
  force: 'force',
  levelup: 'levelup',
  grant: 'gm grant',
  add: 'gm add',
  remove: 'gm remove',
  set: 'gm set',
  adjust: 'gm adjust',
  spawn: 'gm spawn'
});

/**
 * Launchers outside the 150 catalog commands: `/dice` opens the Dice Console; `/testbot` opens the GM-only Playtest Bot QA
 * Console (development checkouts only; bound in scripts/infrastructure/hooks/playtest-bot-launcher.js).
 */
export const LAUNCHER_ALIASES = Object.freeze({ dice: 'dice-console', testbot: 'playtest-console' });

/** Core roll commands that open the Dice Console when typed with nothing after them. With a formula they stay Foundry's. */
export const BARE_ROLL_LAUNCHERS = Object.freeze({ r: 'dice-console', roll: 'dice-console' });

/** Foundry core chat commands that SWSE must never claim (bare `/r` and `/roll` excepted, see BARE_ROLL_LAUNCHERS). */
export const RESERVED_NATIVE_COMMANDS = Object.freeze(['r', 'roll', 'gmroll', 'blindroll', 'selfroll', 'publicroll', 'w', 'whisper', 'ic', 'ooc', 'emote', 'em', 'me', 'macro', 'help']);
