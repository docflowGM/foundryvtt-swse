import assert from 'node:assert/strict';
import { parseCommandLine, tokenize, parseTargetRef } from '../scripts/commands/command-parser.js';
import { resolveTargets } from '../scripts/commands/command-target-resolver.js';
import { checkCommandPermission } from '../scripts/commands/command-permissions.js';
import { dispatchCommand } from '../scripts/commands/command-dispatcher.js';
import { buildHelp, renderHelpHtml } from '../scripts/commands/command-help.js';
import { availabilityOf } from '../scripts/commands/command-registry.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';

const P = (s) => parseCommandLine(s);
// Parsing and aliases
assert.equal(P('/swse help').command.id, 'player.help');
assert.equal(P('/swse').command.id, 'player.help');
assert.equal(P('/swse gm help').command.id, 'gm.help');
assert.equal(P('/swse help roll skill').args.command, 'roll skill');
const grant = P('/swse gm grant credits 100 @party');
assert.equal(grant.command.id, 'gm.grant.credits'); assert.equal(grant.args.amount, 100); assert.deepEqual(grant.targets, [{ kind: 'party' }]);
assert.equal(P('/grant credits 100 @party').command.id, 'gm.grant.credits', 'GM verb alias resolves to the gm path');
assert.equal(P('/set credits 1000 @selected').command.id, 'gm.set.credits');
assert.equal(P('/adjust credits -500 @selected').args.delta, -500);
assert.equal(P('/skill acrobatics').command.id, 'player.roll.skill');
const pay = P('/pay 250 @actor:"Han Solo"');
assert.equal(pay.command.id, 'player.pay'); assert.equal(pay.args.amount, 250); assert.deepEqual(pay.targets, [{ kind: 'actor', value: 'Han Solo' }]);
assert.equal(P('/swse pay 5 "Han Solo"').targets[0].value, 'Han Solo', 'quoted bare actor name is a target, not an argument');
assert.equal(P('/dice').launcher, 'dice-console');
assert.equal(P('/testbot').launcher, 'playtest-console');
// Core Foundry commands are never claimed
for (const native of ['/r 1d20', '/roll 2d6', '/gmroll 1d20', '/w Bob hi', '/ic hello']) assert.equal(P(native).code, 'NOT_SWSE', native);
assert.equal(P('hello').code, 'NOT_A_COMMAND');
// Validation
assert.equal(P('/swse gm grant xp abc @selected').code, 'BAD_ARGUMENTS');
assert.equal(P('/swse gm grant xp').code, 'BAD_ARGUMENTS');
assert.equal(P('/swse gm grant xp 1 2').code, 'BAD_ARGUMENTS');
assert.equal(P('/swse nonsense').code, 'UNKNOWN_COMMAND');
assert.equal(P('/swse gm grant credits 5 @everyone').code, 'BAD_TARGET');
assert.equal(P(`/swse help ${'x'.repeat(600)}`).code, 'TOO_LONG');
assert.deepEqual(tokenize('a "b c" @actor:"D D"'), ['a', { quoted: 'b c' }, '@actor:"D D"']);
assert.equal(parseTargetRef('@selected').kind, 'selected');
// Target resolution
const A = { id: 'a'.repeat(16), name: 'Luke' }; const B = { id: 'b'.repeat(16), name: 'Han' };
const providers = { selected: () => [A, B], target: () => [], party: () => [A, B], scene: () => [], vehicle: () => [], player: () => [A], byId: (id) => [A, B].find((x) => x.id === id) ?? null, byName: (n) => [A, B].filter((x) => x.name === n) };
const def = (id) => ALL_COMMANDS.find((c) => c.id === id);
assert.equal(resolveTargets([{ kind: 'selected' }], def('gm.set.hp'), providers).actors.length, 2, 'multi-target command accepts many');
assert.match(resolveTargets([{ kind: 'selected' }], def('player.status'), providers).message, /exactly one/, 'single-target command rejects many');
assert.match(resolveTargets([{ kind: 'actor', value: 'Nobody' }], def('player.status'), providers).message, /No actor named/);
assert.match(resolveTargets([{ kind: 'actor', value: 'Luke' }], def('player.status'), { ...providers, byName: () => [A, { ...A, id: 'c'.repeat(16) }] }).message, /ambiguous/);
assert.match(resolveTargets([{ kind: 'scene' }], def('gm.set.hp'), providers).message, /no actors/);
assert.match(resolveTargets([{ kind: 'selected' }], def('player.help'), providers).message, /takes no target/);
assert.equal(resolveTargets([], def('player.status'), { ...providers, selected: () => [] }).actors[0].id, A.id, 'falls back to the assigned character');
assert.equal(resolveTargets([{ kind: 'id', value: B.id }], def('player.status'), providers).actors[0].name, 'Han', 'stable id wins');
assert.equal(resolveTargets([{ kind: 'selected' }, { kind: 'id', value: A.id }], def('gm.set.hp'), providers).actors.length, 2, 'duplicates collapse by id');
// Permissions
const gmUser = { id: 'g', isGM: true }; const player = { id: 'p', isGM: false };
const owned = { id: 'x', name: 'Mine', testUserPermission: () => true }; const notOwned = { id: 'y', name: 'Theirs', testUserPermission: () => false };
assert.equal(checkCommandPermission(def('gm.set.hp'), { user: player, actors: [owned] }).ok, false, 'a player is denied GM commands even for an owned actor');
assert.equal(checkCommandPermission(def('gm.set.hp'), { user: gmUser, actors: [notOwned] }).ok, true);
assert.equal(checkCommandPermission(def('player.status'), { user: player, actors: [owned] }).ok, true);
assert.match(checkCommandPermission(def('player.status'), { user: player, actors: [notOwned] }).reason, /do not own/);
assert.equal(checkCommandPermission(def('player.status'), { user: gmUser, actors: [notOwned] }).ok, true, 'GM may use owner commands on any actor');
// Dispatch
const replies = [];
const ctx = (user) => ({ user, providers, reply: async (r) => replies.push(r) });
assert.equal((await dispatchCommand('/r 1d20', ctx(player))).status, 'ignored');
assert.equal((await dispatchCommand('/swse gm grant credits 100 @party', ctx(player))).status, 'denied', 'GM command denied to a player before anything else');
assert.equal((await dispatchCommand('/grant xp 5 @selected', ctx(player))).status, 'denied', 'short GM alias cannot bypass GM permission');
const unavailable = await dispatchCommand('/swse gm grant credits 100 @party', ctx(gmUser));
assert.equal(unavailable.status, 'unavailable'); assert.match(unavailable.message, /not yet available/i); assert.equal(unavailable.blocker, 'HANDLER_PENDING');
assert.equal((await dispatchCommand('/swse gm help', ctx(player))).status, 'denied');
const help = await dispatchCommand('/swse help', ctx(player));
assert.equal(help.status, 'ok'); assert.match(replies.at(-1).html, /\/swse/);
assert.equal((await dispatchCommand('/swse gm help', ctx(gmUser))).status, 'ok');
assert.equal((await dispatchCommand('/swse gm grant xp nope', ctx(gmUser))).status, 'invalid');
assert.equal(availabilityOf(def('player.help')).availability, 'AVAILABLE');
// Help is generated from the registry and is honest about planned commands
const pHelp = buildHelp({ audience: 'player', availabilityOf });
const pList = pHelp.groups.flatMap((g) => g.commands);
const playerAvail = ALL_COMMANDS.filter((c) => c.audience === 'player' && availabilityOf(c).availability !== 'NOT_YET_AVAILABLE');
assert.equal(pList.length, playerAvail.length, 'D8: player help lists only available commands');
assert(pList.length > 0 && pList.every((c) => c.availability !== 'NOT_YET_AVAILABLE'));
assert(pList.some((c) => c.path === 'help'), 'working commands remain listed');
assert.doesNotMatch(renderHelpHtml(pHelp), /planned/);
assert.equal(buildHelp({ audience: 'player', query: 'forecast', availabilityOf }).entries[0].availability, 'NOT_YET_AVAILABLE', 'direct help stays honest');
assert.equal(buildHelp({ audience: 'gm', availabilityOf }).groups.flatMap((g) => g.commands).length, 100);
const one = buildHelp({ audience: 'gm', query: 'grant credits', availabilityOf });
assert.match(one.entries[0].status, /not yet available/); assert.equal(one.entries[0].permission, 'GM only');
assert.match(renderHelpHtml(buildHelp({ audience: 'gm', availabilityOf })), /planned/, 'GM help still marks planned commands');
assert.equal(buildHelp({ audience: 'player', query: 'zzz', availabilityOf }).ok, false);
// Injection safety of rendered help
assert.doesNotMatch(renderHelpHtml({ ok: false, message: '<script>x</script>' }), /<script>/);
console.log('command-parser-dispatch OK');
