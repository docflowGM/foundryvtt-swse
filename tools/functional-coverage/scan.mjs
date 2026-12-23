/**
 * Functional coverage: static inventory scan (read-only).
 *
 * Finds every control the running system can render and the code that answers it:
 *   modules reachable from system.json -> templates those modules render -> named controls and interactive elements -> handlers.
 * It is source-text evidence only. "handled" means live code in the owning scope names the control; it never means the function was
 * run, is rules-correct, or works in Foundry. Per-surface value-level proof stays with scripts/dev/sheet-action-registry.mjs and
 * scripts/dev/gm-datapad-action-registry.mjs; this scan is the system-wide view they do not give.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (dir, exts) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (
  e.isDirectory() ? walk(`${dir}/${e.name}`, exts) : exts.some((x) => e.name.endsWith(x)) ? [`${dir}/${e.name}`] : []));
const blank = (s) => s.replace(/[^\n]/g, ' ');
const stripJs = (s) => s.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(^|[\s;{}(,])\/\/[^\n]*/g, (_m, a) => a);
const stripHbs = (s) => s.replace(/\{\{!--[\s\S]*?--\}\}|<!--[\s\S]*?-->/g, blank);
const camel = (attr) => attr.replace(/^data-/, '').replace(/-([a-z0-9])/g, (_m, c) => c.toUpperCase());
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DEV = /^scripts\/(dev|maintenance|validate|tools)\//;
/** Modules that name templates only to preload, audit or describe them (PANEL_REGISTRY is a DOM contract list); that never renders one. */
const PRELOAD_ONLY = /load-templates|concept-parity|PANEL_REGISTRY/;
const ACTION_ATTR = /(data-(?:[a-z-]+-)?action)=\\?["']([A-Za-z][A-Za-z0-9_:.-]*)\\?["']/g;

export function scan() {
  const js = [...walk('scripts', ['.js', '.mjs']), ...walk('helpers', ['.js']), 'index.js'];
  const hbs = walk('templates', ['.hbs', '.html']);
  const code = Object.fromEntries(js.map((f) => [f, stripJs(read(f))]));
  const tpl = Object.fromEntries(hbs.map((f) => [f, stripHbs(read(f))]));

  // ---- live modules: static imports, dynamic imports and literal system paths, from the declared entry points
  const resolve = (from, spec) => {
    const s = spec.split('?')[0].replace(/^\//, '');
    const p = s.startsWith('systems/foundryvtt-swse/') ? s.slice('systems/foundryvtt-swse/'.length)
      : spec.startsWith('.') ? path.posix.join(path.posix.dirname(from), s) : null;
    if (!p) return null;
    return code[p] !== undefined ? p : code[`${p}.js`] !== undefined ? `${p}.js` : null;
  };
  const imports = {}; const importers = {};
  for (const f of js) {
    const out = new Set();
    for (const m of code[f].matchAll(/(?:from\s*|import\s*\(?\s*)(["'`])([^"'`\n]+)\1/g)) out.add(resolve(f, m[2]));
    for (const m of code[f].matchAll(/["'`](\/?systems\/foundryvtt-swse\/scripts\/[^"'`\n]+\.js)["'`]/g)) out.add(resolve(f, m[1]));
    out.delete(null); imports[f] = [...out];
    for (const i of out) (importers[i] ??= []).push(f);
  }
  const live = new Set(); const queue = [...(JSON.parse(read('system.json')).esmodules ?? [])];
  while (queue.length) { const f = queue.pop(); if (live.has(f) || !code[f]) continue; live.add(f); queue.push(...imports[f]); }
  const liveJs = [...live].filter((f) => !DEV.test(f));

  // ---- rendered templates: named by a live module, directly or through includes
  const parents = {}; const namedBy = {};
  for (const t of hbs) for (const m of tpl[t].matchAll(/\{\{#?>\s*["']?([^\s"'}]+)/g)) {
    const p = m[1].replace(/^\/?systems\/foundryvtt-swse\//, ''); const c = tpl[p] !== undefined ? p : `${p}.hbs`;
    if (tpl[c] !== undefined) (parents[c] ??= []).push(t);
  }
  for (const f of js) for (const m of code[f].matchAll(/templates\/[A-Za-z0-9_\-/.]+\.(?:hbs|html)/g)) if (tpl[m[0]] !== undefined && !PRELOAD_ONLY.test(f)) (namedBy[m[0]] ??= new Set()).add(f);
  const ownersOf = (t) => {
    const seen = new Set(); const out = new Set(); const q = [t];
    while (q.length) { const x = q.pop(); if (seen.has(x)) continue; seen.add(x); for (const f of namedBy[x] ?? []) out.add(f); q.push(...(parents[x] ?? [])); }
    return [...out].filter((f) => live.has(f) && !DEV.test(f));
  };
  const owners = Object.fromEntries(hbs.map((t) => [t, ownersOf(t)]));
  const rendered = hbs.filter((t) => owners[t].length);

  // ---- named controls (data-*action="value") and their handlers
  const sites = new Map(); const addSite = (k, f) => { if (!sites.has(k)) sites.set(k, new Set()); sites.get(k).add(f); };
  for (const t of rendered) for (const m of tpl[t].matchAll(ACTION_ATTR)) addSite(`${m[1]}=${m[2]}`, t);
  for (const f of liveJs) for (const m of code[f].matchAll(ACTION_ATTR)) if (code[f][m.index - 1] !== '[') addSite(`${m[1]}=${m[2]}`, f);
  // handler text: live code with rendered markup attributes removed, so a control never proves itself
  const text = Object.fromEntries(liveJs.map((f) => [f, code[f].replace(ACTION_ATTR, (m, _a, _v, i, s) => (s[i - 1] === '[' ? m : ' '))]));
  const closure = (roots, depth) => {
    const seen = new Set(roots); let cur = [...roots];
    for (let i = 0; i < depth; i += 1) cur = cur.flatMap((f) => imports[f] ?? []).filter((f) => live.has(f) && !seen.has(f) && seen.add(f));
    return seen;
  };
  const readers = {};
  const readersOf = (attr) => (readers[attr] ??= liveJs.filter((f) => text[f].includes(`[${attr}`) || text[f].includes(`dataset.${camel(attr)}`)
    || text[f].includes(`dataset?.${camel(attr)}`) || new RegExp(`getAttribute\\(['"]${attr}`).test(text[f])));
  const prefixes = liveJs.flatMap((f) => [...text[f].matchAll(/\[(data-[a-z-]*action)\^=\\?["']([^"']+)/g)].map((m) => ({ attr: m[1], prefix: m[2], file: f })));
  const names = (attr, value) => new RegExp(`["'\`]${esc(value)}["'\`]|\\[${attr}=\\\\?["']?${esc(value)}["']?\\]|(?:^|[{,\\s])${esc(value)}\\s*[:,}]|async\\s+${esc(value)}\\s*\\(`, 'm');
  const controls = [];
  for (const [key, where] of sites) {
    const at = key.indexOf('='); const attr = key.slice(0, at); const value = key.slice(at + 1);
    const own = new Set([...where].flatMap((f) => (owners[f] ?? [f])));
    const scope = attr === 'data-action' ? closure(new Set([...own, ...[...own].flatMap((f) => (importers[f] ?? []).filter((x) => live.has(x)))]), 3) : closure(readersOf(attr), 1);
    let re = names(attr, value); let handlers = [...scope].filter((f) => text[f]?.includes(value) && re.test(text[f]));
    if (!handlers.length) {
      const p = prefixes.find((x) => x.attr === attr && value.startsWith(x.prefix));
      if (p) { const rest = value.slice(p.prefix.length); re = names(attr, rest); handlers = [...closure([p.file], 3)].filter((f) => text[f] && re.test(text[f])); }
    }
    const direct = handlers.filter((f) => own.has(f));
    controls.push({ key, sites: [...where].sort(), handlers: (direct.length ? direct : handlers).sort() });
  }
  controls.sort((a, b) => (a.key < b.key ? -1 : 1));

  // ---- interactive elements with nothing for code to hold on to (no listened attribute, class, id or name)
  const corpus = liveJs.map((f) => code[f].replace(/<[a-z][a-z0-9]*\b[^>]*>/gs, ' ')).join('\n');
  const setOf = (re) => new Set([...corpus.matchAll(re)].map((m) => m[1] ?? m[2]));
  const usedAttrs = setOf(/\[(data-[a-z0-9-]+)[\]=^*~]|Attribute\(\s*['"](data-[a-z0-9-]+)/g);
  const usedKeys = setOf(/dataset\??\.([A-Za-z0-9]+)|dataset\[['"]([A-Za-z0-9]+)/g);
  const usedClasses = setOf(/\.([A-Za-z_][\w-]*)/g);
  const usedIds = setOf(/#([A-Za-z_][\w-]*)|getElementById\(['"]([\w-]+)/g);
  const usedNames = setOf(/['"`.[]([A-Za-z_][\w.-]*)/g);
  const unwired = []; let elements = 0;
  const inspect = (file, body) => {
    for (const m of body.matchAll(/<(button|a|select)\b((?:\{\{[^}]*\}\}|"[^"]*"|'[^']*'|[^>"'])*)>/gs)) {
      const [, tag, at] = m; elements += 1;
      if (/\btype=["']submit/.test(at) || /\bhref=["'](?!#["']|javascript)/.test(at) || /\bon[a-z]+=/.test(at)) continue;
      if (/\bdisabled(?=[\s>]|$)(?!\s*=)/.test(at.replace(/\{\{.*?\}\}/g, '')) || /aria-disabled=["']true/.test(at)) continue;
      if (tag === 'a' && !/data-|href|class/.test(at)) continue;
      const attrs = [...at.matchAll(/(data-[a-z0-9-]+)(?==|\s|$)/g)].map((x) => x[1]).filter((a) => !/^data-(tooltip|state|kind|tone|index)$/.test(a));
      const classes = [...at.matchAll(/class=["']([^"']*)/g)].flatMap((x) => x[1].replace(/\{\{.*?\}\}|\$\{.*?\}/g, ' ').split(/\s+/)).filter((x) => x.length > 2);
      const id = at.match(/\bid=["']([\w-]+)/)?.[1]; const name = at.match(/\bname=["']([^"'{]+)/)?.[1];
      if (attrs.some((a) => usedAttrs.has(a) || usedKeys.has(camel(a))) || classes.some((c) => usedClasses.has(c)) || (id && usedIds.has(id)) || (name && tag !== 'button' && usedNames.has(name))) continue;
      unwired.push({ file, element: `<${tag} ${at.replace(/\s+/g, ' ').trim().slice(0, 140)}>` });
    }
  };
  for (const t of rendered) inspect(t, tpl[t]);
  for (const f of liveJs) if (/<button|<select|<a /.test(code[f])) inspect(f, code[f]);

  // ---- reverse direction: code listens for a control that no rendered template or live module draws
  const markup = `${rendered.map((t) => tpl[t]).join('\n')}\n${liveJs.map((f) => code[f]).join('\n')}`;
  const drawn = new Set([...markup.matchAll(/(?<!\[)(data-[a-z0-9-]*action)=\\?["']([\w:.-]+)\\?["']/g)].map((m) => `${m[1]}=${m[2]}`));
  const built = new Set([...markup.matchAll(/(?<![-\w])(?:action|dataAction|dataset\.action|actionId|key|id|command)\s*[:=]\s*["']([\w:.-]+)["']|setAttribute\(['"]data-[a-z-]*action['"],\s*['"]([\w:.-]+)/g)].map((m) => m[1] ?? m[2]));
  const listened = new Map();
  for (const f of liveJs) for (const m of code[f].matchAll(/\[(data-[a-z0-9-]*action)=\\?["']([\w:.-]+)["'\\]/g)) { const k = `${m[1]}=${m[2]}`; if (!listened.has(k)) listened.set(k, new Set()); listened.get(k).add(f); }
  const undrawn = [...listened].filter(([k]) => !drawn.has(k) && !built.has(k.slice(k.indexOf('=') + 1)))
    .map(([key, fs_]) => ({ key, handlers: [...fs_].sort(), onlyInUnrendered: hbs.filter((t) => !owners[t].length && tpl[t].includes(key.replace('=', '="') + '"')) })).sort((a, b) => (a.key < b.key ? -1 : 1));

  return {
    counts: { modules: js.length, liveModules: live.size, templates: hbs.length, renderedTemplates: rendered.length, namedControls: controls.length, handledSelectors: listened.size, interactiveElements: elements },
    code, tpl, live, rendered: new Set(rendered), owners, controls, unwired, undrawn, unrenderedTemplates: hbs.filter((t) => !owners[t].length)
  };
}
