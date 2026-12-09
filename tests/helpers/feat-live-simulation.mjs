// Production-order live-rule simulation (Phase 5C): every REGISTERED feat normalization hook is fired, in production order, against a
// synthetic embedded copy of each pack feat with its pack rules INTACT, and each ActorEngine update is APPLIED to that copy. The result is
// the rule list a live actor carries: pack rules kept when a hook appends, replaced when a hook writes the whole list. Shared by the
// convergence ledger (tools/architecture-census/feat-mechanical-matrix.mjs) and the feat tests so both see the same live rules.
// EVIDENCE ONLY: nothing under scripts/ may import this module.
import fs from 'node:fs';
import { registeredHookModules } from './feat-normalization-diff.mjs';
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';

export async function simulateProduction(root, packs, registeredOnly = true) {
  globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
  registerFoundryPathLoader(); installFoundryShimGlobals();
  globalThis.foundry.applications = globalThis.foundry.applications ?? {};
  globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const cbs = [];
  globalThis.Hooks = { on: (ev, fn) => cbs.push({ ev, fn }), once: () => {}, callAll: () => {}, call: () => {} };
  globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'me', isGM: true }, actors: { get: () => null, contents: [] }, settings: { get: () => undefined } };
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  let item = null; let stamps = [];
  const apply = (u) => { for (const [k, v] of Object.entries(u)) { if (!k.startsWith('system.')) continue; const parts = k.slice(7).split('.'); let o = item.system; while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; } o[parts[0]] = JSON.parse(JSON.stringify(v)); } };
  ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates, o) => { for (const u of updates) { stamps.push({ src: o?.source ?? 'unknown', keys: Object.keys(u).filter((k) => k !== '_id') }); apply(u); } };
  ActorEngine.updateActor = async () => {}; ActorEngine.updateActorFlags = async () => {};
  const reg = registeredHookModules(root);
  const mods = fs.readdirSync(`${root}/scripts/engine/feats`).filter((f) => /normalization-hooks\.js$/.test(f)).filter((f) => !registeredOnly || reg.registered.has(f)).sort();
  for (const f of mods) { try { const m = await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}`); const r = m.default ?? Object.values(m).find((v) => typeof v === 'function' && /^register/.test(v.name)); if (typeof r === 'function') r(); } catch { /* unloadable hook module stamps nothing */ } }
  const out = new Map();
  for (const rec of packs) {
    const system = JSON.parse(JSON.stringify(rec.system || {}));
    const actor = { id: 'A', items: [], system: {}, update: async () => {}, updateEmbeddedDocuments: async () => {}, setFlag: async () => {}, getFlag: () => undefined };
    item = { id: 'I1', _id: 'I1', name: rec.name, type: 'feat', actor, parent: actor, system, flags: {}, img: rec.img, getFlag() { return undefined; }, update: async (u) => { stamps.push({ src: 'item.update', keys: Object.keys(u) }); apply(u); } };
    stamps = [];
    for (const c of cbs.filter((x) => x.ev === 'createItem')) { try { await c.fn(item, {}, 'me'); } catch { /* ignore */ } }
    out.set(rec._id, { rules: JSON.parse(JSON.stringify(item.system?.abilityMeta?.rules ?? [])), stampSources: [...new Set(stamps.map((s) => s.src))].sort(), stampedKeys: [...new Set(stamps.flatMap((s) => s.keys))].sort() });
  }
  return out;
}

/** Live rules of the named pack feats (first pack record per name). */
export async function liveRulesByName(root, names) {
  const packs = fs.readFileSync(`${root}/packs/feats.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const wanted = names.map((n) => packs.find((p) => p.name === n)).filter(Boolean);
  const out = await simulateProduction(root, wanted, true);
  return Object.fromEntries(wanted.map((p) => [p.name, out.get(p._id).rules]));
}
