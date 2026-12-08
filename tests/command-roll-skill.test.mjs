import assert from 'node:assert/strict';
import { dispatchCommand } from '../scripts/commands/command-dispatcher.js';
import { availabilityOf, getHandler } from '../scripts/commands/command-registry.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';
// roll skill: shows the pre-roll dialog first (via the injected runner); cancel changes nothing, confirm rolls exactly once.
const boom = () => { throw new Error('roll command wrote to the actor'); };
const luke = { id: 'a'.repeat(16), name: 'Luke', system: { skills: { stealth: {}, acrobatics: {} } }, update: boom, setFlag: boom, testUserPermission: () => true };
const han = { id: 'b'.repeat(16), name: 'Han', system: { skills: { stealth: {} } }, update: boom, testUserPermission: () => false };
const player = { id: 'p', isGM: false };
const providers = (list) => ({ selected: () => list, target: () => [], party: () => list, scene: () => [], vehicle: () => [], player: () => [luke], byId: (id) => list.find((a) => a.id === id) ?? null });
const mk = (outcome) => { const calls = []; return { calls, rollers: { skill: async (actor, key) => { calls.push([actor.id, key]); return outcome; } } }; };
const run = (line, rollers, user = player) => dispatchCommand(line, { user, providers: providers([luke, han]), rollers, reply: async () => {} });

const def = ALL_COMMANDS.find((c) => c.id === 'player.roll.skill');
assert.equal(availabilityOf(def).availability, 'AVAILABLE');
assert.equal(getHandler(def).preRoll, true);

let m = mk({ cancelled: true });
let r = await run('/swse roll skill stealth @id:' + luke.id, m.rollers);
assert.equal(r.status, 'ok'); assert.deepEqual(m.calls, [[luke.id, 'stealth']]); assert.deepEqual(r.results, [{ actorId: luke.id, skill: 'stealth', cancelled: true }]);

m = mk({ cancelled: false });
r = await run('/skill Stealth @id:' + luke.id, m.rollers);
assert.equal(r.status, 'ok'); assert.equal(m.calls.length, 1, 'confirm rolls exactly once'); assert.equal(r.results[0].cancelled, false);

m = mk({ cancelled: false });
r = await run('/swse roll skill nonsense @id:' + luke.id, m.rollers); assert.equal(r.status, 'error'); assert.match(r.message, /Unknown skill/); assert.equal(m.calls.length, 0);
assert.equal((await run('/swse roll skill stealth @id:' + han.id, m.rollers)).status, 'denied'); assert.equal(m.calls.length, 0);
assert.equal((await run('/swse roll skill stealth @id:' + luke.id, {})).status, 'error', 'no runner bound: no roll');
console.log('command-roll-skill OK');
