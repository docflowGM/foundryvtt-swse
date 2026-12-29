// FC-085 (P5C-RATCHET-AMEND-27): Second Wind in combat is a swift action on the character's OWN turn, spent through the V2 action-economy tracker.
// Executes the production ActorEngine.applySecondWind, SecondWindRules, ActionEconomyConsumption and ActionEconomyPersistence.
// OFFLINE VERIFIED, LIVE VALIDATION PENDING. Not a Foundry acceptance test.
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const notes = [];
globalThis.ui = { notifications: { warn: (m) => notes.push(m), info() {}, error() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {}, call() { return true; } };
const { ActorEngine } = await import(new URL('../scripts/governance/actor-engine/actor-engine.js', import.meta.url).href);
const { HouseRuleService } = await import('/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js');
const { SecondWindRules } = await import('/systems/foundryvtt-swse/scripts/engine/combat/SecondWindRules.js');

let mode = 'loose'; let failHpWrite = false; let hpWrites = 0;
HouseRuleService.getString = (k, d) => (k === 'actionEconomyMode' ? mode : d);
HouseRuleService.isEnabled = () => false;
const setPath = (obj, path, v) => { const k = path.split('.'); let o = obj; for (const p of k.slice(0, -1)) o = o[p] ??= {}; o[k.at(-1)] = v; };
ActorEngine.updateActor = async (actor, data) => { if (failHpWrite) throw new Error('hp write rejected'); hpWrites++; for (const [p, v] of Object.entries(data)) setPath(actor, p, v); return actor; };
ActorEngine.updateActorFlags = async (actor, scope, key, value) => { actor.flags[scope] = { ...(actor.flags[scope] ?? {}), [key]: JSON.parse(JSON.stringify(value)) }; };

const mk = ({ id = 'a1', hp = 20, uses = 1, swift = 1, isToken = false, tokenId = null } = {}) => {
  const items = []; items.get = () => undefined;
  const a = { id, name: 'Probe', type: 'character', items, effects: [], isToken,
    flags: { 'foundryvtt-swse': { actionEconomy: { combatId: 'c1', turnState: { remaining: { standard: swift > 0 ? 1 : 0, move: swift > 0 ? 1 : 0, swift }, degraded: { standard: 0, move: 0, swift: 0 }, fullRoundUsed: false, history: [] } } } },
    getFlag(s, k) { return this.flags[s]?.[k]; }, setFlag: async function (s, k, v) { this.flags[s] = { ...(this.flags[s] ?? {}), [k]: v }; }, unsetFlag: async () => {},
    system: { heroicLevel: 5, level: 5, hp: { value: hp, max: 60 }, secondWind: { uses }, conditionTrack: { current: 0 },
      derived: { attributes: { con: { total: 14, mod: 2 } } }, defenses: { fortitude: { classBonus: 0 } } } };
  if (tokenId) a.token = { id: tokenId };
  return a;
};
const swiftLeft = (a) => a.flags['foundryvtt-swse'].actionEconomy.turnState.remaining.swift;
const fight = (a, who = 'self', { started = true } = {}) => {
  const me = { id: 'k1', tokenId: a.token?.id ?? 't1', actor: a }; const other = { id: 'k2', tokenId: 't2', actor: { id: 'other' } };
  const combatants = [me, other]; combatants.find = Array.prototype.find;
  globalThis.game = { ...(globalThis.game ?? {}), user: { isGM: false }, combat: { id: 'c1', started, combatants, combatant: who === 'self' ? me : who === 'other' ? other : undefined } };
  return { me, other };
};
const noCombat = () => { globalThis.game = { ...(globalThis.game ?? {}), combat: null }; };
const reset = () => { mode = 'loose'; failHpWrite = false; hpWrites = 0; notes.length = 0; };

test('own turn with a swift remaining succeeds, spends the swift action and one use', async () => {
  reset(); const a = mk(); fight(a);
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, true); assert.equal(swiftLeft(a), 0); assert.equal(a.system.secondWind.uses, 0); assert.ok(a.system.hp.value > 20);
});
test('repeating without a swift action fails and changes neither HP nor uses (every enforcement mode)', async () => {
  for (const m of ['none', 'loose', 'strict']) {
    reset(); mode = m; const a = mk({ swift: 0 }); fight(a);
    const r = await ActorEngine.applySecondWind(a);
    assert.equal(r.success, false, m); assert.equal(a.system.hp.value, 20); assert.equal(a.system.secondWind.uses, 1); assert.equal(hpWrites, 0);
  }
  reset(); const a = mk(); fight(a); assert.equal((await ActorEngine.applySecondWind(a)).success, true);
  a.system.hp.value = 20; a.system.secondWind.uses = 1;
  assert.equal((await ActorEngine.applySecondWind(a)).success, false, 'second attempt same turn');
});
test("another combatant's turn is refused in every enforcement mode, nothing changes", async () => {
  for (const m of ['none', 'loose', 'strict']) {
    reset(); mode = m; const a = mk(); fight(a, 'other');
    const r = await ActorEngine.applySecondWind(a);
    assert.equal(r.success, false, m); assert.match(r.reason, /own turn/); assert.equal(swiftLeft(a), 1); assert.equal(a.system.secondWind.uses, 1); assert.equal(hpWrites, 0);
  }
});
test('combat started with no current combatant refuses (not treated as outside combat)', async () => {
  reset(); const a = mk(); fight(a, 'nobody');
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, false); assert.match(r.reason, /no combatant has the current turn/); assert.equal(hpWrites, 0);
});
test('combat not started: ordinary out-of-initiative behavior, no tracker spend', async () => {
  reset(); const a = mk(); fight(a, 'nobody', { started: false });
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, true); assert.equal(swiftLeft(a), 1);
});
test('out of combat keeps existing behavior (allowed, nothing spent)', async () => {
  reset(); const a = mk(); noCombat();
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, true); assert.equal(swiftLeft(a), 1); assert.equal(a.system.secondWind.uses, 0);
});
test('HP threshold, daily uses and encounter limit are still enforced', async () => {
  reset(); let a = mk({ hp: 45 }); fight(a);
  assert.equal((await ActorEngine.applySecondWind(a)).success, false); assert.equal(swiftLeft(a), 1);
  a = mk({ uses: 0 }); fight(a);
  const r = await ActorEngine.applySecondWind(a); assert.equal(r.success, false); assert.equal(swiftLeft(a), 1, 'no use remaining spends nothing');
  a = mk(); a.flags['foundryvtt-swse'].secondWindEncounterUsed = 'c1'; fight(a);
  assert.equal((await ActorEngine.applySecondWind(a)).success, false); assert.equal(swiftLeft(a), 1);
});
test('failed HP write rolls back the spend and the tracker reflects the final state', async () => {
  reset(); const a = mk(); fight(a); failHpWrite = true;
  await assert.rejects(() => ActorEngine.applySecondWind(a), (e) => e.secondWindActionRefunded === true && e.secondWindRollbackStatus === 'refunded');
  assert.equal(swiftLeft(a), 1); assert.equal(a.system.hp.value, 20); assert.equal(a.system.secondWind.uses, 1);
});
test('validateCombat:false (Force Revive) bypasses the own-turn check and spends nothing', async () => {
  reset(); const a = mk(); fight(a, 'other');
  const r = await ActorEngine.applySecondWind(a, { validateCombat: false });
  assert.equal(r.success, true); assert.equal(swiftLeft(a), 1);
});
test('unlinked token identity: another token of the same base actor does not count as my turn', async () => {
  reset(); const a = mk({ id: 'base', isToken: true, tokenId: 'tA' });
  const mine = { id: 'k1', tokenId: 'tA', actor: a };
  const sibling = { id: 'k2', tokenId: 'tB', actor: { id: 'base', isToken: true, token: { id: 'tB' } } };
  const combatants = [mine, sibling]; combatants.find = Array.prototype.find;
  globalThis.game = { ...(globalThis.game ?? {}), user: { isGM: false }, combat: { id: 'c1', started: true, combatants, combatant: sibling } };
  const r = await ActorEngine.applySecondWind(a);
  assert.equal(r.success, false); assert.match(r.reason, /own turn/); assert.equal(swiftLeft(a), 1);
  game.combat.combatant = mine;
  assert.equal((await ActorEngine.applySecondWind(a)).success, true); assert.equal(swiftLeft(a), 0);
  assert.equal(SecondWindRules.findActorCombatant(a, game.combat), mine);
});
test('the nonexistent combatant.resources.swift dependency is gone', async () => {
  const fs = await import('node:fs');
  assert.doesNotMatch(fs.readFileSync(new URL('../scripts/engine/combat/SecondWindRules.js', import.meta.url), 'utf8'), /resources\??\.swift/);
});
test('Fast Surge (free-cost, "On your turn"): own turn allowed with no swift spend; another combatant\'s turn and no current turn refused', async () => {
  reset(); const a = mk(); const { me, other } = fight(a);
  assert.equal(SecondWindRules.canUseSecondWind(a, {}, { freeAction: true }).allowed, true);
  game.combat.combatant = other;
  const off = SecondWindRules.canUseSecondWind(a, {}, { freeAction: true });
  assert.equal(off.allowed, false); assert.match(off.reason, /own turn/);
  game.combat.combatant = null;
  assert.equal(SecondWindRules.canUseSecondWind(a, {}, { freeAction: true }).allowed, false);
  game.combat.combatant = me;
  assert.equal(swiftLeft(a), 1, 'canUse never spends');
  // validateCombat:false (Force Revive) still bypasses
  game.combat.combatant = other;
  assert.equal(SecondWindRules.canUseSecondWind(a, { validateCombat: false }, { freeAction: true }).allowed, true);
});
