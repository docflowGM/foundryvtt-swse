// EXT-8 review fixes (P5C-RATCHET-AMEND-09): provenance trusts only a real die result, and a button-selected reroll rule that no longer
// resolves to an actual actor entitlement is refused (never treated as a legacy rule).
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
globalThis.HTMLElement = globalThis.HTMLElement || class {};
const P = await import('/systems/foundryvtt-swse/scripts/engine/attack-provenance/attack-provenance.js');
const { MetaResourceFeatResolver: M } = await import('/systems/foundryvtt-swse/scripts/engine/feats/meta-resource-feat-resolver.js');
const { SWSEChat } = await import('/systems/foundryvtt-swse/scripts/chat/swse-chat.js');

const weapon = { id: 'W1', uuid: 'Actor.A1.Item.W1', name: 'Pistol' };
const feat = { id: 'F1', type: 'feat', name: 'Reroller', system: { abilityMeta: { attackRerolls: [{ id: 'r1', cost: 'none', outcome: 'keepBetter' }, { id: 'r2', cost: 'none', outcome: 'keepSecond' }] } } };
const actor = { id: 'A1', uuid: 'Actor.A1', type: 'character', isOwner: true, system: { forcePoints: { value: 0 } }, items: Object.assign([feat], { get: (id) => (id === 'W1' ? weapon : undefined) }), getRollData: () => ({}) };
weapon.parent = actor;

// 1. A committed transaction only counts with a real die result; nothing is coerced (Number(null) === 0).
const build = (result) => P.buildAttackProvenance({ actor, weapon, forcePointTransaction: { committed: true, rollbackAccepted: false, result } }).forcePoint;
for (const bad of [null, undefined, '', ' ', '4', [4], [], true, false, 0, -3, 2.5, NaN, Infinity, {}]) {
  assert.deepEqual(build(bad), { committed: false, bonus: 0, includedInTotal: false }, `result ${JSON.stringify(bad)} is not a die result`);
}
assert.deepEqual(build(4), { committed: true, bonus: 4, includedInTotal: false }, 'a positive integer die result is recorded');
// 2. Stored shape is verified with the same strictness.
const good = P.buildAttackProvenance({ actor, weapon, forcePointTransaction: { committed: true, result: 4 } });
assert.ok(P.verifyAttackProvenance(good, actor));
for (const bad of [null, '', '4', [4], true, 0, 2.5]) assert.equal(P.verifyAttackProvenance({ ...good, forcePoint: { committed: true, bonus: bad, includedInTotal: false } }, actor), null, `stored committed bonus ${JSON.stringify(bad)} rejected`);
for (const bad of [null, '', 4]) assert.equal(P.verifyAttackProvenance({ ...good, forcePoint: { committed: false, bonus: bad, includedInTotal: false } }, actor), null, `uncommitted record must carry bonus 0, not ${JSON.stringify(bad)}`);
assert.ok(P.verifyAttackProvenance({ ...good, forcePoint: { committed: false, bonus: 0, includedInTotal: false } }, actor));

