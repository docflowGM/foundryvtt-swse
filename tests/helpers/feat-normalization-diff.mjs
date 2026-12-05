import { populationNote } from './feat-normalization-population.mjs';
// F-FEA-003 diff tooling (PKG-E2). Fires every feat normalization hook (scripts/engine/feats/*-normalization-hooks.js) against every feat in packs/feats.db with the
// pack's own abilityMeta.rules withheld, captures the rules the hook would stamp on the embedded copy, and compares them with the rules the pack ships. It REPORTS;
// it never decides which side is right (any divergence is a rules question for the project owner).
import fs from 'node:fs';
import { registerFoundryPathLoader } from './foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './foundry-shim/globals.mjs';

// A normalization hook module is REGISTERED when some other runtime file under scripts/ (or index.js) references it by file name; otherwise it is never loaded in
// the product (an orphan). H1 evidence: 27 of the 45 hook modules are orphans. `registeredOnly` fires only the registered ones = what the runtime really stamps.
export function registeredHookModules(root) {
  const feats = `${root}/scripts/engine/feats`;
  const hooks = fs.readdirSync(feats).filter((f) => /normalization-hooks\.js$/.test(f) || f === 'ability-meta-schema-default-hooks.js');
  const sources = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) sources.push(p); } })(`${root}/scripts`);
  sources.push(`${root}/index.js`);
  const text = new Map(sources.map((f) => [f, fs.readFileSync(f, 'utf8')]));
  const registered = new Set();
  for (const h of hooks) for (const [f, t] of text) if (!f.endsWith(`/${h}`) && t.includes(h)) { registered.add(h); break; }
  return { hooks: hooks.sort(), registered };
}

export async function buildFeatNormalizationDiff(root, { registeredOnly = false } = {}) {
  globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
  registerFoundryPathLoader(); installFoundryShimGlobals();
  globalThis.foundry.applications = globalThis.foundry.applications ?? {};
  globalThis.foundry.applications.api = globalThis.foundry.applications.api ?? { ApplicationV2: class {}, HandlebarsApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} };
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const cbs = [];
  globalThis.Hooks = { on: (ev, fn) => cbs.push({ ev, fn }), once: () => {}, callAll: () => {}, call: () => {} };
  globalThis.game = { ...(globalThis.game ?? {}), user: { id: 'me', isGM: true }, actors: { get: () => null, contents: [] }, settings: { get: () => undefined } };
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  let captured = [];
  ActorEngine.updateEmbeddedDocuments = async (_a, _t, updates, o) => { captured.push(...updates.map((u) => ({ ...u, _src: o?.source }))); };
  ActorEngine.updateActor = async () => {}; ActorEngine.updateActorFlags = async () => {};
  const reg = registeredHookModules(root);
  const files = fs.readdirSync(`${root}/scripts/engine/feats`).filter((f) => /normalization-hooks\.js$/.test(f)).filter((f) => !registeredOnly || reg.registered.has(f)).sort();
  const modules = []; const failed = [];
  for (const f of files) {
    try {
      const m = await import(`/systems/foundryvtt-swse/scripts/engine/feats/${f}`);
      const reg = m.default ?? Object.values(m).find((v) => typeof v === 'function' && /^register/.test(v.name));
      if (typeof reg === 'function') { reg(); modules.push(f); } else failed.push(`${f}: no registrar`);
    } catch (e) { failed.push(`${f}: ${String(e.message).slice(0, 80)}`); }
  }
  const packs = fs.readFileSync(`${root}/packs/feats.db`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const rep = { modules: modules.length, failed, feats: packs.length, packHasRules: 0, identical: [], diverge: [], hookOnly: [], packOnly: [], hookNoRules: [] };
  const keyDiff = (pack, hook) => {
    const p = pack ?? {}; const h = hook ?? {};
    const keys = [...new Set([...Object.keys(p), ...Object.keys(h)])].sort();
    return keys.filter((k) => JSON.stringify(p[k]) !== JSON.stringify(h[k])).map((k) => ({ key: k, pack: p[k] === undefined ? '(absent)' : p[k], hook: h[k] === undefined ? '(absent)' : h[k] }));
  };
  for (const rec of packs) {
    const packRules = rec.system?.abilityMeta?.rules;
    const hasPack = Array.isArray(packRules) && packRules.length > 0;
    if (hasPack) rep.packHasRules++;
    const system = JSON.parse(JSON.stringify(rec.system || {}));
    if (system.abilityMeta) delete system.abilityMeta.rules;
    captured = [];
    const actor = { id: 'A', items: [], system: {}, update: async () => {}, updateEmbeddedDocuments: async () => {}, setFlag: async () => {}, getFlag: () => undefined };
    const item = { id: 'I1', _id: 'I1', name: rec.name, type: 'feat', actor, parent: actor, system, flags: {}, img: rec.img, getFlag() { return undefined; }, update: async (u) => { captured.push({ _src: 'item.update', ...u }); } };
    for (const c of cbs.filter((x) => x.ev === 'createItem')) { try { await c.fn(item, {}, 'me'); } catch { /* a hook that cannot run on a synthetic item stamps nothing */ } }
    const stamped = JSON.parse(JSON.stringify(captured));
    const hookRules = stamped.map((u) => u['system.abilityMeta.rules']).filter(Array.isArray).flat();
    const srcs = [...new Set(stamped.map((u) => u._src))];
    if (!stamped.length) { if (hasPack) rep.packOnly.push(rec.name); continue; }
    if (!hookRules.length) { rep.hookNoRules.push({ name: rec.name, srcs }); continue; }
    if (!hasPack) { rep.hookOnly.push({ name: rec.name, srcs, hookRules }); continue; }
    if (JSON.stringify(packRules) === JSON.stringify(hookRules)) { rep.identical.push(rec.name); continue; }
    const lines = [];
    const n = Math.max(packRules.length, hookRules.length);
    for (let i = 0; i < n; i++) lines.push({ index: i, diff: keyDiff(packRules[i], hookRules[i]) });
    // Factual shape classification (not a ruling): 'additive' = every difference is a key the hook adds that the pack lacks; 'conflict' = some key exists on BOTH sides
    // with different values, or the pack has a key the hook lacks, or the rule counts differ.
    const flat = lines.flatMap((l) => l.diff);
    const additive = packRules.length === hookRules.length && flat.every((x) => x.pack === '(absent)');
    rep.diverge.push({ name: rec.name, srcs, packRuleCount: packRules.length, hookRuleCount: hookRules.length, kind: additive ? 'additive' : 'conflict', lines, packRules, hookRules });
  }
  for (const k of ['identical', 'diverge', 'hookOnly', 'packOnly', 'hookNoRules']) rep[k].sort((a, b) => String(a.name ?? a).localeCompare(String(b.name ?? b)));
  return rep;
}

