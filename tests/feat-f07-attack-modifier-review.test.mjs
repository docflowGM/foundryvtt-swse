// F07 (attack bonuses, penalties, conditional attack modifiers) family review: offline evidence only; nothing here is production code.
// Covers the effects the earlier batches left UNREVIEWED or flagged with a dual (pack + hook) representation:
//   Cornered hook, Bantha Rush / Improved Bantha Rush / Deft Charge, Whirlwind Attack, Skill Focus and Inborn Resilience (misfiled in F07),
// and checks the family inventory against the committed mechanical-family matrix (no hard-coded status totals, so it stays valid as other
// workers move effect statuses).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as P from './helpers/feat-v2-probes.mjs';
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
globalThis.game = { ...(globalThis.game ?? {}), combat: null };
for (const [f, fn] of [['core-attack-option', 'CoreAttackOption'], ['defense-avoidance', 'DefenseAvoidance']]) {
  (await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}-runtime-patches.js`))[`register${fn}RuntimePatches`]();
}

// ---- 1. inventory consistency against the committed family matrix -------------------------------------------------------------------
const matrix = JSON.parse(fs.readFileSync('data/audits/feat-scope/mechanical-family-matrix.json', 'utf8'));
const f07 = matrix.effects.filter((e) => e.family === 'F07');
assert.equal(new Set(f07.map((e) => e.canonicalId)).size, matrix.families.F07.feats, 'family feat count matches the matrix header');
assert.equal(f07.length, matrix.families.F07.effects, 'family effect count matches the matrix header');
const gapsDoc = fs.readFileSync('docs/audits/phase-5c-engine-contract-gaps.md', 'utf8');
for (const e of f07) {
  assert.ok(e.effectStatus, `${e.feat} ${e.effectKey}: has a status`);
  for (const g of e.gaps ?? []) assert.ok(gapsDoc.includes(`## ${g}`) || gapsDoc.includes(`### ${g}`), `${e.feat}: ${g} is a registered gap`);
  if (e.effectStatus === 'RULES_DECISION_REQUIRED') assert.ok((e.rulesQuestions ?? []).length > 0, `${e.feat}: a rules-decision effect cites its AUD-RQ question`);
  if (e.effectStatus === 'ENGINE_CONTRACT_GAP') assert.ok((e.gaps ?? []).length > 0, `${e.feat} ${e.effectKey}: an engine-gap effect cites an ECG`);
}

// ---- production-faithful hook stamping for the three registered modules involved --------------------------------------------------------
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
let current = null;
ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates) => { // test-local stub, same approach as the matrix generator
  for (const u of updates) for (const [k, v] of Object.entries(u)) {
    if (!k.startsWith('system.')) continue; const parts = k.slice(7).split('.'); let o = current.system;
    while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; }
    o[parts[0]] = JSON.parse(JSON.stringify(v));
  }
};
const callbacks = [];
globalThis.Hooks = { on: (ev, fn) => callbacks.push({ ev, fn }), once() {}, callAll() {}, call() { return true; } };
for (const f of ['core-attack-option', 'mobility-positioning-feat', 'area-explosives-feat']) {
  const file = f === 'core-attack-option' ? 'core-attack-option-normalization-hooks.js' : `${f}-normalization-hooks.js`;
  const m = await import(`/systems/foundryvtt-swse/scripts/engine/feats/${file}`); m.default();
}
async function stamped(name) {
  const rec = P.packFeat(name);
  const actor = { id: 'A', items: [], system: {}, update: async () => {}, updateEmbeddedDocuments: async () => {}, getFlag: () => undefined };
  const item = { id: 'I1', _id: 'I1', name, type: 'feat', actor, parent: actor, system: JSON.parse(JSON.stringify(rec.system)), flags: {}, getFlag() { return undefined; }, update: async () => {} };
  current = item;
  for (const c of callbacks.filter((x) => x.ev === 'createItem')) await c.fn(item, {}, undefined);
  return { id: 'f0', type: 'feat', name, system: item.system, flags: {}, packRules: rec.system.abilityMeta.rules ?? [] };
}
const actorWith = (...feats) => P.makeActor({ feats: feats.map((f) => ({ name: f.name, system: f.system, flags: f.flags })) });
const atk = (a, ctx = {}, w = P.melee()) => { const r = P.math.resolveAttackBonus(a, w, null, ctx); return Number(r?.total ?? r); };
const dmg = (a, ctx = {}, w = P.melee()) => P.math.buildDamageFormula(P.math.resolveDamageComposition(a, w, ctx));

// ---- 2. Cornered: pack ATTACK_OPTION (declared cannotWithdraw flag) is the one executor; the hook advisory is inert --------------------------------------
{
  const f = await stamped('Cornered');
  const hookRules = f.system.abilityMeta.rules.filter((r) => r.type === 'ATTACK_ADVISORY_OPTION');
  assert.equal(hookRules.length, 1, 'the registered hook stamps one ATTACK_ADVISORY_OPTION beside the pack ATTACK_OPTION');
  assert.equal(f.packRules.filter((r) => r.type === 'ATTACK_OPTION' && r.id === 'cornered').length, 1);
  const base = atk(P.makeActor({}));
  const live = actorWith(f);
  assert.equal(atk(live, {}), base, 'Cornered: nothing unless the cannot-withdraw circumstance is declared');
  assert.equal(atk(live, { cannotWithdraw: true }), base + 2, 'Cornered: +2 once when the circumstance is declared');
  assert.equal(atk(live, { selectedAdvisoryOptions: ['cornered'] }), base, 'the advisory selection adds nothing (its reader looks in abilityMeta.defenseRules, the hook writes abilityMeta.rules)');
  assert.equal(atk(live, { cannotWithdraw: true, selectedAdvisoryOptions: ['cornered'] }), base + 2, 'declared flag + advisory selection cannot double-apply');
  assert.equal(P.CombatOptionResolver.getDefenseAvoidanceAttackAdvisories(live).length, 0, 'the advisory is never offered, so it cannot claim an unapplied +2');
}