// 3. Real handlers: a selection that does not resolve to an actor entitlement fails before any roll, spend or post.
const posted = []; SWSEChat.postHTML = async (o) => { posted.push(o); return { id: 'M' }; };
globalThis.ChatMessage = globalThis.ChatMessage || {}; globalThis.ChatMessage.getSpeaker = () => ({});
const warnings = []; globalThis.ui = { notifications: { warn: (m) => warnings.push(m), error() {} } };
globalThis.game = { actors: { get: () => actor }, settings: { get: () => null }, user: { isGM: false } };
const rolls = []; globalThis.SWSE = { RollEngine: { safeRoll: async (f) => { rolls.push(f); return { total: 25, formula: f, dice: [{ results: [{ result: 15 }] }], toJSON() { return { total: 25 }; } }; } } };
const btn = (over) => Object.assign(new globalThis.HTMLElement(), { disabled: false, innerHTML: '', dataset: { actorId: 'A1', attackInstanceId: 'S-0', expectedRevision: '1', ruleId: 'r1', sourceId: 'F1', sourceName: 'Reroller', weaponId: 'W1', cost: 'none', outcome: 'keepBetter', formula: '1d20 + 7', originalNaturalD20: '10', targetDefense: '20', ...over } });
const single = { id: 'MSG', rolls: [{ total: 12 }], flags: { 'foundryvtt-swse': {} }, getFlag: () => undefined, update: async () => {} };
const fullMsg = () => ({ id: 'MSG', flags: { 'foundryvtt-swse': { fullAttack: true, attacks: [{ attackInstanceId: 'S-0', activeRevision: 1, weaponId: 'W1', revisions: [{ revision: 1, authoritative: true, rollResult: { naturalD20: 10, total: 12, formula: '1d20 + 7' }, outcome: { targetDefense: 20 } }] }] } }, getFlag(s, k) { return this.flags[s]?.[k]; }, async update() { return this; } });
const gone = { ruleId: 'removed-rule', sourceId: 'GONE' };
for (const [label, run] of [['single', () => M.resolveAttackRerollButton(btn(gone), { message: single })], ['full', () => M.resolveFullAttackRerollButton(btn(gone), { message: fullMsg() })]]) {
  rolls.length = 0; posted.length = 0;
  assert.equal(await run(), null, `${label}: unresolvable rule refused`);
  assert.equal(rolls.length, 0, `${label}: nothing rolled`); assert.equal(posted.length, 0, `${label}: nothing posted`);
}
// Positive control: the same actor's real rule still works (legacy rules that resolve are preserved).
rolls.length = 0; posted.length = 0;
await M.resolveAttackRerollButton(btn({}), { message: single });
assert.equal(rolls.length, 1, 'a rule that resolves proceeds'); assert.equal(posted.length, 1);
// 4. Rule identity: a stale/forged ruleId with a VALID sourceId must not resolve to a sibling rule of the same feat (two-rule feat).
const stale = { ruleId: 'removed-r3', sourceId: 'F1' };
for (const [label, run] of [['single', () => M.resolveAttackRerollButton(btn(stale), { message: single })], ['full', () => M.resolveFullAttackRerollButton(btn(stale), { message: fullMsg() })]]) {
  rolls.length = 0; posted.length = 0; warnings.length = 0;
  assert.equal(await run(), null, `${label}: stale ruleId with a valid sourceId is refused`);
  assert.equal(rolls.length, 0, `${label}: nothing rolled`); assert.equal(posted.length, 0, `${label}: nothing posted`);
}
assert.equal(M.findAttackRerollRule(actor, weapon, { ...stale }), null, 'selector does not fall back to the source id when a ruleId is present');
assert.equal((await M.claimAttackReroll(actor, weapon, { ruleId: 'removed-r3', sourceId: 'F1', oncePer: 'encounter' })).ok, false, 'claim refuses a stale ruleId');
// Exact ids still resolve, each to its OWN rule (cost/outcome come from that rule, not a sibling).
assert.equal(M.findAttackRerollRule(actor, weapon, { ruleId: 'r1', sourceId: 'F1' }).outcome, 'keepBetter');
assert.equal(M.findAttackRerollRule(actor, weapon, { ruleId: 'r2', sourceId: 'F1' }).outcome, 'keepSecond');
assert.equal((await M.claimAttackReroll(actor, weapon, { ruleId: 'r2', sourceId: 'F1' })).ok, true);
// Legacy compatibility (documented): a button with NO ruleId at all still resolves by its source id.
assert.ok(M.findAttackRerollRule(actor, weapon, { sourceId: 'F1' }), 'legacy button without a ruleId resolves by source');
assert.equal(M.findAttackRerollRule(actor, weapon, { sourceId: '' }), null, 'neither id: nothing resolves');
// Positive controls through the real handlers.
rolls.length = 0; posted.length = 0;
await M.resolveAttackRerollButton(btn({ ruleId: 'r2' }), { message: single });
assert.equal(rolls.length, 1, 'exact ruleId r2 proceeds'); assert.equal(posted.length, 1);
console.log('ext8-provenance-fail-closed: ok');
