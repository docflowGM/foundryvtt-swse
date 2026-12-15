// EXT-8b (P5C-RATCHET-AMEND-12): the Force Point die COMMITTED by a single attack is part of its total exactly once.
// Before: rollAttack committed and spent the Force Point, then rolled `1d20 + atkBonus` without the die.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
// Deterministic Roll: the d20 is set per test; flat terms are summed.
globalThis.Roll = class { constructor(f) { this.formula = f; this.D20 = globalThis.__d20 ?? 10; }
  async evaluate() { let t = 0; for (const x of this.formula.replace(/\s+/g, '').split('+')) t += x === '1d20' ? this.D20 : Number(x);
    this.total = t; this.result = String(t); this.dice = [{ faces: 20, results: [{ result: this.D20, active: true }] }]; return this; }
  static validate() { return true; } toJSON() { return { formula: this.formula, total: this.total }; } };
const { rollAttack } = await import('/systems/foundryvtt-swse/scripts/combat/rolls/attacks.js');
const { buildVirtualUnarmedWeapon } = await import('/systems/foundryvtt-swse/scripts/engine/combat/unarmed-attack-helper.js');

const posts = [];
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');
SWSEChat.postRoll = async (o) => { posts.push(o); return { id: 'm1', getFlag() { return undefined; } }; };

const mkTx = ({ result = 4, commitOk = true } = {}) => {
  const tx = { result, committed: false, rollbackAccepted: false, commits: 0, rollbacks: 0,
    async commit() { tx.commits++; if (!commitOk) return false; tx.committed = true; return true; },
    async rollback() { tx.rollbacks++; tx.committed = false; tx.rollbackAccepted = true; return true; } };
  return tx;
};
const targetContext = { mode: 'manual', defenseType: 'reflex', defenseValue: 20, label: 'Target' };
async function attack(d20, fpTransaction = null) {
  globalThis.__d20 = d20; posts.length = 0;
  const actor = P.makeActor({}); const weapon = buildVirtualUnarmedWeapon(actor);
  const r = await rollAttack(actor, weapon, { suppressChat: false, targetContext, ...(fpTransaction ? { forcePointTransaction: fpTransaction } : {}) });
  return { r, flags: posts[0]?.flags?.['foundryvtt-swse'], flavor: posts[0]?.flavor };
}

// Baseline: no Force Point.
const base = await attack(10);
assert.equal(base.r.total, 17, 'baseline total is d20 + attack bonus (7)');
assert.equal(base.r.isHit, false, '17 misses Reflex 20');
assert.equal(base.flags.attackProvenance.forcePoint.committed, false);

// Successful commit: die added once, hit threshold crossed, outcome and message agree.
{
  const tx = mkTx({ result: 4 }); const { r, flags, flavor } = await attack(10, tx);
  assert.equal(tx.commits, 1, 'one spend, no second spend'); assert.equal(tx.rollbacks, 0);
  assert.equal(r.total, 21, 'the committed die is added to the total exactly once');
  assert.equal(r.roll.total, 21); assert.equal(r.isHit, true, 'the die crossed the Reflex 20 threshold');
  assert.equal(r.outcome.hit, true);
  assert.equal(r.atkBonus, 7, 'the attack bonus itself is unchanged; the die is a separate term');
  assert.deepEqual(flags.attackProvenance.forcePoint, { committed: true, bonus: 4, includedInTotal: true }, 'provenance describes the corrected path');
  assert.match(flavor, /Force Point \+4/, 'the card says where the extra came from');
  for (const o of r.attackRerollOptions) assert.doesNotMatch(String(o.formula), /\+ 4$/, 'rerolls start from the formula without the die');
}
// Natural d20 critical rules unchanged: nat 1 still misses and nat 20 still hits regardless of the die.
{
  const tx1 = mkTx({ result: 6 }); const one = await attack(1, tx1);
  assert.equal(one.r.total, 14); assert.equal(one.r.isHit, false, 'natural 1 misses even though the total exceeds nothing');
  const tx20 = mkTx({ result: 3 }); const twenty = await attack(20, tx20);
  assert.equal(twenty.r.total, 30); assert.equal(twenty.r.isHit, true);
  assert.equal(twenty.r.d20, 20, 'natural d20 value is the die roll, not the total');
}
// Refused commit: nothing added, nothing recorded, attack does not happen.
{
  const tx = mkTx({ commitOk: false }); const { r } = await attack(10, tx);
  assert.equal(r, null, 'a refused Force Point commit stops the attack (existing behavior)'); assert.equal(tx.commits, 1);
}
// Non-numeric die result (developer keep-all mode) adds nothing and is not recorded as used.
{
  const tx = mkTx({ result: [3, 4] }); const { r, flags } = await attack(10, tx);
  assert.equal(r.total, 17); assert.equal(flags.attackProvenance.forcePoint.committed, false);
}
// Zero die adds nothing and does not change the formula.
{ const tx = mkTx({ result: 0 }); const { r } = await attack(10, tx); assert.equal(r.roll.formula, '1d20 + 7'); }
// One validity rule shared with the provenance authority: coercible-but-not-numeric results ("4", [4], null, '', true, fractions) add NOTHING to the
// total and are not recorded as used, so the total and the provenance can never disagree.
for (const bad of ['4', [4], null, '', true, 2.5, -1]) {
  const tx = mkTx({ result: bad }); const { r, flags } = await attack(10, tx);
  assert.equal(r.total, 17, `die result ${JSON.stringify(bad)} adds nothing to the total`);
  assert.equal(r.roll.formula, '1d20 + 7', `die result ${JSON.stringify(bad)} leaves the roll formula alone`);
  assert.equal(flags.attackProvenance.forcePoint.committed, false, `die result ${JSON.stringify(bad)} is not recorded as used`);
}
console.log('ext8b-single-attack-force-point: ok');
