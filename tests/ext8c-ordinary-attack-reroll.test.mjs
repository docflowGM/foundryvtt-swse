// EXT-8c (P5C-RATCHET-AMEND-13): ordinary attack rerolls and a previously committed Force Point die (owner ruling 2026-12-14, PR #1214 comment).
// Ordinary reroll = new d20 + ordinary modifiers, WITHOUT the original die; keepBetter compares the complete original total (with die);
// keepSecond takes the new total; only an explicit reuse rule carries the verified original die, exactly once.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.HTMLElement = globalThis.HTMLElement || class {};
const P = await import('/systems/foundryvtt-swse/scripts/engine/attack-provenance/attack-provenance.js');
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');

const posted = [];
SWSEChat.postHTML = async (o) => { posted.push(o); return { id: `M${posted.length}` }; };
globalThis.ChatMessage = globalThis.ChatMessage || {}; globalThis.ChatMessage.getSpeaker = () => ({});
globalThis.ui = { notifications: { warn() {}, error() {} } };

const weapon = { id: 'W1', uuid: 'Actor.A1.Item.W1', name: 'Pistol' };
const rule = (o) => ({ id: 'r1', outcome: 'keepBetter', cost: 'none', ...o });
const mkActor = (r) => {
  const items = new Map([['W1', weapon]]);
  const feat = { id: 'F1', type: 'feat', name: 'Reroller', system: { abilityMeta: { attackRerolls: [r] } } };
  const a = { id: 'A1', uuid: 'Actor.A1', type: 'character', isOwner: true, system: { forcePoints: { value: 0 } }, items: Object.assign([feat], { get: (id) => items.get(id) }), getRollData: () => ({}) };
  weapon.parent = a; return a;
};
const rolled = (d20, total) => ({ total, formula: '1d20 + 7', dice: [{ results: [{ result: d20 }] }], toJSON() { return { total }; } });
const btn = (actor, over = {}) => Object.assign(new globalThis.HTMLElement(), { disabled: false, innerHTML: '', dataset: { actorId: actor.id, ruleId: 'r1', sourceId: 'F1', sourceName: 'Reroller', weaponId: 'W1', cost: 'none', outcome: 'keepBetter', formula: '1d20 + 7', originalTotal: '999', originalNaturalD20: '10', targetDefense: '20', ...over } });

async function single({ r = rule(), noRecorded = false, original = 21, fp = { committed: true, bonus: 4 }, rerollTotal, rerollD20 = 15, dataset }) {
  const actor = mkActor(r);
  globalThis.game = { actors: { get: () => actor }, settings: { get: () => null }, user: { isGM: false } };
  const formulas = [];
  globalThis.SWSE = { RollEngine: { safeRoll: async (f) => { formulas.push(f); return rolled(rerollD20, rerollTotal); } } };
  const prov = P.buildAttackProvenance({ actor, weapon, forcePointTransaction: fp.committed ? { committed: true, rollbackAccepted: false, result: fp.bonus } : null, forcePointIncludedInTotal: true });
  const message = { id: 'MSG', rolls: noRecorded === 'null' ? [{ total: null }] : noRecorded ? [] : [{ total: original }], flags: { 'foundryvtt-swse': { attackProvenance: prov } }, getFlag: () => undefined, update: async () => {} };
  posted.length = 0;
  await M.resolveAttackRerollButton(btn(actor, dataset), { message });
  return { formulas, flags: posted[0]?.flags?.['foundryvtt-swse'] };
}

