import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PLAYER_COMMANDS, GM_COMMANDS, ALL_COMMANDS, AUTHORITY_NAMES, AVAILABILITY, BLOCKERS, NAMESPACE_ALIASES, LAUNCHER_ALIASES, RESERVED_NATIVE_COMMANDS } from '../scripts/commands/command-definitions.js';
// Owner directive (D-18 expansion): exactly 50 player + 100 GM command definitions, every one with honest availability.
const AUTHORITIES = {
  ActorEngine: 'scripts/governance/actor-engine/actor-engine.js',
  TransactionEngine: 'scripts/engine/store/transaction-engine.js',
  ProgressionShell: 'scripts/apps/progression-framework/shell/progression-shell.js',
  LevelupShell: 'scripts/apps/progression-framework/levelup-shell.js',
  ProgressionFinalizer: 'scripts/apps/progression-framework/shell/progression-finalizer.js',
  RollEngine: 'scripts/engine/roll-engine.js',
  SWSEChat: 'scripts/chat/swse-chat.js',
  ConditionEngine: 'scripts/engine/combat/ConditionEngine.js',
  ForceExecutor: 'scripts/engine/force/force-executor.js',
  HouseRuleService: 'scripts/engine/system/HouseRuleService.js',
  SecondWindEngine: 'scripts/engine/combat/SecondWindEngine.js',
  DamageEngine: 'scripts/engine/combat/damage-engine.js',
  AbilityEngine: 'scripts/engine/abilities/AbilityEngine.js',
  PrerequisiteChecker: 'scripts/engine/progression/prerequisite-checker.js',
  CustomizationBayApp: 'scripts/apps/customization/customization-bay-app.js',
  AssetGrantService: 'scripts/engine/assets/AssetGrantService.js',
  StoreEngine: 'scripts/engine/store/store-engine.js',
  CombatEngine: 'scripts/engine/combat/CombatEngine.js',
  GrappleStateEngine: 'scripts/engine/combat/grapple-state-engine.js',
  AidAnotherAdapter: 'scripts/engine/combat/aid-another-action-adapter.js',
  GameCreditEscrowService: 'scripts/games/wagers/game-credit-escrow-service.js',
  HolonetMessage: 'scripts/holonet/contracts/holonet-message.js',
  VehicleCrewAssignmentService: 'scripts/engine/crew/vehicle-crew-assignment-service.js',
  FollowerSlotService: 'scripts/engine/crew/follower-slot-service.js',
  CustomRollEngine: 'scripts/engine/roll/custom-roll-engine.js',
};
assert.deepEqual(Object.keys(AUTHORITIES).sort(), [...AUTHORITY_NAMES].sort(), 'every declared authority name maps to a module');
assert.equal(PLAYER_COMMANDS.length, 50); assert.equal(GM_COMMANDS.length, 100); assert.equal(ALL_COMMANDS.length, 150);
assert.equal(new Set(ALL_COMMANDS.map((c) => c.id)).size, 150, 'unique ids');
assert.equal(new Set(ALL_COMMANDS.map((c) => `${c.audience}:${c.path}`)).size, 150, 'unique canonical paths per audience');
assert.equal(new Set(ALL_COMMANDS.map((c) => c.path)).size, 150, 'canonical paths never collide across audiences');
PLAYER_COMMANDS.forEach((c, i) => assert.equal(c.number, i + 1));
const gmGroups = {}; for (const c of GM_COMMANDS) gmGroups[c.category] = (gmGroups[c.category] ?? 0) + 1;
assert.deepEqual(gmGroups, { grant: 10, add: 10, remove: 10, set: 10, adjust: 10, combat: 10, progression: 10, economy: 10, entities: 10, administration: 10 });
const names = (list) => list.map((c) => c.name);
assert.deepEqual(names(PLAYER_COMMANDS).slice(0, 12), ['help', 'sheet', 'status', 'stats', 'defenses', 'resources', 'skills', 'feats', 'talents', 'conditions', 'roll skill', 'roll ability']);
assert.equal(GM_COMMANDS[50].name, 'damage'); assert.equal(GM_COMMANDS[60].name, 'progression open'); assert.equal(GM_COMMANDS[99].name, 'help');
for (const c of ALL_COMMANDS) {
  assert.ok(c.description && c.example.startsWith('/swse'), `${c.id}: help metadata`);
  assert.ok(AUTHORITIES[c.authority], `${c.id}: authority ${c.authority} is declared`);
  assert.ok(fs.existsSync(AUTHORITIES[c.authority]), `${c.id}: authority module ${AUTHORITIES[c.authority]} exists`);
  assert.ok(BLOCKERS[c.blocker], `${c.id}: every command that lacks a handler documents a blocker`);
  assert.ok(['gm', 'owner', 'user'].includes(c.permission), `${c.id}: permission contract`);
  if (c.audience === 'gm') assert.equal(c.permission, 'gm', `${c.id}: every GM command requires GM permission`);
  if (c.mutating && c.audience === 'player') assert.equal(c.permission, 'owner', `${c.id}: a mutating player command is owner-scoped`);
  if (c.creditsInvolved && c.mutating) assert.equal(c.authority === 'TransactionEngine' || c.authority === 'GameCreditEscrowService', true, `${c.id}: a credit-moving command delegates to TransactionEngine (directly or via the wager escrow)`);
  if (/credits|fund (deposit|withdraw)|^pay$/.test(c.name) && c.mutating) assert.ok(c.creditsInvolved && c.confirm !== undefined, `${c.id}: currency commands are flagged`);
}
// Credit-named mutating commands must all be flagged and routed to TransactionEngine.
for (const c of ALL_COMMANDS.filter((x) => /credits/.test(x.name) && x.mutating)) assert.equal(c.authority, 'TransactionEngine', `${c.id}`);
// Roll-producing commands are declared so the pre-roll contract can be enforced on their handlers.
assert.deepEqual(ALL_COMMANDS.filter((c) => c.producesRoll).map((c) => c.id).sort(), ['gm.combat.grapple', 'gm.combat.initiative', 'gm.roll.secret', 'player.aid', 'player.attack', 'player.force', 'player.fullattack', 'player.grapple', 'player.initiative', 'player.roll.ability', 'player.roll.skill', 'player.use']);
// Namespace aliases resolve to real commands, are not reserved Foundry commands, and GM verbs only reach `gm ...` paths.
for (const [alias, target] of Object.entries(NAMESPACE_ALIASES)) {
  assert.ok(!RESERVED_NATIVE_COMMANDS.includes(alias), `${alias} must not shadow a native command`);
  assert.ok(ALL_COMMANDS.some((c) => c.path === target || c.path.startsWith(`${target} `)), `${alias} -> ${target} resolves`);
  if (['grant', 'add', 'remove', 'set', 'adjust', 'spawn'].includes(alias)) assert.ok(target.startsWith('gm '), `${alias} is a GM verb`);
}
for (const alias of Object.keys(LAUNCHER_ALIASES)) assert.ok(!RESERVED_NATIVE_COMMANDS.includes(alias));
// Availability comes only from bound handlers. Every handler targets a real definition, is honest, and never writes credits or actor data itself.
const { availabilityMatrix } = await import('../scripts/commands/command-registry.js');
const { COMMAND_HANDLERS } = await import('../scripts/commands/command-handlers.js');
const ids = new Set(ALL_COMMANDS.map((c) => c.id));
for (const [id, h] of Object.entries(COMMAND_HANDLERS)) {
  assert.ok(ids.has(id), `handler ${id} has a definition`);
  assert.ok([AVAILABILITY.AVAILABLE, AVAILABILITY.LAUNCHER].includes(h.availability), `${id}: a bound handler is AVAILABLE or LAUNCHER`);
  assert.equal(typeof h.run, 'function');
  const def = ALL_COMMANDS.find((c) => c.id === id);
  if (def.producesRoll) assert.ok(h.preRoll === true, `${id}: roll-producing handlers must declare they go through the pre-roll dialog`);
}
const matrix = availabilityMatrix();
assert.equal(matrix.registered, 150); assert.equal(matrix.player, 50); assert.equal(matrix.gm, 100);
assert.equal(matrix.available + matrix.launcher + matrix.unavailable, 150);
assert.equal(matrix.available + matrix.launcher, Object.keys(COMMAND_HANDLERS).length);
for (const dir of ['scripts/commands']) for (const f of fs.readdirSync(dir)) {
  const t = fs.readFileSync(`${dir}/${f}`, 'utf8');
  assert.doesNotMatch(t.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''), /system\.credits|\.setFlag\(|\.unsetFlag\(|actor\.update\(|\beval\s*\(|new Function/, `${f}: the command layer writes no actor data or credits and evaluates no code`);
}
// The catalog never touches game state or evaluates code.
const src = fs.readFileSync('scripts/commands/command-definitions.js', 'utf8');
assert.doesNotMatch(src, /\beval\s*\(|new Function|\.update\(|setFlag|system\.credits/, 'definitions are data only');
console.log(`command-registry-catalog OK (150 commands; ${matrix.available + matrix.launcher} operational)`);
// /dice is bound by the surface that owns the Dice Console (no application is imported by the command layer).
assert.match(fs.readFileSync('scripts/infrastructure/hooks/custom-roll-sidebar-control.js', 'utf8'), /registerCommandLauncher\('dice-console'/);
// /testbot is bound by the Playtest Bot launcher module, which loads the dev-only console on demand (never at module load).
assert.match(fs.readFileSync('scripts/infrastructure/hooks/playtest-bot-launcher.js', 'utf8'), /registerCommandLauncher\('playtest-console'/);
assert.doesNotMatch(fs.readFileSync('scripts/infrastructure/hooks/playtest-bot-launcher.js', 'utf8'), /^import[^\n]*tools\//m, 'no static import of tools/ (excluded from release packages)');
assert.doesNotMatch(fs.readFileSync('scripts/commands/register-commands.js', 'utf8'), /custom-roll-dialog/);
// A handler marked read-only may only serve a non-mutating definition.
for (const [id, h] of Object.entries(COMMAND_HANDLERS)) if (h.readOnly) assert.equal(ALL_COMMANDS.find((c) => c.id === id).mutating, false, `${id}: read-only handler on a mutating command`);
