import assert from 'node:assert/strict';
import { dispatchCommand } from '../scripts/commands/command-dispatcher.js';
import { availabilityOf, getHandler } from '../scripts/commands/command-registry.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';
// /swse initiative: pre-roll dialog through the injected runner; cancel changes nothing, confirm rolls once.
const boom = () => { throw new Error('initiative command wrote to the actor'); };
const luke = { id: 'a'.repeat(16), name: 'Luke', system: {}, update: boom, setFlag: boom, testUserPermission: () => true };
const han = { id: 'b'.repeat(16), name: 'Han', system: {}, update: boom, testUserPermission: () => false };
const player = { id: 'p', isGM: false };
const providers = { selected: () => [], target: () => [], party: () => [], scene: () => [], vehicle: () => [], player: () => [luke], byId: (id) => [luke, han].find((a) => a.id === id) ?? null };
const mk = (outcome) => { const calls = []; return { calls, rollers: { initiative: async (actor, ...rest) => { calls.push([actor.id, rest[0]]); return outcome; } } }; };
const run = (line, rollers) => dispatchCommand(line, { user: player, providers, rollers, reply: async () => {} });

const def = ALL_COMMANDS.find((c) => c.id === 'player.initiative');
assert.equal(availabilityOf(def).availability, 'AVAILABLE'); assert.equal(getHandler(def).preRoll, true);
let m = mk({ cancelled: true }); let r = await run('/swse initiative @id:' + luke.id, m.rollers);
assert.equal(r.status, 'ok'); assert.deepEqual(m.calls, [[luke.id, undefined]]); assert.deepEqual(r.results, [{ actorId: luke.id, cancelled: true }]);
m = mk({ cancelled: false }); r = await run('/swse initiative', m.rollers);
assert.equal(r.status, 'ok'); assert.equal(m.calls.length, 1, 'confirm rolls exactly once'); assert.equal(r.results[0].cancelled, false);
m = mk({ cancelled: false }); assert.equal((await run('/swse initiative @id:' + han.id, m.rollers)).status, 'denied'); assert.equal(m.calls.length, 0);
assert.equal((await run('/swse initiative @id:' + luke.id, {})).status, 'error', 'no runner bound: no roll');
console.log('command-roll-initiative OK');
