// Phase 5C-M1B-2a (S2): Extra Rage contributes exactly one additional daily Rage use per legitimate selection.
// Approved ruling (M1 spec §0): +1 use per selection, no duplicate contribution within one instance, repeatability preserved.
// Source: Core Rulebook p.85 (certified shape in data/canonical/feats.json). Evidence: OFFLINE_TESTED (real hook module + real
// RageEngine on shim documents); live create/update hook timing is FOUNDRY_TEST_REQUIRED.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const cbs = [];
globalThis.Hooks = { on: (e, f) => cbs.push({ e, f }), once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'me', isGM: true }, settings: { get: () => undefined }, actors: { get: () => null, contents: [] } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
let current = null;
let writes = 0;
ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates) => { writes += 1; for (const u of updates) for (const [k, v] of Object.entries(u)) if (k.startsWith('system.')) { const parts = k.slice(7).split('.'); let o = current.system; while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; } o[parts[0]] = JSON.parse(JSON.stringify(v)); } };
const { registerRageFeatNormalizationHooks } = await import('/systems/foundryvtt-swse/scripts/engine/feats/rage-feat-normalization-hooks.js');
registerRageFeatNormalizationHooks();
const { RageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js');

const PACK_SYSTEM = JSON.stringify(fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((r) => r.name === 'Extra Rage').system);
const packSystem = () => JSON.parse(PACK_SYSTEM);
let seq = 0;
async function fire(event, item) { current = item; for (const c of cbs.filter((x) => x.e === event)) await c.f(item, ...(event === 'updateItem' ? [{}, {}, 'me'] : [{}, 'me'])); }
async function embed(system = packSystem()) {
  seq += 1;
  const actor = { id: 'A', items: [], system: {} };
  const item = { id: `I${seq}`, _id: `I${seq}`, name: 'Extra Rage', type: 'feat', actor, parent: actor, system, flags: {} };
  await fire('createItem', item);
  return item;
}
const bonusRules = (item) => (item.system.abilityMeta?.rules ?? []).filter((r) => r.type === 'RAGE_USES_BONUS');
const wookiee = (items) => ({ id: 'W', type: 'character', items, system: { details: { species: 'Wookiee' } }, flags: {} });

// Baseline: Rage trait without the feat.
assert.equal(RageEngine.getRageUsesPerDay(wookiee([])), 1, 'base Rage uses');

// One selection from the compendium record (chargen / level-up / drag-drop / GM grant all embed this record).
const one = await embed();
assert.equal(bonusRules(one).length, 1, 'normalization does not append a second RAGE_USES_BONUS to the pack rule');
assert.equal(RageEngine.getRageUsesPerDay(wookiee([one])), 2, 'one Extra Rage => base + 1');

// Re-running normalization (createItem replay, any updateItem) is idempotent.
const before = writes;
await fire('updateItem', one); await fire('createItem', one);
assert.equal(bonusRules(one).length, 1, 'rule count unchanged after replays');
assert.equal(writes, before, 'no redundant write');

// Repeatability: two separately selected Extra Rage items each contribute once.
const two = await embed();
assert.equal(RageEngine.getRageUsesPerDay(wookiee([one, two])), 3, 'two selections => base + 2');

// Statblock/import copy that carries no rules: the hook supplies exactly one.
const bare = await embed({ description: 'Extra Rage' });
assert.equal(bonusRules(bare).length, 1, 'hook supplies a single rule when none exists');
assert.equal(RageEngine.getRageUsesPerDay(wookiee([bare])), 2);

// No rules at all and no hook pass (legacy item): name fallback still yields exactly +1.
const legacy = { id: 'L', name: 'Extra Rage', type: 'feat', system: {} };
assert.equal(RageEngine.getRageUsesPerDay(wookiee([legacy])), 2, 'name fallback +1');

// Existing world data already stamped with the duplicate (pack rule + hook rule): one instance still contributes once.
const stamped = { id: 'S', name: 'Extra Rage', type: 'feat', system: { abilityMeta: { rules: [{ type: 'RAGE_USES_BONUS', value: 1 }, { type: 'RAGE_USES_BONUS', value: 1, source: 'Extra Rage' }] } } };
assert.equal(RageEngine.getRageUsesPerDay(wookiee([stamped])), 2, 'pre-existing duplicate rules within one item are not double counted');

// No Rage trait => no uses regardless of the feat.
assert.equal(RageEngine.getRageUsesPerDay({ id: 'H', type: 'character', items: [one], system: { details: { species: 'Human' } }, flags: {} }), 0);

console.log('M1B-2a Extra Rage single contribution per selection OK');
