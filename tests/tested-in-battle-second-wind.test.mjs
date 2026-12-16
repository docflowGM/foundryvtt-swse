// Tested in Battle (Galaxy at War p.22): catching a Second Wind also moves +2 steps up the Condition Track.
// Real chain: shipped pack record -> MetaResourceFeatResolver.getSecondWindRules -> ActorEngine.applySecondWind -> SecondWindRules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const rec = fs.readFileSync('packs/talents.db', 'utf8').split('\n').filter(Boolean).map(JSON.parse).find((r) => r.name === 'Tested in Battle');
const writes = []; ActorEngine.updateActor = async (a, d) => { writes.push(d); return a; };
const mk = (withTalent, ct) => { const items = withTalent ? [{ id: 't', type: 'talent', name: 'Tested in Battle', system: rec.system }] : [];
  items.get = (id) => items.find((x) => x.id === id);
  const a = { id: 'a', name: 'A', type: 'character', items, flags: { 'foundryvtt-swse': {} }, system: { heroicLevel: 6, level: 6, hp: { value: 20, max: 60 }, secondWind: { uses: 1 }, conditionTrack: { current: ct },
    derived: { attributes: { con: { total: 14, mod: 2 } } }, defenses: { fortitude: { classBonus: 0 } } },
    getFlag: (s, k) => a.flags['foundryvtt-swse'][k], setFlag: async (s, k, v) => { a.flags['foundryvtt-swse'][k] = v; }, unsetFlag: async () => {} }; return a; };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
assert.equal(M.getSecondWindRules(mk(true, 3)).conditionRecoverySteps, 2, 'the talent declares +2 steps');
assert.equal(M.getSecondWindRules(mk(false, 3)).conditionRecoverySteps, 0, 'without the talent: none');
writes.length = 0; const a = mk(true, 4); const r = await ActorEngine.applySecondWind(a);
assert.equal(r.success, true); assert.equal(writes.at(-1)['system.conditionTrack.current'], 2, 'CT 4 -> 2');
writes.length = 0; const b = mk(true, 1); await ActorEngine.applySecondWind(b);
assert.equal(writes.at(-1)['system.conditionTrack.current'], 0, 'floors at the top of the track');
writes.length = 0; const c = mk(false, 4); await ActorEngine.applySecondWind(c);
assert.equal(writes.at(-1)['system.conditionTrack.current'], undefined, 'no talent: Condition Track untouched');
console.log('tested-in-battle-second-wind OK');
