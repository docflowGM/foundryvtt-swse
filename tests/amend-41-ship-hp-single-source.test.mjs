// AMEND-41 (owner decision D4, 2026-12-29): ship HP has ONE source, system.hp. The three protected combat sites read/write it.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING (not FOUNDRY_TESTED).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import { graftRealForcePointMethods, setPath } from './helpers/real-force-point-engine.mjs';

globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.foundry.applications = globalThis.foundry.applications ?? {};
globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
globalThis.Hooks = globalThis.Hooks ?? { callAll: () => {}, on: () => {}, once: () => {} };
globalThis.ChatMessage = globalThis.ChatMessage ?? { getSpeaker: () => ({}), create: async () => ({}) };
const warns = [];
globalThis.ui = { notifications: { warn: (m) => warns.push(m), info() {}, error() {} } };
globalThis.foundry.utils.randomID = (() => { let k = 0; return () => `a41-${++k}`; })();
globalThis.game = Object.assign(globalThis.game ?? {}, { user: { id: 'u1', isGM: false }, combat: null, time: { worldTime: 0 } });
const world = new Map();
globalThis.game.settings = { settings: { has: (k) => k.startsWith('foundryvtt-swse.') }, get: (ns, k) => world.get(k), set: async (ns, k, v) => world.set(k, v) };