// ---- 3. Bantha Rush family and Deft Charge: declared options carry no numeric consequence; the movement/action permission is table-resolved ---------------
{
  const NUMERIC = ['attackModifier', 'attackModifierFormula', 'damageModifier', 'damageModifierFormula', 'damageExtraWeaponDice', 'defenseModifier', 'ammunitionCost', 'criticalThreatNaturalMin'];
  const br = await stamped('Bantha Rush'); const ibr = await stamped('Improved Bantha Rush'); const dc = await stamped('Deft Charge');
  const base = atk(P.makeActor({})); const baseD = dmg(P.makeActor({}));
  for (const [feat, id] of [[br, 'banthaRush'], [ibr, 'improvedBanthaRush'], [dc, 'deftCharge']]) {
    const o = feat.system.abilityMeta.rules.find((r) => r.type === 'ATTACK_OPTION' && r.id === id);
    assert.ok(o, `${feat.name}: hook option ${id} is stamped`);
    assert.deepEqual(NUMERIC.filter((k) => o[k] !== undefined), [], `${feat.name}: no numeric field`);
    const a = actorWith(feat); const sel = { [id]: true };
    assert.equal(atk(a, { combatOptions: sel, attackOptions: sel, maneuver: 'banthaRush' }), base, `${feat.name}: selecting it changes no attack number`);
    assert.equal(dmg(a, { combatOptions: sel, attackOptions: sel, maneuver: 'banthaRush' }), baseD, `${feat.name}: selecting it changes no damage number`);
  }
  // Pack reader census: push distance / action permission fields have no runtime reader (no false automation, no conflicting code).
  const readers = (needle) => { const hits = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name) && !/normalization-hooks\.js$/.test(e.name) && fs.readFileSync(p, 'utf8').includes(needle)) hits.push(p); } })('scripts'); return hits; };
  for (const needle of ['targetPushSquares', 'BANTHA_RUSH_PUSH_DISTANCE', 'ACTIONS_AFTER_CHARGE', 'chargeMovementRider']) assert.deepEqual(readers(needle), [], `${needle} has no runtime reader`);
  // Printed Improved Bantha Rush: one-half Strength modifier (rounded down) additional squares, minimum 2 squares total (certified Benefit text).
  const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities.find((i) => i.displayName === 'Improved Bantha Rush');
  assert.match(canon.certifiedPublications[0].content.canonicalRulesShape.join(' '), /one-half your Strength modifier, rounded down.*at least 2 squares/);
  const pr = P.packFeat('Improved Bantha Rush').system.abilityMeta.rules[0];
  assert.equal(pr.valueFormula, 'max(2, floor(str.mod / 2) + 1)', 'pack formula matches the printed distance (1 base square + half Strength modifier, minimum 2 total)');
  assert.equal(ibr.system.abilityMeta.rules.find((r) => r.id === 'improvedBanthaRush').targetPushSquares, 2,
    'KNOWN DIVERGENCE (unread field): the hook declares a flat 2 where print is max(2, 1 + floor(Str/2)); correcting it regenerates read-only audit artifacts (see report)');
}

// ---- 4. Whirlwind Attack: manual full-round melee Area Attack ------------------------------------------------------------------------------------------
{
  const w = await stamped('Whirlwind Attack');
  const hook = w.system.abilityMeta.rules.find((r) => r.type === 'SPECIAL_AREA_ATTACK_ACTION');
  assert.equal(hook.areaAttack.advisoryOnly, true); assert.equal(hook.areaAttack.canvasAutomation, false); assert.equal(hook.areaAttack.oneAttackRollAppliedToAllTargets, true);
  const card = P.packFeat('Whirlwind Attack').system.abilityMeta.combatActions[0];
  assert.equal(card.manualResolution, true); assert.equal(card.resolutionMode, 'manual');
  const base = atk(P.makeActor({})); assert.equal(atk(actorWith(w)), base, 'Whirlwind Attack adds no standing attack number');
  for (const needle of ['MULTI_TARGET_ATTACK_ACTION', 'onePerTarget', 'eachOpponentWithinReach']) {
    const hits = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name) && !/normalization-hooks\.js$/.test(e.name) && fs.readFileSync(p, 'utf8').includes(needle)) hits.push(p); } })('scripts');
    assert.deepEqual(hits, [], `${needle} has no runtime reader`);
  }
}

// ---- 5. Skill Focus and Inborn Resilience are not attack modifiers (misfiled in F07 by the inferred-family heuristic) ------------------------------------
for (const [name, prefix] of [['Skill Focus', 'skill.'], ['Inborn Resilience', 'defense.']]) {
  const mods = P.packFeat(name).system.abilityMeta.modifiers;
  assert.ok(mods.length > 0 && mods.every((m) => (m.targetFromSelectedChoice?.prefix ?? m.target ?? '').startsWith(prefix)), `${name}: every modifier targets ${prefix}*`);
  const f = { name, system: P.packFeat(name).system };
  assert.equal(atk(actorWith(f)), atk(P.makeActor({})), `${name}: no attack contribution`);
}
console.log('feat-f07-attack-modifier-review OK');
