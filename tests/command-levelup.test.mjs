import assert from 'node:assert/strict';
import { dispatchCommand } from '../scripts/commands/command-dispatcher.js';
import { availabilityOf } from '../scripts/commands/command-registry.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';
// levelup: opens the canonical progression through the injected launcher only; the command itself writes nothing.
const boom = () => { throw new Error('levelup command wrote to the actor'); };
const luke = { id: 'a'.repeat(16), name: 'Luke', system: {}, update: boom, setFlag: boom, testUserPermission: () => true };
const han = { id: 'b'.repeat(16), name: 'Han', system: {}, update: boom, setFlag: boom, testUserPermission: () => false };
const player = { id: 'p', isGM: false };
const providers = { selected: () => [], target: () => [], party: () => [], scene: () => [], vehicle: () => [], player: () => [luke], byId: (id) => [luke, han].find((a) => a.id === id) ?? null };
const mk = () => { const calls = []; return { calls, launchers: { levelup: async ({ actor }) => { calls.push(actor.id); } } }; };
const run = (line, launchers) => dispatchCommand(line, { user: player, providers, launchers, reply: async () => {} });

assert.equal(availabilityOf(ALL_COMMANDS.find((c) => c.id === 'player.levelup')).availability, 'LAUNCHER');
let m = mk();
let r = await run('/swse levelup @id:' + luke.id, m.launchers);
assert.equal(r.status, 'ok'); assert.deepEqual(m.calls, [luke.id]);
m = mk(); r = await run('/levelup', m.launchers); assert.equal(r.status, 'ok'); assert.deepEqual(m.calls, [luke.id], 'alias defaults to the assigned character');
m = mk(); assert.equal((await run('/swse levelup @id:' + han.id, m.launchers)).status, 'denied'); assert.equal(m.calls.length, 0);
assert.equal((await run('/swse levelup @id:' + luke.id, {})).status, 'error', 'no launcher bound: nothing opens');
console.log('command-levelup OK');
