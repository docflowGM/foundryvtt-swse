import assert from 'node:assert/strict';
import { dispatchCommand } from '../scripts/commands/command-dispatcher.js';
import { availabilityOf } from '../scripts/commands/command-registry.js';
import { ALL_COMMANDS } from '../scripts/commands/command-definitions.js';
// Read-only and launcher commands: owner-scoped, escape output, and never write actor data.
const boom = () => { throw new Error('a read-only command wrote to the actor'); };
const mkActor = (id, name, system, items = [], owned = true) => ({
  id, name, system, items, update: boom, updateEmbeddedDocuments: boom, setFlag: boom, unsetFlag: boom,
  testUserPermission: () => owned, sheet: { rendered: 0, render(v) { this.rendered += v ? 1 : 0; } }
});
const luke = mkActor('a'.repeat(16), 'Luke <b>', {
  hp: { value: 18, max: 30 }, conditionTrack: { current: 2 }, credits: 12500,
  derived: { defenses: { reflex: { total: 19 }, fortitude: { total: 17 }, will: { total: 16 } }, skills: { stealth: { total: 7 }, acrobatics: { total: -1 } } }
}, [{ id: 'i1', name: 'Blaster', type: 'weapon' }, { id: 'i2', name: 'Armor', type: 'armor' }, { id: 'f1', name: 'Alpha Feat', type: 'feat' }, { id: 'f2', name: 'Beta Feat', type: 'feat' }, { id: 't1', name: 'Gamma Talent', type: 'talent' }]);
const han = mkActor('b'.repeat(16), 'Han', { hp: { value: 1, max: 2 } }, [], false);
const player = { id: 'p', isGM: false }; const gm = { id: 'g', isGM: true };
const providers = (list) => ({ selected: () => list, target: () => [], party: () => list, scene: () => [], vehicle: () => [], player: () => [luke], byId: (id) => list.find((a) => a.id === id) ?? null, byName: (n) => list.filter((a) => a.name === n) });
const run = async (line, user = player, list = [luke, han]) => { const html = []; const r = await dispatchCommand(line, { user, providers: providers(list), reply: async (x) => html.push(x.html) }); return { r, html }; };

for (const c of ['status', 'defenses', 'skills', 'credits', 'inventory', 'feats', 'talents', 'conditions', 'sheet']) assert.notEqual(availabilityOf(ALL_COMMANDS.find((x) => x.id === `player.${c}`)).availability, 'NOT_YET_AVAILABLE', c);
// data
let o = await run('/swse status @id:' + luke.id);
assert.equal(o.r.status, 'ok'); assert.deepEqual(o.r.results[0].hp, { value: 18, max: 30 }); assert.equal(o.r.results[0].conditionStep, 2);
assert.doesNotMatch(o.html[0], /<b>/, 'actor names are escaped');
assert.deepEqual((await run('/swse defenses @id:' + luke.id)).r.results[0], { actorId: luke.id, reflex: 19, fortitude: 17, will: 16 });
assert.deepEqual((await run('/swse skills @id:' + luke.id)).r.results[0].skills.map((s) => s.key), ['acrobatics', 'stealth']);
assert.equal((await run('/swse credits @id:' + luke.id)).r.results[0].credits, 12500);
assert.deepEqual((await run('/swse inventory @id:' + luke.id)).r.results[0].items.map((i) => i.name), ['Blaster', 'Armor']);
assert.deepEqual((await run('/swse feats @id:' + luke.id)).r.results[0].feats, ['Alpha Feat', 'Beta Feat']);
assert.deepEqual((await run('/swse talents @id:' + luke.id)).r.results[0].talents, ['Gamma Talent']);
assert.equal((await run('/swse conditions @id:' + luke.id)).r.results[0].conditionStep, 2);
// default target falls back to the assigned character; ownership is enforced
assert.equal((await run('/swse credits', player, [])).r.results[0].actorId, luke.id);
o = await run('/swse credits @id:' + han.id); assert.equal(o.r.status, 'denied'); assert.match(o.r.message, /do not own/);
assert.equal((await run('/swse credits @id:' + han.id, gm)).r.status, 'ok', 'a GM may read any actor');
// single-target commands never expand to several actors
assert.match((await run('/swse status @selected')).r.message, /exactly one/);
// launcher
const before = luke.sheet.rendered; o = await run('/swse sheet @id:' + luke.id);
assert.equal(o.r.status, 'ok'); assert.equal(luke.sheet.rendered, before + 1);
assert.equal((await run('/swse sheet @id:' + han.id)).r.status, 'denied'); assert.equal(han.sheet.rendered, 0);
// unbound commands stay unavailable
assert.equal((await run('/swse pay 5 @id:' + luke.id)).r.status, 'unavailable');
assert.equal((await run('/swse levelup @id:' + luke.id)).r.status, 'unavailable');
console.log('command-readonly-handlers OK');