// 1. Ordinary keepBetter: complete original total (includes the die) vs the new ordinary total (no die).
{
  const a = await single({ original: 21, rerollTotal: 19 }); // 21 = 17 + FP 4 ; reroll 19 -> keep original
  assert.equal(a.flags.originalTotal, 21); assert.equal(a.flags.finalTotal, 21, 'original (with die) kept over a lower ordinary reroll');
  assert.deepEqual(a.formulas, ['1d20 + 7'], 'the reroll formula never carries the original die');
  const b = await single({ original: 21, rerollTotal: 24 });
  assert.equal(b.flags.finalTotal, 24, 'higher ordinary reroll is kept');
}
// 2. The original total is the TRUSTED recorded total, never the button claim (button says 999).
{
  const a = await single({ original: 21, rerollTotal: 19 });
  assert.equal(a.flags.originalTotal, 21, 'a forged data-original-total cannot change the comparison');
}
// 3. keepSecond takes the new ordinary total even when lower; the die is not carried.
{
  const s = await single({ r: rule({ outcome: 'keepSecond' }), original: 30, rerollTotal: 12, dataset: { outcome: 'keepSecond' } });
  assert.equal(s.flags.finalTotal, 12);
}
// 4. Explicit reuse carries the verified die exactly once; it is not carried when the rule does not authorize it.
{
  const reuse = rule({ requires: ['attackUsedForcePoint'], reusesForcePoint: true });
  const hi = await single({ r: reuse, original: 21, rerollTotal: 19 }); // base 17 vs 19 -> reroll kept, die once: 23
  assert.equal(hi.flags.finalTotal, 23); assert.equal(hi.flags.forcePointReused, true);
  const lo = await single({ r: reuse, original: 21, rerollTotal: 12 }); // base 17 vs 12 -> original kept, die once: 21
  assert.equal(lo.flags.finalTotal, 21);
  const ord = await single({ original: 21, rerollTotal: 19 });
  assert.equal(ord.flags.forcePointReused, false, 'an ordinary reroll does not reuse the die');
  assert.equal(ord.flags.finalTotal, 21, 'ordinary: 21 (with die) vs 19 -> 21, not 23');
}
// 5. Untrusted provenance fails closed for reuse rules: no committed die on the attack, nothing is posted.
{
  const reuse = rule({ requires: ['attackUsedForcePoint'], reusesForcePoint: true });
  const none = await single({ r: reuse, original: 17, fp: { committed: false }, rerollTotal: 25 });
  assert.equal(none.flags, undefined, 'attack that never committed a Force Point cannot reuse one');
}
// 6. Equal totals: owner ruling 2026-12-14 (AUD-RQ-EEW-007) - keep the reroll; the natural d20 of the KEPT roll drives auto hit/miss and crits.
{
  // original natural 16 + Force Point 4 = 20 ties a new natural 20 (total 20, no die): the reroll wins, so its natural 20 is used.
  const hi = await single({ original: 20, rerollTotal: 20, rerollD20: 20, dataset: { originalNaturalD20: '16', targetDefense: '30' } });
  assert.equal(hi.flags.finalTotal, 20);
  assert.equal(hi.flags.attackOutcome.hit, true, 'the kept natural 20 is an automatic hit even against Reflex 30');
  assert.equal(hi.flags.attackOutcome.critical, true);
  // original natural 8 + Force Point 4 = 12 ties a new natural 1: the reroll wins, so the natural 1 is an automatic miss despite 12 >= 10.
  const lo = await single({ original: 12, rerollTotal: 12, rerollD20: 1, dataset: { originalNaturalD20: '8', targetDefense: '10' } });
  assert.equal(lo.flags.finalTotal, 12);
  assert.equal(lo.flags.attackOutcome.hit, false, 'the kept natural 1 is an automatic miss');
  // strictly higher / lower still follow the totals
  const orig = await single({ original: 22, rerollTotal: 20, rerollD20: 20, dataset: { originalNaturalD20: '18', targetDefense: '30' } });
  assert.equal(orig.flags.finalTotal, 22); assert.notEqual(orig.flags.attackOutcome.critical, true, 'original kept: its natural d20 (18) is used');
  // keepSecond is the reroll regardless of total
  const ks = await single({ r: rule({ outcome: 'keepSecond' }), original: 20, rerollTotal: 20, rerollD20: 1, dataset: { outcome: 'keepSecond', originalNaturalD20: '16', targetDefense: '10' } });
  assert.equal(ks.flags.attackOutcome.hit, false);
}
// 6a. Explicit reuse tie: base totals (die removed) equal -> the reroll is selected, its natural d20 is used, and the die is applied once.
{
  const reuse = rule({ requires: ['attackUsedForcePoint'], reusesForcePoint: true });
  const t = await single({ r: reuse, original: 21, rerollTotal: 17, rerollD20: 20, dataset: { originalNaturalD20: '10', targetDefense: '30' } }); // base 17 vs 17
  assert.equal(t.flags.finalTotal, 21, 'tie on base totals: reroll 17 + die 4, once');
  assert.equal(t.flags.attackOutcome.hit, true, 'the reroll natural 20 is the selected roll');
}
// 6b. No recorded original total: fail closed, nothing rolled or posted, even though the button still carries a claim (999).
{
  const x = await single({ noRecorded: true, original: 0, rerollTotal: 30 });
  assert.equal(x.flags, undefined); assert.equal(x.formulas.length, 0, 'nothing is rolled without a recorded total');
  const n = await single({ noRecorded: 'null', original: 0, rerollTotal: 30 });
  assert.equal(n.flags, undefined, 'a null recorded total is not coerced to 0'); assert.equal(n.formulas.length, 0);
}
// 7. Source wiring: the full-attack entry stores the formula a reroll starts from, never the rolled formula carrying the die.
{
  const fx = fs.readFileSync(new URL('../scripts/engine/combat/full-attack-executor.js', import.meta.url), 'utf8');
  assert.match(fx, /formula: res\.rerollFormula \?\? res\.roll\?\.formula \?\? null/);
  const at = fs.readFileSync(new URL('../scripts/combat/rolls/attacks.js', import.meta.url), 'utf8');
  assert.match(at, /attackProvenance,\n    rerollFormula: rollFormula,/);
}
{
  const src = fs.readFileSync(new URL('../scripts/engine/feats/meta-resource-feat-resolver.js', import.meta.url), 'utf8');
  assert.match(src, /const recordedTotal = recordedTotalOrNaN\(message\?\.rolls\?\.\[0\]\?\.total\)/, 'single path: recorded original total');
  assert.match(src, /const recordedRevisionTotal = recordedTotalOrNaN\(activeRevision\?\.rollResult\?\.total\)/, 'full path: recorded revision total only');
  assert.doesNotMatch(src, /button\.dataset\.originalTotal/, 'no handler trusts the button-supplied total');
}
console.log('ext8c-ordinary-attack-reroll: ok');
