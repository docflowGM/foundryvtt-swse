import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// PKG-A1 / F-ACT-003: ActorEngine.apply() (the legacy plan shape used by the sheet drop handlers, the drop/vehicle-drop resolution engines and the DSP
// handler) now executes non-adoption plans through the canonical applyMutationPlan via legacyPlanToMutationPlan(). Per-shape equivalence is asserted on the
// engine-level effects a recording stub observes. The legacy path also had a latent defect fixed here: updateEmbedded entries are `{ _id, update:{...} }`
// and were forwarded to Foundry un-flattened, so the intended field updates (quantity increments, class level) never reached the document.
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = globalThis.Hooks ?? { callAll() {}, on() {}, call() {} };
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { legacyPlanToMutationPlan } = await import(new URL('../scripts/governance/actor-engine/plan-builders.js', import.meta.url).href);
const { SWSELogger } = await import('/systems/foundryvtt-swse/scripts/utils/logger.js');
for (const l of ['info', 'warn', 'error', 'debug', 'log']) if (SWSELogger[l]) SWSELogger[l] = () => {};

const log = [];
const saved = {};
for (const k of ['updateActor', 'updateEmbeddedDocuments', 'createEmbeddedDocuments', 'deleteEmbeddedDocuments', 'recalcAll']) saved[k] = ActorEngine[k];
ActorEngine.updateActor = async (a, u, o) => { log.push(['updateActor', u, o?.source]); };
ActorEngine.updateEmbeddedDocuments = async (a, n, d, o) => { log.push(['updateEmbedded', n, d, o?.source]); };
ActorEngine.createEmbeddedDocuments = async (a, n, d, o) => { log.push(['createEmbedded', n, d, o?.source]); return d.map((x, i) => ({ id: `n${i}` })); };
ActorEngine.deleteEmbeddedDocuments = async (a, n, ids, o) => { log.push(['deleteEmbedded', n, ids, o?.source]); };
ActorEngine.recalcAll = async () => { log.push(['recalc']); };
const actor = { id: 'a1', name: 'T', items: [], effects: [] };
const run = async (plan, opts) => { log.length = 0; await ActorEngine.apply(actor, plan, opts); return log.map(x => x.slice()); };
try {
  // pure adapter
  assert.deepEqual(legacyPlanToMutationPlan({ createEmbedded: [{ type: 'Item', data: { name: 'Blaster' } }] }), { set: {}, update: {}, add: { items: [{ name: 'Blaster' }] }, delete: {} });
  assert.deepEqual(legacyPlanToMutationPlan({ updateEmbedded: [{ _id: 'i1', update: { 'system.quantity': 3 } }] }).update, { items: [{ _id: 'i1', 'system.quantity': 3 }] });
  assert.deepEqual(legacyPlanToMutationPlan({ deleteEmbedded: [{ _id: 'i1' }, { _id: 'i2' }] }).delete, { items: ['i1', 'i2'] });
  assert.deepEqual(legacyPlanToMutationPlan({ update: { 'system.darkSide.value': 2 } }).set, { 'system.darkSide.value': 2 });
  assert.throws(() => legacyPlanToMutationPlan({ createEmbedded: [{ type: 'Item' }] }), /missing type or data/);
  assert.throws(() => legacyPlanToMutationPlan({ updateEmbedded: [{ _id: 'i1' }] }), /missing _id or update/);
  assert.throws(() => legacyPlanToMutationPlan({ deleteEmbedded: [{}] }), /missing _id/);
  assert.throws(() => legacyPlanToMutationPlan({ update: { 'system.derived.bab': 3 } }), /ARCHITECTURE VIOLATION/);

  // drop-ui / vehicle-drop-engine / drop-resolution-engine: create one dropped item
  let r = await run({ createEmbedded: [{ type: 'Item', data: { name: 'Blaster', type: 'weapon' } }] });
  assert.deepEqual(r.filter(x => x[0] !== 'recalc'), [['createEmbedded', 'Item', [{ name: 'Blaster', type: 'weapon' }], 'ActorEngine.apply']]);
  assert.equal(r.filter(x => x[0] === 'recalc').length, 1, 'exactly one recalculation for the plan');

  // drop-resolution-engine / vehicle-drop-engine: increment quantity of an existing item — the update now reaches the document as flat field paths
  r = await run({ updateEmbedded: [{ _id: 'i1', update: { 'system.quantity': 4 } }] });
  assert.deepEqual(r.find(x => x[0] === 'updateEmbedded').slice(1, 3), ['Item', [{ _id: 'i1', 'system.quantity': 4 }]]);

  // drop-resolution-engine class level update
  r = await run({ updateEmbedded: [{ _id: 'c1', update: { 'system.level': 3, 'system.classId': 'jedi' } }] });
  assert.deepEqual(r.find(x => x[0] === 'updateEmbedded')[2], [{ _id: 'c1', 'system.level': 3, 'system.classId': 'jedi' }]);

  // deletes
  r = await run({ deleteEmbedded: [{ _id: 'i1' }] });
  assert.deepEqual(r.find(x => x[0] === 'deleteEmbedded').slice(1, 3), ['Item', ['i1']]);

  // dsp-click-handler: actor system update only
  r = await run({ update: { 'system.darkSide.value': 5 } });
  assert.deepEqual(r.find(x => x[0] === 'updateActor').slice(1, 2), [{ 'system.darkSide.value': 5 }]);

  // caller-provided source tag is preserved
  r = await run({ update: { 'system.credits': 1 } }, { source: 'caller-source' });
  assert.equal(r.find(x => x[0] === 'updateActor')[2], 'caller-source');

  // mixed legacy plans follow the canonical strict order: delete -> set -> update -> add
  r = await run({ createEmbedded: [{ type: 'Item', data: { name: 'N' } }], deleteEmbedded: [{ _id: 'old' }], updateEmbedded: [{ _id: 'u', update: { 'system.x': 1 } }], update: { 'system.y': 2 } });
  assert.deepEqual(r.map(x => x[0]).filter(x => x !== 'recalc'), ['deleteEmbedded', 'updateActor', 'updateEmbedded', 'createEmbedded']);

  // empty / null plans remain no-ops
  assert.equal(await ActorEngine.apply(actor, null), undefined);
  assert.deepEqual(await run({}), [], 'an empty plan performs no writes and no recalculation');

  // adoption (identity replacement) keeps its own path: delete all, create, replace system
  const adoptee = { id: 'a2', name: 'Ad', items: [{ id: 'x1' }], effects: [] };
  log.length = 0;
  await ActorEngine.apply(adoptee, { replaceSystem: { hp: { max: 5 } }, _adoptionSource: 'src', createEmbedded: [], deleteEmbedded: [] });
  assert.ok(log.some(x => x[0] === 'deleteEmbedded' && x[2].includes('x1')), 'adoption removes existing items');
  assert.ok(log.some(x => x[0] === 'updateActor' && x[2] === 'ActorEngine.apply:adoption'), 'adoption replaces the system under its source tag');
  console.log('actor-engine apply adapter: ok');
} finally { Object.assign(ActorEngine, saved); }
