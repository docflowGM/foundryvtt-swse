import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// FC-096 / WP-39: level-up drafts persist like chargen drafts, never apply to the
// character before finalization, and are discarded once the character state they were
// built on has changed.

registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.window = globalThis.window ?? {
  addEventListener: () => {}, removeEventListener: () => {}, __SWSE_CONTRACT_INITIALIZED__: false,
};
globalThis.localStorage = globalThis.localStorage ?? { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.game = globalThis.game ?? {};

const { SessionStorage } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/session-storage.js');
globalThis.foundry.applications = globalThis.foundry.applications ?? {
  api: {
    ApplicationV2: class ApplicationV2Stub { async close() { return this; } },
    HandlebarsApplicationMixin: (Base) => class extends Base {},
    DocumentSheetV2: class DocumentSheetV2Stub {},
    DialogV2: class DialogV2Stub {},
  },
  handlebars: { renderTemplate: async () => '' },
  ux: { TextEditor: { implementation: { enrichHTML: async (v) => v } } },
};
globalThis.document = globalThis.document ?? {
  readyState: 'complete', addEventListener: () => {}, removeEventListener: () => {}, activeElement: null,
};
const { ProgressionShell } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-shell.js');

function makeActor({ level = 3, classLevel = 3 } = {}) {
  const flags = new Map();
  const actor = {
    id: 'lu-actor',
    type: 'character',
    system: { level, progression: {} },
    items: [{ id: 'cls1', type: 'class', name: 'Soldier', system: { level: classLevel } }],
    updates: 0,
    getFlag: (_s, p) => (flags.has(p) ? flags.get(p) : null),
    async setFlag(_s, p, v) { flags.set(p, v); return true; },
    async unsetFlag(_s, p) { flags.delete(p); return true; },
    async update() { actor.updates += 1; },
  };
  return actor;
}
const session = (extra = {}) => ({
  sessionId: 'levelup-lu-actor-1', actorId: 'lu-actor', createdAt: 1, subtype: 'actor',
  draftSelections: { feats: [{ id: 'f1' }] }, visitedStepIds: ['class'], invalidatedStepIds: [],
  currentStepId: 'class', completedStepIds: [], derivedEntitlements: {}, ...extra,
});

// 1. Saved level-up draft loads back on the unchanged character; only the draft flag is written.
{
  const actor = makeActor();
  assert.equal(await SessionStorage.saveSession(actor, session(), 'levelup'), true);
  const loaded = SessionStorage.loadSession(actor, 'levelup');
  assert.ok(loaded, 'level-up draft was not recoverable');
  assert.deepEqual(loaded.draftSelections.feats, [{ id: 'f1' }]);
  assert.ok(loaded.baseline, 'level-up draft carries no baseline');
  assert.equal(actor.updates, 0, 'draft persistence mutated the actor document');
  assert.equal(actor.system.level, 3);
}

// 2. Draft is discarded once the character has levelled / changed class level.
{
  const actor = makeActor();
  await SessionStorage.saveSession(actor, session(), 'levelup');
  actor.system.level = 4;
  actor.items[0].system.level = 4;
  assert.equal(SessionStorage.loadSession(actor, 'levelup'), null, 'stale level-up draft was offered after the actor levelled');
}

// 3. Re-finalization (completed session id changes) invalidates the draft; same-id completion marker too.
{
  const actor = makeActor();
  await SessionStorage.saveSession(actor, session(), 'levelup');
  actor.system.progression.completedSessionId = 'other';
  assert.equal(SessionStorage.loadSession(actor, 'levelup'), null);
  const a2 = makeActor();
  await SessionStorage.saveSession(a2, session(), 'levelup');
  await SessionStorage.markSessionCompleted(a2, { sessionId: 'levelup-lu-actor-1' }, 'levelup');
  assert.equal(SessionStorage.loadSession(a2, 'levelup'), null, 'finalized draft resurrected');
}

// 4. A baseline-less level-up record is never resumed.
{
  const actor = makeActor();
  await actor.setFlag('foundryvtt-swse', 'progression.levelup.session', { sessionId: 'x', mode: 'levelup', draftSelections: {} });
  assert.equal(SessionStorage.loadSession(actor, 'levelup'), null);
}

// 5. XP / credit changes do not invalidate; chargen drafts are unaffected by the baseline.
{
  const actor = makeActor();
  await SessionStorage.saveSession(actor, session(), 'levelup');
  actor.system.experience = { value: 9999 };
  assert.ok(SessionStorage.loadSession(actor, 'levelup'));
  const c = makeActor();
  await SessionStorage.saveSession(c, session({ sessionId: 'chargen-1' }), 'chargen');
  assert.equal(SessionStorage.loadSession(c, 'chargen').baseline, undefined);
}

// 6. Persistence lanes: ordinary level-up persists the session but not the legacy chargen checkpoint;
//    follower/reconcile/freeAdd flows never share the draft lane.
{
  const L = (m, o) => { const l = ProgressionShell.resolvePersistenceLanes(m, o); return [l.persistenceEnabled, l.checkpointEnabled]; };
  assert.deepEqual(L('levelup', {}), [true, false]);
  assert.deepEqual(L('chargen', {}), [true, true]);
  assert.deepEqual(L('levelup', { mode: 'freeAdd' }), [false, false]);
  assert.deepEqual(L('levelup', { mode: 'follower' }), [false, false]);
  assert.deepEqual(L('levelup', { mode: 'reconcile' }), [false, false]);
}
// 7. Storing a draft is not committing progression: the only write is the draft flag path; no
//    completion marker, no system.progression stamp, no item or level change, no entitlement flag.
{
  const actor = makeActor();
  const writes = [];
  const origSet = actor.setFlag;
  actor.setFlag = async (s, p, v) => { writes.push(p); return origSet(s, p, v); };
  const before = JSON.stringify({ system: actor.system, items: actor.items });
  await SessionStorage.saveSession(actor, session({ draftSelections: { feats: [{ id: 'f1' }], talents: [{ id: 't1' }], pendingEntitlements: { feats: 5 } } }), 'levelup');
  assert.deepEqual(writes, ['progression.levelup.session'], 'draft save wrote something other than the draft flag');
  assert.equal(JSON.stringify({ system: actor.system, items: actor.items }), before, 'draft save changed actor data or items');
  assert.equal(SessionStorage.getCompletedMarker(actor, 'levelup'), null, 'draft save stamped a completion marker');
  assert.equal(actor.getFlag('foundryvtt-swse', 'progression.levelup.completed'), null);
  assert.equal(actor.getFlag('foundryvtt-swse', 'levelUpEntitlementManifest'), null);
}

console.log('progression-levelup-draft-persistence: all assertions passed');
