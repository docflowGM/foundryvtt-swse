// FC-083 behavioral harness (P5C-RATCHET-AMEND-28). Not a *.test.mjs: imported by tests/fc083-*.test.mjs.
// Executes PRODUCTION code (DerivedCalculator, ShieldMitigationResolver, DamageMitigationManager, InventoryEngine, DefenseCalculator) through the Foundry shim.
// Evidence label: executed offline test. No FOUNDRY_TESTED claim.
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };

const P = '/systems/foundryvtt-swse/scripts/';
export const { DerivedCalculator } = await import(P + 'actors/derived/derived-calculator.js');
export const { applyDerivedSnapshot } = await import(P + 'actors/derived/derived-generation.js');
export const { DefenseCalculator } = await import(P + 'actors/derived/defense-calculator.js');
export const { ShieldMitigationResolver } = await import(P + 'engine/combat/resolvers/shield-mitigation-resolver.js');
export const { DamageMitigationManager } = await import(P + 'engine/combat/damage-mitigation-manager.js');
export const { InventoryEngine } = await import(P + 'engine/inventory/InventoryEngine.js');
export const { ActorEngine } = await import(P + 'governance/actor-engine/actor-engine.js');
export const { ActionEconomyConsumption } = await import(P + 'engine/combat/action/action-economy-consumption.js');

const results = [];
export async function check(id, title, fn) {
  try { await fn(); results.push({ id, title, ok: true }); console.log(`  PASS ${id} ${title}`); }
  catch (err) { results.push({ id, title, ok: false, why: String(err?.message ?? err).split('\n')[0] }); console.log(`  FAIL ${id} ${title}\n       ${String(err?.message ?? err).split('\n')[0]}`); }
}
export function finish(label) {
  const failed = results.filter(r => !r.ok);
  console.log(`\n${label}: ${results.length - failed.length} pass, ${failed.length} fail `);
  process.exitCode = failed.length ? 1 : 0;
  return results;
}

export const col = (list) => { const a = [...list]; a.get = (id) => a.find((i) => i.id === id); return a; };

/** A KOTOR-style personal energy shield ITEM. `state` overrides item.system. */
export function shieldItem(state = {}) {
  // fixture realism (owner ruling 2026-12-30): unless a test states a class, it is the published class for the rating
  const sr = Number(state.shieldRating ?? 10);
  const band = sr === 5 || sr === 10 ? 'light' : sr === 15 || sr === 20 ? 'medium' : sr >= 25 ? 'heavy' : '';
  return {
    id: 'shield1', name: 'Energy Shield', type: 'armor', flags: {},
    system: { equipped: true, activated: true, armorType: 'shield', shieldRating: 10, currentSR: 10, charges: { current: 4, max: 5 }, armorCheckPenalty: -2, maxDexBonus: 4, armorProficiencyRequired: band, ...state }
  };
}
export function feat(armorType) { return { id: `f-${armorType}`, name: `Armor Proficiency (${armorType})`, type: 'feat', system: {} }; }

let actorSeq = 0;
export function makeActor({ items = [], system = {}, type = 'character', dr = 0 } = {}) {
  return {
    id: `actor-fc083-${++actorSeq}`, type, name: 'FC083 Bearer', _stats: { modifiedTime: actorSeq }, flags: { 'foundryvtt-swse': {} }, effects: [], getFlag() {}, getRollData() { return {}; },
    items: col(items),
    system: { attributes: {}, abilities: {}, level: 1, size: 'medium', hp: { max: 50, value: 50 }, progression: {}, conditionTrack: { current: 0 }, derived: {}, ...system },
    _dr: dr
  };
}

/** Run the production async derived pass and merge it (same as base-actor does). Optionally inject a flat DR the way the combat tests do. */
export async function derive(actor) {
  const updates = await DerivedCalculator.computeAll(actor);
  applyDerivedSnapshot(actor.system.derived, updates);
  if (actor._dr) actor.system.derived.damageReduction = { highestValue: actor._dr, all: actor._dr };
  return actor.system.derived;
}

/** Full mitigation chain (SR -> DR -> temp HP) via the production manager. */
export function mitigate(actor, damage, damageType = 'energy', { weapon = null, components = null, options = {} } = {}) {
  const opts = { ...options };
  if (components) opts.damageComponents = components;
  return DamageMitigationManager.resolve({ damage, actor, damageType, weapon, options: opts });
}

/** Apply ActorEngine.updateOwnedItems patches onto in-memory items (same stub as the existing toggle test). */
export function stubOwnedItemWrites() {
  const orig = ActorEngine.updateOwnedItems;
  const writes = [];
  ActorEngine.updateOwnedItems = async (target, updates) => {
    writes.push(updates);
    for (const patch of updates) {
      const item = target.items.get(patch._id);
      for (const [path, value] of Object.entries(patch)) {
        if (path === '_id') continue;
        const parts = path.split('.'); let node = item;
        for (let i = 0; i < parts.length - 1; i++) node = (node[parts[i]] ??= {});
        const last = parts[parts.length - 1];
        if (last.startsWith('-=')) delete node[last.slice(2)]; else node[last] = value;
      }
    }
  };
  return { writes, restore() { ActorEngine.updateOwnedItems = orig; } };
}
/** Spy on the action economy: records what was spent; `deny` simulates no swift action available. */
export function spyActionEconomy({ deny = false } = {}) {
  const orig = ActionEconomyConsumption.spend;
  const spent = [];
  ActionEconomyConsumption.spend = async (actor, type, meta) => { spent.push({ type, meta }); return deny ? { allowed: false } : { allowed: true, rollback: async () => {} }; };
  return { spent, restore() { ActionEconomyConsumption.spend = orig; } };
}
