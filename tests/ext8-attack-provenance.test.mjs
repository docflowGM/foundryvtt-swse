// EXT-8 (P5C-RATCHET-AMEND-09): committed attack-result provenance, shared fail-closed weapon resolution, and Force Point reuse on rerolls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const P = await import('/systems/foundryvtt-swse/scripts/engine/attack-provenance/attack-provenance.js');
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');

const actor = { id: 'A1', uuid: 'Actor.A1', type: 'character', items: new Map() };
const owned = { id: 'W1', uuid: 'Actor.A1.Item.W1', name: 'Pistol', parent: actor };
actor.items.set('W1', owned);
const vehicle = { id: 'V1', uuid: 'Actor.V1', type: 'vehicle' };
const mounted = { id: 'M1', uuid: 'Actor.V1.Item.M1', name: 'Turbolaser', parent: vehicle };
const tx = (o = {}) => ({ committed: true, rollbackAccepted: false, result: 4, ...o });

// 1. Projection: versioned, serializable, never the transaction; committed result only when this attack committed it.
{
  const p = P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx(), forcePointIncludedInTotal: false });
  assert.equal(p.version, 1); assert.deepEqual(p.forcePoint, { committed: true, bonus: 4, includedInTotal: false });
  assert.doesNotThrow(() => JSON.stringify(p)); assert.equal(JSON.stringify(p).includes('commit('), false);
  assert.deepEqual(P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx({ committed: false }) }).forcePoint, { committed: false, bonus: 0, includedInTotal: false }, 'uncommitted spend is not recorded as used');
  assert.equal(P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx({ rollbackAccepted: true }) }).forcePoint.committed, false, 'rolled-back spend is not recorded');
  assert.equal(P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx({ result: [3, 4] }) }).forcePoint.committed, false, 'non-numeric die result is not recorded');
  assert.equal(P.buildAttackProvenance({ actor, weapon: owned }).forcePoint.committed, false);
  assert.equal(P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx(), forcePointIncludedInTotal: true }).forcePoint.includedInTotal, true);
}
// 2. Weapon descriptors and fail-closed resolution for every kind.
{
  const po = P.buildAttackProvenance({ actor, weapon: owned });
  assert.equal(po.weapon.kind, 'owned'); assert.equal(P.resolveAttackWeapon(po, actor), owned);
  const pv = P.buildAttackProvenance({ actor, weapon: mounted });
  assert.equal(pv.weapon.kind, 'vehicle');
  assert.equal(P.resolveAttackWeapon(pv, actor, { fromUuidSync: (u) => (u === mounted.uuid ? mounted : null) }), mounted, 'vehicle-mounted weapon resolves by verified uuid');
  assert.equal(P.resolveAttackWeapon(pv, actor, { fromUuidSync: () => null }), null, 'unresolvable uuid fails closed');
  assert.equal(P.resolveAttackWeapon(pv, actor, { fromUuidSync: () => ({ ...mounted, parent: { id: 'V2', type: 'vehicle' } }) }), null, 'wrong owner fails closed');
  assert.equal(P.resolveAttackWeapon(pv, actor, { fromUuidSync: () => ({ ...mounted, id: 'OTHER' }) }), null, 'wrong item id fails closed');
  assert.equal(P.resolveAttackWeapon(pv, { id: 'A2', items: new Map() }, { fromUuidSync: () => mounted }), null, 'another actor cannot use this provenance');
  const virt = { id: 'swse-virtual-unarmed', name: 'Unarmed Strike' };
  const pu = P.buildAttackProvenance({ actor, weapon: virt, isGenuineVirtualUnarmed: (a, w) => a === actor && w === virt });
  assert.equal(pu.weapon.kind, 'virtual-unarmed');
  assert.equal(P.resolveAttackWeapon(pu, actor, { buildVirtualUnarmedWeapon: () => virt }), virt);
  assert.equal(P.resolveAttackWeapon(pu, actor, { buildVirtualUnarmedWeapon: () => ({ id: 'other' }) }), null, 'identity mismatch fails closed');
  assert.equal(P.buildAttackProvenance({ actor, weapon: { id: 'x', name: 'forged' } }).weapon, null, 'an unidentifiable weapon is recorded as null');
  assert.equal(P.resolveAttackWeapon(P.buildAttackProvenance({ actor, weapon: { id: 'x' } }), actor), null);
  assert.equal(P.resolveAttackWeapon({ ...po, weapon: { ...po.weapon, kind: 'borrowed' } }, actor), null, 'unknown kind fails closed');
  const stolen = { ...po, weapon: { ...po.weapon, id: 'NOPE' } };
  assert.equal(P.resolveAttackWeapon(stolen, actor), null);
}
// 3. Verification: version, actor binding and shape.
{
  const p = P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx() });
  assert.ok(P.verifyAttackProvenance(p, actor));
  assert.equal(P.verifyAttackProvenance({ ...p, version: 2 }, actor), null);
  assert.equal(P.verifyAttackProvenance(p, { id: 'A2' }), null, 'bound to the attacking actor');
  assert.equal(P.verifyAttackProvenance({ ...p, forcePoint: { committed: 'yes', bonus: 4, includedInTotal: false } }, actor), null);
  assert.equal(P.verifyAttackProvenance(null, actor), null);
  assert.ok(P.readAttackProvenance({ flags: { 'foundryvtt-swse': { attackProvenance: p } } }, actor));
  assert.equal(P.readAttackProvenance({ flags: { 'foundryvtt-swse': {} } }, actor), null);
}
// 4. Gate: requiring rules are fail-closed; legacy rules are untouched.
{
  const need = { rule: { requires: ['attackUsedForcePoint'], reusesForcePoint: true }, outcome: 'keepBetter' };
  const legacy = { rule: {}, outcome: 'keepBetter' };
  const withFp = P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx() });
  const noFp = P.buildAttackProvenance({ actor, weapon: owned });
  assert.equal(M.gateAttackRerollProvenance(legacy, null, null, NaN).legacy, true, 'legacy rules keep today\'s behavior');
  assert.equal(M.gateAttackRerollProvenance(need, null, owned, 20).ok, false, 'no verified provenance');
  assert.equal(M.gateAttackRerollProvenance(need, withFp, null, 20).ok, false, 'unverified weapon');
  assert.equal(M.gateAttackRerollProvenance(need, noFp, owned, 20).ok, false, 'attack did not use a Force Point');
  assert.equal(M.gateAttackRerollProvenance(need, withFp, owned, NaN).ok, false, 'no trusted original total');
  const g = M.gateAttackRerollProvenance(need, withFp, owned, 20);
  assert.deepEqual([g.ok, g.reuse, g.bonus, g.includedInTotal, g.originalTotal], [true, true, 4, false, 20]);
}
// 5. Force Point die applied exactly once to the selected result (both total conventions).
{
  const c = (o) => M.combineReusedForcePoint({ outcome: 'keepBetter', bonus: 4, ...o });
  // die NOT in the original total (single-attack path): original 15, reroll 12 -> 15 + 4
  assert.deepEqual(c({ originalTotal: 15, rerollTotal: 12, includedInTotal: false }), { finalTotal: 19, usedNew: false });
  assert.deepEqual(c({ originalTotal: 15, rerollTotal: 18, includedInTotal: false }), { finalTotal: 22, usedNew: true });
  // die already in the original total (autofire path): original 19 (=15+4), reroll 12 -> still 19, not 23
  assert.deepEqual(c({ originalTotal: 19, rerollTotal: 12, includedInTotal: true }), { finalTotal: 19, usedNew: false });
  assert.deepEqual(c({ originalTotal: 19, rerollTotal: 18, includedInTotal: true }), { finalTotal: 22, usedNew: true });
  assert.deepEqual(M.combineReusedForcePoint({ outcome: 'keepSecond', originalTotal: 30, rerollTotal: 5, bonus: 4, includedInTotal: false }), { finalTotal: 9, usedNew: true });
}
// 6. Offering: requiring rules are offered only on an attack that committed a Force Point, and need no second Force Point.
{
  const feat = (rule) => ({ id: 'F1', type: 'feat', name: 'Test Reroll', system: { abilityMeta: { attackRerolls: [rule] } } });
  const mk = (fp) => ({ id: 'A1', type: 'character', system: { forcePoints: { value: fp } }, items: [feat({ id: 'r1', requires: ['attackUsedForcePoint'], reusesForcePoint: true, outcome: 'keepBetter' })] });
  const roll = { total: 15, formula: '1d20+5', dice: [{ results: [{ result: 10 }] }] };
  const prov = P.buildAttackProvenance({ actor, weapon: owned, forcePointTransaction: tx() });
  const a0 = mk(0);
  assert.equal(M.buildAttackRerollChatOptions(a0, owned, roll, { attackProvenance: P.buildAttackProvenance({ actor, weapon: owned }) }).length, 0, 'no committed Force Point on the attack: not offered');
  const offered = M.buildAttackRerollChatOptions(a0, owned, roll, { attackProvenance: prov });
  assert.equal(offered.length, 1); assert.equal(offered[0].canUse, true, 'reusing the original die needs no Force Point now');
}
// 7. Source wiring: every attack authority persists provenance; the dataset is not the authority for gated rerolls.
{
  const attacks = fs.readFileSync(new URL('../scripts/combat/rolls/attacks.js', import.meta.url), 'utf8');
  assert.match(attacks, /attackProvenance,\n      attackRerollOptions/, 'single attack message flags');
  assert.match(attacks, /forcePointTransaction: fpCommitted \? fpTx : null/, 'only a Force Point THIS call committed is recorded');
  const enh = fs.readFileSync(new URL('../scripts/combat/rolls/enhanced-rolls.js', import.meta.url), 'utf8');
  assert.match(enh, /attackRoll: true, weaponId: weapon\.id, attackRerollOptions,[\s\S]{0,200}attackProvenance/, 'autofire/burst message flags');
  const fx = fs.readFileSync(new URL('../scripts/engine/combat/full-attack-executor.js', import.meta.url), 'utf8');
  assert.match(fx, /attackProvenance: res\.attackProvenance/, 'full-attack entries');
  const ms = fs.readFileSync(new URL('../scripts/engine/combat/full-attack-message-state.js', import.meta.url), 'utf8');
  assert.match(ms, /forcePointReused: revisionData\.forcePointReused === true/);
  for (const f of [attacks, enh]) assert.doesNotMatch(f, /fpTx\s*[,}]\s*\n?\s*attackProvenance|attackProvenance:\s*fpTx/, 'the transaction object is never serialized');
}
// 8. Consumer wiring (both reroll handlers): trusted weapon, gate, no new spend when reusing, tamper refusal.
{
  const src = fs.readFileSync(new URL('../scripts/engine/feats/meta-resource-feat-resolver.js', import.meta.url), 'utf8');
  for (const fn of ['static async resolveAttackRerollButton', 'static async resolveFullAttackRerollButton']) {
    const start = src.indexOf(fn); const body = src.slice(start, src.indexOf('\n  static ', start + 10));
    assert.match(body, /resolveAttackWeapon\(provenance, actor\)/, `${fn}: weapon from verified provenance`);
    assert.match(body, /gateAttackRerollProvenance\(/, `${fn}: provenance gate`);
    assert.match(body, /const cost = gate\.reuse \? 'none'/, `${fn}: reusing the original die spends no Force Point`);
  }
  const full = src.slice(src.indexOf('static async resolveFullAttackRerollButton'));
  assert.match(full, /does not match the actor's rule/, 'edited button refused');
  assert.match(full, /scoredTotal = finalTotal \+ reuseBonus/, 'die applied once to the selected result');
  assert.match(full, /already been reused/, 'one reuse per attack');
}
console.log('ext8-attack-provenance: ok');