const { ThresholdEngine } = await import('/systems/foundryvtt-swse/scripts/engine/combat/threshold-engine.js');
const { EnhancedCommander } = await import('/systems/foundryvtt-swse/scripts/engine/combat/starship/enhanced-commander.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
const chats = [];
SWSEChat.postHTML = async (m) => { chats.push(m.content); };
const updates = [];
const writer = async (actor, update) => { updates.push({ actor, update: { ...update } }); for (const [p, v] of Object.entries(update)) setPath(actor, p, v); return actor; };
const { fake: ActorEngine, restore } = await graftRealForcePointMethods(writer);
ThresholdEngine._setting = (k) => world.get(k) === true;
Object.defineProperty(ThresholdEngine, 'enabled', { get: () => true, configurable: true });
Object.defineProperty(EnhancedCommander, 'enabled', { get: () => true, configurable: true });

let n = 0; const ok = (l) => { n += 1; console.log(`  [${n}] ${l} OK`); };
const pilot = () => ({ id: 'p2', name: 'Pilot', type: 'character', hasPlayerOwner: true,
  system: { forcePoints: { value: 3, max: 5 }, conditionTrack: { current: 0 }, darkSideScore: { value: 0 }, level: { heroic: 5 } },
  flags: { 'foundryvtt-swse': { bonusForcePoints: { value: 0, entries: [] } } }, getFlag(s, nm) { return this.flags?.[s]?.[nm]; } });
const ship = (system) => { const v = { type: 'vehicle', name: 'Ship', id: 'v1', flags: {}, system: { crewPositions: { pilot: 'p2' }, ...system } };
  v.getFlag = (_s, k) => v.flags[k] ?? false; v.setFlag = async (_s, k, val) => { v.flags[k] = val; };
  v.update = async () => { throw new Error('direct actor.update is forbidden'); }; return v; };
const registry = new Map(); globalThis.game.actors = { getName: (nm) => registry.get(nm) ?? null };
const ledgerLen = (a) => (a.flags?.['foundryvtt-swse']?.forcePointLedger?.receipts ?? []).length;

try {
  world.set('enableLastGrasp', true); world.set('eliminateInstantDeath', true);
  // 1. Last Grasp reads system.hp.value
  { const p = pilot(); registry.set('p2', p);
    assert.equal(await ThresholdEngine.executeLastGrasp(p, { vehicle: ship({ hp: { value: 12, max: 50 } }) }), false, 'hp 12: not at 0');
    assert.equal(ledgerLen(p), 0); ok('Last Grasp: hp.value > 0 refused, nothing charged'); }
  { const p = pilot(); registry.set('p2', p);
    assert.equal(await ThresholdEngine.executeLastGrasp(p, { vehicle: ship({ hp: { value: 0, max: 50 } }) }), true, 'hp 0: eligible');
    assert.ok(ledgerLen(p) > 0); ok('Last Grasp: hp.value 0 pays and runs'); }
  // 2. A stale legacy hull value never competes with hp
  { const p = pilot(); registry.set('p2', p);
    assert.equal(await ThresholdEngine.executeLastGrasp(p, { vehicle: ship({ hp: { value: 20, max: 50 }, hull: { value: 0, max: 50 } }) }), false, 'hull mirror 0 ignored');
    assert.equal(ledgerLen(p), 0); ok('Last Grasp: stale hull.value = 0 does not trigger'); }
  // 3. Legacy hull-only record: fail closed, nothing charged
  { const p = pilot(); registry.set('p2', p);
    assert.equal(await ThresholdEngine.executeLastGrasp(p, { vehicle: ship({ hull: { value: 0, max: 50 } }) }), false, 'hull-only: refused');
    assert.equal(ledgerLen(p), 0); assert.equal(p.system.forcePoints.value, 3); ok('Last Grasp: legacy hull-only record refused (no silent 0), nothing charged'); }
  // 4. Death prevention writes system.hp.value through ActorEngine
  { updates.length = 0; const v = ship({ hp: { value: 9, max: 50 }, conditionTrack: { current: 1 } });
    const r = await ThresholdEngine.applyDeathPrevention(v);
    assert.equal(r.applied, true); assert.equal(updates.length, 1, 'one ActorEngine write');
    assert.deepEqual(updates[0].update, { 'system.hp.value': 0, 'system.conditionTrack.current': 5 });
    assert.equal(v.system.hp.value, 0); assert.equal(v.system.hull, undefined, 'no hull field created'); ok('death prevention: ActorEngine writes system.hp.value (not hull), CT 5'); }
  // 5. Character path unchanged
  { updates.length = 0; const c = { type: 'character', name: 'C', system: { hp: { value: 5, max: 30 }, conditionTrack: { current: 0 } } };
    await ThresholdEngine.applyDeathPrevention(c);
    assert.deepEqual(updates[0].update, { 'system.hp.value': 0, 'system.conditionTrack.current': 5 }); ok('death prevention: character path unchanged'); }
  // 6. Legacy hull-only: refused, nothing written
  { updates.length = 0; warns.length = 0; chats.length = 0; const v = ship({ hull: { value: 9, max: 50 } });
    const r = await ThresholdEngine.applyDeathPrevention(v);
    assert.deepEqual(r, { applied: false, reason: 'NO_SHIP_HP' }); assert.equal(updates.length, 0, 'no write'); assert.equal(v.system.hull.value, 9);
    assert.equal(v.system.hp, undefined); assert.equal(warns.length, 1, 'GM told'); assert.equal(chats.length, 0, 'no false "Death Prevented" card');
    ok('death prevention: legacy hull-only record refused, nothing written, GM warned'); }
  // 7. Battle Analysis displays hp
  { chats.length = 0; const v = ship({}); const t = ship({ hp: { value: 31, max: 60 }, hull: { value: 1, max: 2 } }); t.system.derived = { damageThreshold: 20 };
    const r = await EnhancedCommander.battleAnalysis(v, t, { name: 'Cmdr' }, 20);
    assert.equal(r.success, true); assert.match(r.info.hpInfo, /Hull: 31\/60/); ok('battle analysis shows system.hp, not the hull mirror'); }
  { const v = ship({}); const t = ship({ hull: { value: 7, max: 9 } }); t.system.derived = { damageThreshold: 20 };
    const r = await EnhancedCommander.battleAnalysis(v, t, { name: 'Cmdr' }, 20);
    assert.equal(r.info.hpInfo, 'Hull: ?/?'); ok('battle analysis: legacy hull-only shows ?/? (no stale mirror)'); }
  console.log(`amend-41 ship HP single source OK (${n})`);
} finally { restore(); }
