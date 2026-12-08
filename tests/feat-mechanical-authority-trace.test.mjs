// Phase 5C-M1 CHARACTERIZATION pins (not rulings). They record what the code does TODAY for feats where the pack declaration and a registered
// normalization hook both reach the embedded item, so a later owner-approved fix shows up as an intentional change. Evidence level: OFFLINE_TESTED
// (real hook modules + real resolvers on shim documents); live registration / roll workflow timing is FOUNDRY_TEST_REQUIRED.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const cbs = [];
globalThis.Hooks = { on: (e, f) => cbs.push({ e, f }), once() {}, callAll() {}, call() {} };
globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'me', isGM: true }, settings: { get: () => undefined }, actors: { get: () => null, contents: [] } };
const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
let current = null;
ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates) => { for (const u of updates) for (const [k, v] of Object.entries(u)) if (k.startsWith('system.')) { const parts = k.slice(7).split('.'); let o = current.system; while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; } o[parts[0]] = JSON.parse(JSON.stringify(v)); } };
for (const f of ['area-explosives-feat-normalization-hooks.js', 'rage-feat-normalization-hooks.js', 'core-attack-option-normalization-hooks.js']) {
  const m = await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}`);
  Object.values(m).find((v) => typeof v === 'function' && /^register/.test(v.name))();
}
const pack = new Map(fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.name, r]));
async function embed(name) {
  const actor = { id: 'A', items: [], system: {} };
  const item = { id: `I-${name}`, _id: `I-${name}`, name, type: 'feat', actor, parent: actor, system: JSON.parse(JSON.stringify(pack.get(name).system)), flags: {} };
  current = item;
  for (const c of cbs.filter((x) => x.e === 'createItem')) await c.f(item, {}, 'me');
  return item;
}
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');
const { RageEngine } = await import('/systems/foundryvtt-swse/scripts/engine/species/rage-engine.js');

// 1. Extra Rage (corrected in M1B-2a, approved ruling): the hook no longer appends a second RAGE_USES_BONUS to the pack rule and RageEngine counts one
//    contribution per item instance. Was: two rules summed => 3. Full lifecycle in tests/feat-m1b-extra-rage.test.mjs.
{
  const item = await embed('Extra Rage');
  const rules = item.system.abilityMeta.rules.filter((r) => r.type === 'RAGE_USES_BONUS');
  assert.equal(rules.length, 1, 'embedded Extra Rage carries the single pack RAGE_USES_BONUS rule');
  const wookiee = { id: 'R', type: 'character', items: [item], system: { details: { species: 'Wookiee' } }, flags: {} };
  assert.equal(RageEngine.getRageUsesPerDay(wookiee), 2, 'base 1 + one selection of Extra Rage = 2');
}
// 2. Controlled Rage: first matching rule wins in getRageActionMode, so the pack's free-action rule is read and the hook's swift rule is dormant.
{
  const item = await embed('Controlled Rage');
  const rules = item.system.abilityMeta.rules.filter((r) => r.type === 'RAGE_ACTION_MODE');
  assert.deepEqual(rules.map((r) => r.activation), ['free', 'swift']);
  assert.equal(RageEngine.getRageActionMode({ items: [item] }).activation, 'free');
}
// 3. Targeted Area: embedded copy carries two ATTACK_OPTION rules with one id; the resolver dedupes by option id (pack rule first => damageModifier 5 applies to the roll total for ALL targets);
//    DamagePacketRules separately adds +5 to the selected target, but nothing in scripts/ or templates/ produces the selected-target id, so the second path is currently unreachable.
{
  const item = await embed('Targeted Area');
  assert.equal(item.system.abilityMeta.rules.filter((r) => r.id === 'targetedArea').length, 2);
  const actor = { id: 'A', type: 'character', items: [item], system: { level: 6, bab: 6 } };
  const weapon = { id: 'W', name: 'Grenade', type: 'weapon', system: { damage: '4d6', range: 'thrown', areaAttack: true, proficient: true } };
  const ctx = { combatOptions: { targetedArea: true }, attackOptions: { targetedArea: true }, areaAttack: true, isArea: true };
  const opts = CombatOptionResolver.getAvailableAttackOptions(actor, weapon, ctx).filter((o) => o.id === 'targetedArea');
  assert.equal(opts.length, 1, 'resolver dedupes by option id');
  assert.equal(CombatOptionResolver.collectAttackModifiers(actor, weapon, ctx).damageBonus, 5);
  const producers = ['targetedAreaTargetId', 'targetedAreaSelectedTargetId', 'selectedTargetedAreaTargetId', 'selectedAreaTargetId', 'targetedAreaSelection'];
  const hits = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (/\.(js|hbs|html)$/.test(e.name) && p !== 'scripts/engine/combat/damage-packet-rules.js' && producers.some((s) => fs.readFileSync(p, 'utf8').includes(s))) hits.push(p); } })('scripts');
  assert.deepEqual(hits, [], 'no producer of the selected-target id exists outside damage-packet-rules.js');
}
// 4. Power Attack: pack rule says max 5 and the resolver clamps the slider to min(BAB, rule max). Printed rule (Core Rulebook p.87) caps the number at BAB only.
{
  const item = await embed('Power Attack');
  const rule = item.system.abilityMeta.rules.find((r) => r.option === 'powerAttack' || r.id === 'powerAttack');
  const actor = { id: 'P', type: 'character', items: [item], system: { level: 12, bab: 12, baseAttackBonus: 12 } };
  const weapon = { id: 'S', name: 'Sword', type: 'weapon', system: { damage: '2d8', weaponType: 'melee', range: 'melee' } };
  const opt = CombatOptionResolver.getAvailableAttackOptions(actor, weapon, {}).find((o) => o.id === 'powerAttack');
  assert.equal(Number(rule.max ?? rule.maximum ?? 5), 5);
  assert.equal(opt?.max, 5, 'BAB 12 character is offered a slider capped at 5 (printed rule: up to BAB) -- owner approval needed before changing');
}
// 5. Melee Defense: pack max 5 is the printed cap; the core-attack-option hook (max 99) is skipped when the pack rule already exists, so the production-faithful embedded copy keeps 5.
{
  const item = await embed('Melee Defense');
  const r = item.system.abilityMeta.rules.filter((x) => (x.option ?? x.id) === 'meleeDefense');
  assert.equal(r.length, 1);
  assert.equal(r[0].max ?? 5, 5);
}
console.log('feat mechanical authority trace pins ok');
