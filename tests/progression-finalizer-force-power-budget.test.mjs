/**
 * Finalization Force Power budget gate (offline; REAL ProgressionFinalizer.finalize + REAL ActorEngine stage application on an in-memory clone).
 * Nothing here is FOUNDRY_TESTED. The entitlement comes from the canonical Force authority (force-suite-resolution); this file never
 * re-implements the Force Training formula. A refusal must happen before any compile/apply: the actor and the draft are unchanged.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

registerFoundryPathLoader();
const SETTINGS = { forceTrainingAttribute: 'wisdom', forceSensitivityGrantsForcePower: false };
installFoundryShimGlobals({ game: { user: { isGM: true, id: 'gm' }, settings: { get: (_m, key) => SETTINGS[key], set: () => {} } } });
globalThis.window = globalThis;
globalThis.location ??= { hostname: 'offline-harness' };
globalThis.document ??= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {} } }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class AppV2 { static DEFAULT_OPTIONS = {}; static PARTS = {}; }
globalThis.foundry.applications = { api: { ApplicationV2: AppV2, HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {}, DocumentSheetV2: class {} }, sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }, ux: {}, handlebars: {} };
globalThis.ChatMessage = { create: async () => ({}) };
{
  const fs = await import('node:fs');
  const tpl = JSON.parse(fs.readFileSync(new URL('../template.json', import.meta.url), 'utf8'));
  const resolve = (section) => Object.fromEntries((section.types ?? []).map((type) => {
    const own = { ...(section[type] ?? {}) }; const names = own.templates ?? []; delete own.templates;
    return [type, Object.assign({}, ...names.map((n) => structuredClone(section.templates?.[n] ?? {})), structuredClone(own))];
  }));
  game.model = { Item: resolve(tpl.Item), Actor: resolve(tpl.Actor) };
}
const itemDefaults = (doc) => { const d = game.model.Item[doc.type]; if (!d) return doc; const merge = (a, b) => { const o = structuredClone(a); for (const [k, v] of Object.entries(b ?? {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? merge(o[k], v) : structuredClone(v); return o; }; return { ...doc, system: merge(d, doc.system ?? {}) }; };

const { character, item } = await import('./helpers/recon-fixture.mjs'); // seeds ClassesDB from packs/classes.db
const { ClassesDB } = await import('/systems/foundryvtt-swse/scripts/data/classes-db.js');
const { ProgressionFinalizer } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-finalizer.js');
const { ProgressionSession } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/progression-session.js');
const { ProgressionContentAuthority } = await import('/systems/foundryvtt-swse/scripts/engine/progression/content/progression-content-authority.js');
const { ActorEngine: HarnessActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
const { ActorEngine: RealActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { SnapshotManager } = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/snapshot-manager.js');
const { registerForceTrainingEntitlementRuntimePatches } = await import('/systems/foundryvtt-swse/scripts/engine/feats/force-training-entitlement-runtime-patches.js');
const ForceSuite = await import('/systems/foundryvtt-swse/scripts/engine/progression/utils/force-suite-resolution.js');
registerForceTrainingEntitlementRuntimePatches();
ProgressionContentAuthority.initialize = async () => {};
for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};

// Every mutation surface records a write; a refusal must record none.
const writes = [];
const setPath = (o, p, v) => { const k = String(p).split('.'); let n = o; for (const x of k.slice(0, -1)) n = (n[x] && typeof n[x] === 'object') ? n[x] : (n[x] = {}); const last = k.at(-1); if (last.startsWith('-=')) delete n[last.slice(2)]; else n[last] = structuredClone(v); };
const flat = (d, p = '', out = {}) => { for (const [k, v] of Object.entries(d ?? {})) { const path = p ? `${p}.${k}` : k; if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) flat(v, path, out); else out[path] = v; } return out; };
let seq = 0;
Object.assign(RealActorEngine, {
  async updateActor(actor, data) { writes.push('updateActor'); for (const [k, v] of Object.entries(flat(data))) setPath(actor, k, v); return actor; },
  async createEmbeddedDocuments(actor, name, docs) { writes.push('createEmbedded'); const key = name === 'ActiveEffect' ? 'effects' : 'items'; return docs.map((d) => { const c = structuredClone(key === 'items' ? itemDefaults(d) : d); c._id = c.id = `real-${++seq}`; actor[key].push(c); return c; }); },
  async updateEmbeddedDocuments(actor, name, ups) { writes.push('updateEmbedded'); for (const u of ups) { const it = actor.items.find((i) => (i._id ?? i.id) === (u._id ?? u.id)); if (it) for (const [k, v] of Object.entries(flat(u))) if (k !== '_id' && k !== 'id') setPath(it, k, v); } return actor.items; },
  async deleteEmbeddedDocuments(actor, name, ids) { writes.push('deleteEmbedded'); actor.items = actor.items.filter((i) => !ids.includes(i._id ?? i.id)); return []; },
});
const engine = {
  async applyMutationPlan(actor, plan, options) { writes.push('applyMutationPlan'); await RealActorEngine.applyMutationPlan(actor, plan, { ...options, transactional: false }); },
  updateActor: (...a) => RealActorEngine.updateActor(...a),
  updateActorFlags: async (actor, scope, key, value) => setPath(actor, `flags.${scope}.${key}`, value),
};
HarnessActorEngine.applyMutationPlan = (actor, plan, options) => engine.applyMutationPlan(actor, plan, options);
SnapshotManager.createSnapshot = async () => ({ schemaVersion: 2, timestamp: 1, data: {} });

const classSelection = (name) => { const c = [...ClassesDB.classes.values()].find((x) => x.name === name); assert.ok(c, `class ${name}`); return { id: c.id, name: c.name, system: c.system ?? {} }; };
const withDocMethods = (actor) => {
  actor.collection = {}; actor.effects = actor.effects ?? [];
  for (const m of ['update', 'delete', 'setFlag', 'unsetFlag', 'createEmbeddedDocuments', 'updateEmbeddedDocuments', 'deleteEmbeddedDocuments']) {
    Object.defineProperty(actor, m, { value: async () => writes.push(`sourceActor.${m}`), enumerable: false, configurable: true });
  }
  actor.toObject = function toObject() { return JSON.parse(JSON.stringify({ _id: this.id, name: this.name, type: this.type, system: this.system, items: this.items, effects: this.effects, flags: this.flags })); };
  return actor;
};
const attrs = (wis) => Object.fromEntries(Object.entries({ str: 14, dex: 12, con: 13, int: 10, wis, cha: 8 }).map(([k, v]) => [k, { base: v, racial: 0, enhancement: 0, temp: 0 }]));
/** A Soldier who legitimately owns Force Sensitivity (trained Use the Force) levelling 2 -> 3 and taking Force Training as the level-3 general feat. */
function soldierLevelUp({ wis = 14, forcePowers = [], feats = [{ name: 'Force Training', id: 'force-training', slotType: 'general' }], ownedItems = [] } = {}) {
  const a = character({ classes: [['Soldier', 2]], items: [item('feat', 'Force Sensitivity'), ...ownedItems] });
  a.system.attributes = attrs(wis);
  a.system.derived = { attributes: { wis: { mod: Math.floor((wis - 10) / 2) } } };
  a.system.skills = { useTheForce: { trained: true } };
  a.system.hp = { max: 30, value: 30 }; a.system.size = 'medium'; a.system.secondWind = { uses: 1, max: 1 };
  a.system.progression = { ...(a.system.progression || {}), chargenComplete: true };
  withDocMethods(a);
  const s = new ProgressionSession({ actor: a, mode: 'levelup', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection('Soldier'), feats, forcePowers, talents: [{ name: 'Armored Defense' }], survey: { hpGain: 6, hpGainResolved: true } };
  return { actor: a, state: { mode: 'levelup', actor: a, progressionSession: s, sessionId: `S-ft-${++seq}` } };
}
async function finalize({ actor, state }) {
  writes.length = 0;
  const before = { actor: JSON.stringify(actor), draft: JSON.stringify(state.progressionSession.draftSelections) };
  ProgressionFinalizer._actorEngineOverride = engine;
  let result;
  try { result = await ProgressionFinalizer.finalize(state, actor); } finally { ProgressionFinalizer._actorEngineOverride = null; }
  return { result, before, unchanged: () => JSON.stringify(actor) === before.actor && JSON.stringify(state.progressionSession.draftSelections) === before.draft };
}
const powers = (...pairs) => pairs.map(([name, count, extra = {}]) => ({ id: name.toLowerCase().replace(/\s+/g, '-'), name, count, ...extra }));
const assertRefusedUntouched = (run, code) => {
  assert.equal(run.result.success, false);
  assert.equal(run.result.committed, false);
  assert.equal(run.result.code, code, run.result.error);
  assert.equal(run.result.firstStepId, 'force-powers', 'the player is sent to the Force Powers step');
  assert.equal(run.result.selectionRefused, true);
  assert.match(run.result.error, /Nothing was changed/);
  assert.deepEqual(writes, [], 'no mutation surface was touched');
  assert.ok(run.unchanged(), 'actor and draft are byte-identical after the refusal');
};

test('1. a legal Soldier with Force Training and exactly 1 + WIS powers passes the gate', async () => {
  const run = await finalize(soldierLevelUp({ wis: 14, forcePowers: powers(['Move Object', 2], ['Surge', 1]) }));
  assert.notEqual(run.result.code, 'FORCE_POWER_ENTITLEMENT_EXCEEDED', run.result.error);
  assert.notEqual(run.result.code, 'FORCE_POWER_ENTITLEMENT_UNVERIFIABLE', run.result.error);
  assert.equal(run.result.success, true, run.result.error);
  assert.ok(writes.includes('applyMutationPlan'));
});

test('2. one excess Force Power use is refused before any mutation', async () => {
  const run = await finalize(soldierLevelUp({ wis: 14, forcePowers: powers(['Move Object', 2], ['Surge', 2]) }));
  assertRefusedUntouched(run, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
  assert.equal(run.result.selected, 4); assert.equal(run.result.budget, 3);
});

test('3. an injected Force Power with zero entitlement is refused (no Force Training this event)', async () => {
  const run = await finalize(soldierLevelUp({ feats: [{ name: 'Toughness', id: 'toughness', slotType: 'general' }], forcePowers: powers(['Surge', 1]) }));
  assertRefusedUntouched(run, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
  assert.equal(run.result.budget, 0);
});

test('4. a Telekinetic Prodigy bonus slot (Move Object this event) is accepted as budget', async () => {
  const prodigy = () => soldierLevelUp({ wis: 10, ownedItems: [item('talent', 'Telekinetic Prodigy')], forcePowers: powers(['Move Object', 1], ['Surge', 1]) });
  const probe = prodigy();
  const budget = await ForceSuite.assessForcePowerSelectionBudget(probe.state.progressionSession, probe.actor);
  assert.equal(budget.ok, true, budget.message); assert.equal(budget.prodigySlots, 1); assert.equal(budget.budget, 2, '1 Force Training use (WIS 10) + 1 Prodigy slot');
  const run = await finalize(prodigy());
  assert.equal(run.result.success, true, run.result.error);
  // Without the trigger (no Move Object this event) the same two picks exceed the single Force Training use.
  const noTrigger = await finalize(soldierLevelUp({ wis: 10, ownedItems: [item('talent', 'Telekinetic Prodigy')], forcePowers: powers(['Surge', 2]) }));
  assertRefusedUntouched(noTrigger, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
});

test('5. two lawful Force Training packets this event are both counted (chargen budget)', async () => {
  const a = withDocMethods({ id: 'pc-new', name: 'New Hero', type: 'character', items: [], flags: {}, _stats: { modifiedTime: 1 }, system: { level: 0 } });
  const s = new ProgressionSession({ actor: a, mode: 'chargen', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection('Soldier'), attributes: { finalValues: { wis: 14 }, modifiers: { wis: 2 } },
    feats: [{ name: 'Force Sensitivity', id: 'fs' }, { name: 'Force Training', id: 'ft-1' }, { name: 'Force Training', id: 'ft-2' }],
    forcePowers: powers(['Move Object', 3], ['Surge', 3]) };
  const ok = await ForceSuite.assessForcePowerSelectionBudget(s, a);
  assert.equal(ok.ok, true, ok.message); assert.equal(ok.budget, 6);
  s.draftSelections.forcePowers = powers(['Move Object', 4], ['Surge', 3]);
  const over = await ForceSuite.assessForcePowerSelectionBudget(s, a);
  assert.equal(over.ok, false); assert.equal(over.code, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
});

test('6. level-up keeps previously learned powers out of the budget and leaves them in place', async () => {
  const owned = [item('feat', 'Force Training'), item('force-power', 'Move Object'), item('force-power', 'Surge'), item('force-power', 'Mind Trick')];
  const scenario = soldierLevelUp({ wis: 14, ownedItems: owned, forcePowers: powers(['Battle Strike', 2], ['Surge', 1]) });
  const ownedIds = owned.filter((i) => i.type === 'force-power').map((i) => i.id);
  const run = await finalize(scenario);
  assert.equal(run.result.success, true, run.result.error);
  for (const id of ownedIds) assert.ok(scenario.actor.items.some((i) => (i.id ?? i._id) === id), `owned power ${id} kept`);
  // A fourth new use is over this event's packet (3) even though the actor owns three earlier powers.
  const over = await finalize(soldierLevelUp({ wis: 14, ownedItems: owned, forcePowers: powers(['Battle Strike', 2], ['Surge', 2]) }));
  assertRefusedUntouched(over, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
});

test('7. an entitlement that cannot be verified fails closed without mutation', async () => {
  const original = ProgressionFinalizer._assessForcePowerBudget;
  // Simulate the canonical resolver failing inside one sub-resolution: over budget with a recorded failure is UNVERIFIABLE.
  ProgressionFinalizer._assessForcePowerBudget = async () => ({ ok: false, code: 'FORCE_POWER_ENTITLEMENT_UNVERIFIABLE', selected: 1, budget: null, failures: ['resolver threw'], message: 'Your Force Power choices could not be verified against your Force Training. Nothing was changed.' });
  try {
    const run = await finalize(soldierLevelUp({ forcePowers: powers(['Surge', 1]) }));
    assertRefusedUntouched(run, 'FORCE_POWER_ENTITLEMENT_UNVERIFIABLE');
  } finally { ProgressionFinalizer._assessForcePowerBudget = original; }
});

test('7b. the budget helper reports UNVERIFIABLE (not EXCEEDED) when a sub-resolution failed, and a verified zero is not a failure', async () => {
  const { FeatGrantEntitlementResolver } = await import('/systems/foundryvtt-swse/scripts/engine/progression/feats/feat-grant-entitlement-resolver.js');
  const { actor, state } = soldierLevelUp({ forcePowers: powers(['Surge', 1]) });
  const realResolve = FeatGrantEntitlementResolver.resolve;
  FeatGrantEntitlementResolver.resolve = () => { throw new Error('registry not ready'); };
  try {
    const r = await ForceSuite.assessForcePowerSelectionBudget(state.progressionSession, actor);
    assert.equal(r.ok, false); assert.equal(r.code, 'FORCE_POWER_ENTITLEMENT_UNVERIFIABLE'); assert.match(r.failures.join(' '), /registry not ready/);
  } finally { FeatGrantEntitlementResolver.resolve = realResolve; }
  const zero = soldierLevelUp({ feats: [{ name: 'Toughness', id: 'toughness', slotType: 'general' }] });
  const z = await ForceSuite.assessForcePowerSelectionBudget(zero.state.progressionSession, zero.actor);
  assert.equal(z.ok, true, 'no Force Power selections and no entitlement is a valid zero');
});

test('8. a refused level-up leaves the actor exactly as it was (no feat, item, slot or flag write)', async () => {
  const scenario = soldierLevelUp({ wis: 12, forcePowers: powers(['Surge', 3]) });
  const itemsBefore = scenario.actor.items.length;
  const run = await finalize(scenario);
  assertRefusedUntouched(run, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
  assert.equal(scenario.actor.items.length, itemsBefore);
  assert.equal(scenario.actor.system.freeForcePowers, undefined, 'no Force Power slot write');
  assert.equal(scenario.actor.system.progression.completedSessionId, undefined, 'session not stamped as finalized');
});

test('9. reselecting released owned uses (removeCount) stays within budget, as on the Force Powers step', async () => {
  const owned = [item('feat', 'Force Training'), item('force-power', 'Move Object'), item('force-power', 'Surge')];
  const { actor, state } = soldierLevelUp({ wis: 10, ownedItems: owned, forcePowers: [{ id: 'battle-strike', name: 'Battle Strike', count: 2, removeCount: 0 }, { id: 'surge', name: 'Surge', count: 0, removeCount: 1 }] });
  const r = await ForceSuite.assessForcePowerSelectionBudget(state.progressionSession, actor);
  assert.equal(r.ok, true, r.message); assert.equal(r.budget, 2, '1 new Force Training packet (WIS 10) + 1 released use');
});

/** Real chargen through the real finalizer: a Human Soldier taking Force Sensitivity + Force Training at level 1. */
function soldierChargen(forcePowers) {
  const a = withDocMethods({ id: 'pc-new', name: 'New Hero', type: 'character', img: 'icons/svg/mystery-man.svg', _stats: { modifiedTime: 1 }, items: [], flags: {},
    system: { level: 0, credits: 0, size: 'medium', hp: { max: 1, value: 1 }, secondWind: { uses: 1, max: 1 } } });
  const s = new ProgressionSession({ actor: a, mode: 'chargen', subtype: 'actor' });
  s.draftSelections = { ...s.draftSelections, class: classSelection('Soldier'), species: 'Human',
    attributes: { values: { str: 14, dex: 12, con: 13, int: 10, wis: 14, cha: 8 }, finalValues: { str: 14, dex: 12, con: 13, int: 10, wis: 14, cha: 8 }, modifiers: { str: 2, dex: 1, con: 1, int: 0, wis: 2, cha: -1 } },
    feats: [{ name: 'Force Sensitivity', id: 'force-sensitivity' }, { name: 'Force Training', id: 'force-training' }], talents: [{ name: 'Armored Defense' }],
    forcePowers, survey: { characterName: 'New Hero', startingCreditsResolved: true, startingCredits: 1000 } };
  return { actor: a, state: { mode: 'chargen', actor: a, progressionSession: s, sessionId: `S-cg-${++seq}` } };
}

test('10. real chargen: a legal Force-trained Soldier passes the gate; one extra use is refused untouched', async () => {
  const ok = await finalize(soldierChargen(powers(['Move Object', 2], ['Surge', 1])));
  assert.notEqual(ok.result.code, 'FORCE_POWER_ENTITLEMENT_EXCEEDED', ok.result.error);
  assert.notEqual(ok.result.code, 'FORCE_POWER_ENTITLEMENT_UNVERIFIABLE', ok.result.error);
  assert.equal(ok.result.success, true, ok.result.error);
  const over = await finalize(soldierChargen(powers(['Move Object', 2], ['Surge', 2])));
  assertRefusedUntouched(over, 'FORCE_POWER_ENTITLEMENT_EXCEEDED');
  assert.equal(over.result.chargenIncomplete, true, 'chargen refusals use the existing chargen navigation contract');
});
