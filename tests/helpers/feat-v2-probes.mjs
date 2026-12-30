// EVIDENCE HELPER (Phase 5C-M1A): executes the REAL attack/damage resolvers against actors carrying the REAL shipped pack feat
// record and reports the delta the feat produces. Nothing here is production code and nothing under scripts/ may import it.
import fs from 'node:fs';
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const math = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-roll-math.js');
const { CombatOptionResolver } = await import('/systems/foundryvtt-swse/scripts/engine/combat/combat-option-resolver.js');

const root = new URL('../../', import.meta.url).pathname;
const PACK = fs.readFileSync(`${root}packs/feats.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
export const packFeat = (name, nth = 0) => JSON.parse(JSON.stringify(PACK.filter((d) => d.name === name)[nth]));

const items = (arr) => { const a = [...arr]; a.get = (id) => a.find((i) => i.id === id); return a; };
const ab = (m) => ({ base: 10 + m * 2, racial: 0, enhancement: 0, temp: 0 });
export function makeActor({ bab = 5, str = 2, dex = 2, feats = [] } = {}) {
  return {
    id: 'probe', type: 'character', flags: {}, system: { size: 'medium', bab, attributes: { str: ab(str), dex: ab(dex), con: ab(0), int: ab(0), wis: ab(0), cha: ab(0) }, abilities: {} },
    items: items(feats.map((f, i) => ({ id: `f${i}`, type: 'feat', name: f.name, system: f.system, flags: f.flags ?? {} }))), effects: [], getFlag() { return undefined; }
  };
}
export const ranged = (o = {}) => ({ id: 'w-r', name: 'Blaster Pistol', type: 'weapon', system: { weaponCategory: 'ranged', proficiency: 'pistols', damage: '3d6', ...o } });
export const melee = (o = {}) => ({ id: 'w-m', name: 'Vibro Axe', type: 'weapon', system: { weaponCategory: 'melee', proficiency: 'simple', damage: '2d6', ...o } });
const num = (r) => (typeof r === 'number' ? r : Number(r?.total ?? r?.value ?? r?.bonus ?? NaN));
export function attackDelta(featName, weapon, ctx = {}, actorOpts = {}, featMut = null) {
  const feat = packFeat(featName); if (featMut) featMut(feat);
  const base = num(math.resolveAttackBonus(makeActor(actorOpts), weapon, null, ctx));
  const withF = num(math.resolveAttackBonus(makeActor({ ...actorOpts, feats: [feat] }), weapon, null, ctx));
  return { base, withFeat: withF, delta: withF - base };
}
export function damageDelta(featName, weapon, ctx = {}, actorOpts = {}, featMut = null) {
  const feat = packFeat(featName); if (featMut) featMut(feat);
  const base = num(math.resolveDamageBonus(makeActor(actorOpts), weapon, ctx));
  const withF = num(math.resolveDamageBonus(makeActor({ ...actorOpts, feats: [feat] }), weapon, ctx));
  return { base, withFeat: withF, delta: withF - base };
}
export { math, CombatOptionResolver };
