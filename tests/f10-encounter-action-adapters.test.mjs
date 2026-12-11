// F10: once-per-encounter action gate, Lightning Draw / Accelerated Strike adapters, vehicle swift-cost resolver, action talents.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();

const G = await import('/systems/foundryvtt-swse/scripts/engine/feats/encounter-action-gate.js');
const { CombatActionFeatActions, resolveVehicleSystemAction } = await import('/systems/foundryvtt-swse/scripts/engine/feats/combat-action-feat-actions.js');
const { EncounterActionTalentActions, ENCOUNTER_ACTION_TALENTS } = await import('/systems/foundryvtt-swse/scripts/engine/talent/encounter-action-talent-actions.js');

const rd = (p) => fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const strip = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');
const feats = rd('packs/feats.db'), talents = rd('packs/talents.db');
const featItem = (n) => { const r = feats.find((d) => d.name === n); return { id: n, type: 'feat', name: n, system: structuredClone(r.system) }; };
const talentItem = (n) => ({ id: n, type: 'talent', name: n, system: {} });

// certified text anchors for the talents (production pack)
const text = (n) => strip(talents.find((t) => t.name === n).system.description?.value ?? talents.find((t) => t.name === n).system.description);
assert.match(text('Surge'), /Once per encounter, you can use a swift action to move up to your speed/);
assert.match(text('Make a Break for It'), /Once per encounter, while on or in a vehicle.*as a swift action/);
assert.match(text('Weak Point'), /Once per encounter, you can use a swift action to ignore the Damage Reduction of a single target/);
assert.match(text('Seize Object'), /Once per encounter as a move action.*\+10 bonus on your attack roll/);
// documented data defect: pack card lists a MOVE action, certified text says swift
assert.equal(talents.find((t) => t.name === 'Make a Break for It').system.abilityMeta.combatActions[0].actionType, 'move');

// fake IO with an in-memory encounter state
function mkIo({ inCombat = true, allow = true, markOk = true } = {}) {
  const used = new Set(), spent = [], cleared = [], cards = [];
  return { used, spent, cleared, cards,
    inCombat: () => inCombat,
    canUse: (a, k) => !used.has(k),
    markUsed: async (a, k) => { if (!markOk) return false; used.add(k); return true; },
    clearUse: async (a, k) => { used.delete(k); cleared.push(k); return true; },
    spendAction: async (a, type) => { if (!allow) return { allowed: false, permitted: false, rollback: async () => false }; const h = { allowed: true, permitted: true, type, rolled: false, rollback: async () => { h.rolled = true; return true; } }; spent.push(h); return h; },
    postCard: async (a, t, html) => { cards.push(html); } };
}
const actor = (items) => ({ id: 'a', name: 'Tester', items });

// --- talents
{
  const a = actor([talentItem('Make a Break for It'), talentItem('Surge'), talentItem('Weak Point'), talentItem('Seize Object')]);
  for (const [n, def] of Object.entries(ENCOUNTER_ACTION_TALENTS)) assert.ok(['swift', 'move'].includes(def.actionType), n);
  const io = mkIo();
  assert.equal((await EncounterActionTalentActions.use(actor([]), 'Surge', { io })).reason, 'no-talent');
  // declaration required, nothing spent
  const miss = await EncounterActionTalentActions.use(a, 'Make a Break for It', { io });
  assert.equal(miss.reason, 'declaration-required'); assert.equal(io.spent.length, 0); assert.deepEqual(miss.missing, ['You are on or in a vehicle']);
  assert.equal((await EncounterActionTalentActions.use(a, 'Make a Break for It', { io, declared: { aboardVehicle: false } })).success, false, 'false is not a declaration');
  assert.equal((await EncounterActionTalentActions.use(a, 'Make a Break for It', { io, declared: { aboardVehicle: { value: true, source: 'gm-confirmed' } } })).success, true);
  assert.equal(io.spent[0].type, 'swift', 'certified swift cost, not the pack card MOVE');
  assert.match(io.cards[0], /Resolved at the table/); assert.match(io.cards[0], /gm-confirmed/);
  assert.equal((await EncounterActionTalentActions.use(a, 'Make a Break for It', { io, declared: { aboardVehicle: true } })).reason, 'already-used-this-encounter');
  assert.equal(io.spent.length, 1, 'refused second use spends nothing');
  assert.equal(EncounterActionTalentActions.can(a, 'Make a Break for It', io).allowed, false);
  assert.equal((await EncounterActionTalentActions.use(a, 'Surge', { io })).success, true);
  assert.equal(io.spent[1].type, 'swift');
  assert.equal((await EncounterActionTalentActions.use(a, 'Seize Object', { io, declared: { adjacentTarget: true, freeHand: true, notInPlaceOfDisarm: true } })).success, true);
  assert.equal(io.spent[2].type, 'move');
  assert.equal((await EncounterActionTalentActions.use(a, 'Weak Point', { io, declared: { targetInLineOfSight: true } })).success, true);
  // untrusted source rejected
  assert.equal((await EncounterActionTalentActions.use(actor([talentItem('Weak Point')]), 'Weak Point', { io: mkIo(), declared: { targetInLineOfSight: { value: true, source: 'verified-by-me' } } })).reason, 'declaration-required');
  // insufficient action: nothing recorded
  const io2 = mkIo({ allow: false });
  assert.equal((await EncounterActionTalentActions.use(a, 'Surge', { io: io2 })).reason, 'insufficient-action'); assert.equal(io2.used.size, 0);
  // use not recorded: action refunded
  const io3 = mkIo({ markOk: false });
  assert.equal((await EncounterActionTalentActions.use(a, 'Surge', { io: io3 })).reason, 'use-not-recorded'); assert.equal(io3.spent[0].rolled, true);
  // outside combat: no encounter, nothing recorded, never locks a later combat
  const io4 = mkIo({ inCombat: false });
  const r4 = await EncounterActionTalentActions.use(a, 'Surge', { io: io4 });
  assert.equal(r4.success, true); assert.equal(r4.encounterUseTracked, false); assert.equal(io4.used.size, 0);
  assert.equal((await EncounterActionTalentActions.use(a, 'Surge', { io: io4 })).success, true);
}

