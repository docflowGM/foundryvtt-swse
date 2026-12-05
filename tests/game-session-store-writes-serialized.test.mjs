import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.Hooks = { callAll: () => {}, on: () => {}, once: () => {} };
// F-GAM-006: every game session lives in one world-setting array; overlapping mutations used to read the same array and the later write erased the
// earlier one. All GameSessionStore writes now run on one per-client queue.
let stored = [];
globalThis.game = { user: { id: 'u1', isGM: true }, settings: { settings: new Map(), get: () => JSON.parse(JSON.stringify(stored)), set: async (_n, _k, v) => { await new Promise(r => setTimeout(r, 8)); stored = JSON.parse(JSON.stringify(v)); } } };
const { GameSessionStore } = await import('../scripts/games/game-session-store.js');
await Promise.all([GameSessionStore.upsertSession({ id: 's1', type: 'pazaak' }), GameSessionStore.upsertSession({ id: 's2', type: 'sabacc' }), GameSessionStore.upsertSession({ id: 's3', type: 'hintaro' })]);
assert.deepEqual(stored.map(s => s.id).sort(), ['s1', 's2', 's3'], 'three overlapping upserts all survive');
await Promise.all([
  GameSessionStore.updateSession('s1', (s) => ({ metadata: { ...s.metadata, mark: 'a' } })),
  GameSessionStore.updateSession('s2', (s) => ({ metadata: { ...s.metadata, mark: 'b' } })),
  GameSessionStore.appendLog('s3', { text: 'moved' }),
  GameSessionStore.deleteSession('nope')
]);
const byId = Object.fromEntries(stored.map(s => [s.id, s]));
assert.equal(byId.s1.metadata.mark, 'a'); assert.equal(byId.s2.metadata.mark, 'b'); assert.equal(byId.s3.log.length, 1, 'overlapping updates on different sessions all landed');
// two updates to the SAME session see each other's result
await Promise.all([
  GameSessionStore.updateSession('s1', (s) => ({ metadata: { ...s.metadata, count: (s.metadata.count || 0) + 1 } })),
  GameSessionStore.updateSession('s1', (s) => ({ metadata: { ...s.metadata, count: (s.metadata.count || 0) + 1 } }))
]);
assert.equal(stored.find(s => s.id === 's1').metadata.count, 2, 'the second updater reads the first updater\'s write');
assert.equal(await GameSessionStore.deleteSession('s2'), true);
assert.equal(stored.some(s => s.id === 's2'), false);
// a failed write does not poison the queue
const realSet = game.settings.set; let fail = true;
game.settings.set = async (...a) => { if (fail) { fail = false; throw new Error('boom'); } return realSet(...a); };
await assert.rejects(() => GameSessionStore.upsertSession({ id: 'bad' }), /boom/);
await GameSessionStore.upsertSession({ id: 's4' });
assert.ok(stored.some(s => s.id === 's4'));
console.log('game-session-store-writes-serialized OK');