export function renderFeatDiffMarkdown(rep) {
  const L = [];
  L.push('# F-FEA-003 — feat normalization hooks vs shipped pack rules (generated report)');
  L.push('');
  L.push(populationNote());
  L.push('');
  L.push('Generated by `tests/helpers/feat-normalization-diff.mjs` (`node tests/feat-normalization-diff-report.test.mjs --write`). It fires every `scripts/engine/feats/*-normalization-hooks.js` registrar against every feat in `packs/feats.db` with that feat\'s own `abilityMeta.rules` withheld, captures the rules the hook would stamp on the embedded copy, and compares them with the rules the pack ships.');
  L.push('');
  L.push('**This report decides nothing.** Where the two differ, which one is the published rule is a rules question for the project owner (decision register entry `AUD-RQ-FEA-003`). Nothing here recommends a side.');
  L.push('');
  L.push(`| Measure | Count |`); L.push(`| --- | ---: |`);
  L.push(`| Normalization hook modules loaded | ${rep.modules} |`);
  L.push(`| Pack feats | ${rep.feats} |`);
  L.push(`| Pack feats shipping \`abilityMeta.rules\` | ${rep.packHasRules} |`);
  L.push(`| Hook stamps rules identical to the pack | ${rep.identical.length} |`);
  L.push(`| Hook stamps rules that DIFFER from the pack | ${rep.diverge.length} |`);
  L.push(`|   of which additive only (hook adds keys the pack lacks; no shared key differs) | ${rep.diverge.filter((d) => d.kind === 'additive').length} |`);
  L.push(`|   of which conflicting (shared key differs, pack-only key, or rule count differs) | ${rep.diverge.filter((d) => d.kind === 'conflict').length} |`);
  L.push(`| Hook is the only source of rules (pack ships none) | ${rep.hookOnly.length} |`);
  L.push(`| Hook stamps other fields but no rules | ${rep.hookNoRules.length} |`);
  L.push(`| Pack ships rules, no hook touches the feat | ${rep.packOnly.length} |`);
  L.push('');
  L.push('## Differing feats (pack vs hook, key level)');
  L.push('');
  for (const d of rep.diverge) {
    L.push(`### ${d.name}`);
    L.push(`Shape: **${d.kind}** · Hook source: ${d.srcs.join(', ')} · pack rules: ${d.packRuleCount} · hook rules: ${d.hookRuleCount}`);
    for (const line of d.lines) {
      if (!line.diff.length) continue;
      L.push(`- rule[${line.index}]: ` + line.diff.map((x) => `\`${x.key}\` pack=${JSON.stringify(x.pack)} hook=${JSON.stringify(x.hook)}`).join('; '));
    }
    L.push('');
  }
  L.push('## Hook is the only source of rules');
  L.push('');
  L.push(rep.hookOnly.map((d) => d.name).join(', ') || '(none)');
  L.push('');
  L.push('## Identical');
  L.push('');
  L.push(rep.identical.join(', ') || '(none)');
  L.push('');
  return L.join('\n');
}