// --- Lightning Draw
{
  const a = actor([featItem('Lightning Draw')]);
  const gio = mkIo(); const attacks = [];
  const io = { rollAttack: async (ac, w, o) => { attacks.push(w.name); return { total: 20 }; } };
  assert.equal((await CombatActionFeatActions.lightningDraw(actor([]), { name: 'P' }, { io, gateIo: gio })).reason, 'no-feat');
  assert.equal((await CombatActionFeatActions.lightningDraw(a, null, { io, gateIo: gio })).reason, 'weapon-required');
  assert.equal((await CombatActionFeatActions.lightningDraw(a, { name: 'Pistol' }, { io, gateIo: gio })).reason, 'declaration-required');
  assert.equal(attacks.length, 0);
  const ok = await CombatActionFeatActions.lightningDraw(a, { name: 'Pistol' }, { io, gateIo: gio, declared: { weaponHolstered: true } });
  assert.equal(ok.success, true); assert.deepEqual(attacks, ['Pistol']); assert.equal(gio.spent.length, 1); assert.equal(gio.spent[0].type, 'standard');
  assert.equal((await CombatActionFeatActions.lightningDraw(a, { name: 'Pistol' }, { io, gateIo: gio, declared: { weaponHolstered: true } })).reason, 'already-used-this-encounter');
  assert.equal(attacks.length, 1);
  // attack cancelled -> action refunded and use returned
  const gio2 = mkIo();
  const none = await CombatActionFeatActions.lightningDraw(a, { name: 'Pistol' }, { io: { rollAttack: async () => null }, gateIo: gio2, declared: { weaponHolstered: true } });
  assert.equal(none.reason, 'attack-not-made'); assert.equal(gio2.spent[0].rolled, true); assert.equal(gio2.used.size, 0);
  assert.equal(CombatActionFeatActions.canLightningDraw(a, gio).allowed, false);
}


// --- vehicle / shield swift costs (declarations -> resolver)
{
  const none = actor([]);
  assert.equal(resolveVehicleSystemAction(none, 'recharge-shields').swiftActions, 3);
  assert.equal(resolveVehicleSystemAction(none, 'bogus'), null);
  const vse = actor([featItem('Vehicle Systems Expertise')]);
  for (const k of ['recharge-shields', 'reroute-power']) {
    const r = resolveVehicleSystemAction(vse, k);
    assert.equal(r.swiftActions, 2); assert.deepEqual({ dc: r.oncePerEncounterCheckOption.dc, s: r.oncePerEncounterCheckOption.swiftActions, k: r.oncePerEncounterCheckOption.skillKey }, { dc: 30, s: 1, k: 'mechanics' });
  }
  const mcs = actor([featItem('Mon Calamari Shipwright')]);
  const rr = resolveVehicleSystemAction(mcs, 'reroute-power');
  assert.equal(rr.swiftActions, 2); assert.equal(rr.autoSuccess.skillKey, 'mechanics');
  const rs = resolveVehicleSystemAction(mcs, 'recharge-shields');
  assert.equal(rs.swiftActions, 3, 'Shipwright does not touch Recharge Shields'); assert.equal(rs.autoSuccess, null);
  const dsm = actor([featItem('Droid Shield Mastery')]);
  const d = resolveVehicleSystemAction(dsm, 'recharge-shields');
  assert.equal(d.swiftActions, 2); assert.deepEqual({ s: d.autoSuccess.skillKey, n: d.autoSuccess.restores }, { s: 'endurance', n: 5 });
  assert.equal(resolveVehicleSystemAction(dsm, 'reroute-power').swiftActions, 3);
  // reductions are never combined
  assert.equal(resolveVehicleSystemAction(actor([featItem('Vehicle Systems Expertise'), featItem('Mon Calamari Shipwright')]), 'reroute-power').swiftActions, 2);
  assert.equal(resolveVehicleSystemAction(actor([{ ...featItem('Droid Shield Mastery'), system: { disabled: true, abilityMeta: featItem('Droid Shield Mastery').system.abilityMeta } }]), 'recharge-shields').swiftActions, 3, 'disabled feat ignored');
}
console.log('f10-encounter-action-adapters: ok');
