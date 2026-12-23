#!/usr/bin/env node
/**
 * Render-write audit: which render paths can reach a document or setting write?
 *
 * A write renders every open sheet of that document, so a write reached from a render can loop (the follower reconciliation storm).
 * This follows calls from every render hook handler and every application render method through imports, classes and parent classes to a
 * write, and prints the chain. Code that only runs on user input (event listeners, dialog and option callbacks) is not followed.
 *
 * Static and name-based: calls on plain instances and computed names are not resolved, so an empty result is not proof. One chain is kept
 * per render path and writing file, so a second route to an already reviewed writer is not reported. A chain is a
 * lead: a write behind a "nothing changed" check, or behind a one-time guard, is legitimate and belongs in REVIEWED with its reason.
 *
 *   NODE_TOOLS=<dir with acorn> node tools/architecture-census/render-write-audit.mjs [--json]
 * Exit 1 when a chain is not in REVIEWED, or a REVIEWED entry no longer exists.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { REVIEWED } from './render-write-reviewed.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const load = () => {
  for (const dir of [process.env.NODE_TOOLS, ROOT, '/opt/node-tools'].filter(Boolean)) {
    try { return createRequire(path.join(dir, 'x.js'))('acorn'); } catch { /* next */ }
  }
  console.error('acorn is required (set NODE_TOOLS).'); process.exit(2);
};

const RENDER_METHODS = new Set(['_prepareContext', '_preparePartContext', '_onRender', '_onFirstRender', '_preRender', '_preFirstRender', '_renderHTML', '_replaceHTML', '_renderFrame', '_postRender', 'getData', 'wireEvents',
  // progression step plugins and shell surfaces, which the shells call while they render
  'getStepData', 'renderWorkSurface', 'renderDetailsPanel', 'onDataReady', 'afterRender', 'buildViewModel', 'buildSurfaceVm']);
const ENGINE_WRITE = /^(update|apply|create|delete|unset|set|spend|finalize|rollback|recalc)/;
const DOC_WRITE = new Set(['setFlag', 'unsetFlag', 'updateEmbeddedDocuments', 'createEmbeddedDocuments', 'deleteEmbeddedDocuments']);
const INPUT_ONLY = new Set(['addEventListener', 'onRoot', 'on', 'once', 'register', 'confirm', 'prompt', 'wait']);
const isFn = (n) => n && /Function/.test(n.type);

/** @param {Map<string,string>} sources repo-relative path -> code */
export function auditRenderWrites(sources, acorn) {
  const files = new Map(); // file -> { fns, classes, imports, hooks }
  const resolveImport = (from, spec) => {
    const rel = spec.startsWith('/systems/foundryvtt-swse/') ? spec.slice(25) : spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(from), spec)) : null;
    return rel && sources.has(rel) ? rel : null;
  };

  /** Calls made by a function body, not entering code that runs on user input. */
  const callsOf = (fn, imports, file) => {
    const calls = [];
    const visit = (n) => {
      if (!n || typeof n.type !== 'string') return;
      if (n.type === 'VariableDeclarator' && n.id.type === 'ObjectPattern') {
        const src = n.init?.type === 'AwaitExpression' ? n.init.argument : n.init;
        if (src?.type === 'ImportExpression' && src.source.type === 'Literal') {
          const target = resolveImport(file, src.source.value);
          if (target) for (const p of n.id.properties) if (p.key) imports.set(p.value?.name ?? p.key.name, { file: target, name: p.key.name });
        }
      }
      if (n.type === 'CallExpression') {
        const c = n.callee;
        const name = c.type === 'MemberExpression' ? (c.property.name ?? null) : c.name;
        calls.push({ line: n.loc.start.line, name, object: c.type === 'MemberExpression' ? (c.object.type === 'ThisExpression' ? 'this' : c.object.type === 'Super' ? 'super' : c.object.name ?? '?') : null, objectNode: c.object });
        visit(c);
        for (const a of n.arguments) {
          if (isFn(a) && INPUT_ONLY.has(name)) continue;
          visit(a);
        }
        return;
      }
      if (n.type === 'Property' && isFn(n.value)) return; // option and dialog callbacks
      if (n.type === 'VariableDeclarator' && isFn(n.init)) return; // runs where it is called; a call by name is followed there
      if (n.type === 'FunctionDeclaration' && n !== fn) return;
      for (const [k, v] of Object.entries(n)) {
        if (k === 'loc') continue;
        if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v === 'object') visit(v);
      }
    };
    visit(fn.body); fn.params.forEach(visit);
    return calls;
  };

  const roots = [];
  for (const [file, code] of sources) {
    let ast;
    try { ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }); } catch { continue; }
    const entry = { fns: new Map(), classes: new Map(), imports: new Map(), defaultName: null };
    files.set(file, entry);
    const deep = (n, cls) => {
      if (!n || typeof n.type !== 'string') return;
      if (n.type === 'ImportDeclaration') {
        const target = resolveImport(file, n.source.value);
        if (target) for (const s of n.specifiers) entry.imports.set(s.local.name, { file: target, name: s.type === 'ImportSpecifier' ? s.imported.name : 'default' });
      }
      if (n.type === 'ExportDefaultDeclaration') entry.defaultName = n.declaration.id?.name ?? n.declaration.name ?? null;
      if (n.type === 'ClassDeclaration' || n.type === 'ClassExpression') {
        const c = { name: n.id?.name ?? '(class)', parent: n.superClass?.name ?? null, methods: new Map() };
        entry.classes.set(c.name, c);
        for (const m of n.body.body) {
          if (m.type !== 'MethodDefinition' && !(m.type === 'PropertyDefinition' && isFn(m.value))) continue;
          const key = m.key.name ?? String(m.key.value);
          c.methods.set(key, m.value);
          if (RENDER_METHODS.has(key)) roots.push({ file, id: `${c.name}.${key}`, cls: c.name, fn: m.value });
          deep(m.value, c);
        }
        return;
      }
      if (n.type === 'FunctionDeclaration' && n.id) entry.fns.set(n.id.name, n);
      if (n.type === 'VariableDeclarator' && isFn(n.init) && n.id.name) entry.fns.set(n.id.name, n.init);
      if (n.type === 'CallExpression' && n.arguments[0]?.type === 'Literal' && /^render[A-Z]/.test(String(n.arguments[0].value)) && ['on', 'once', 'register'].includes(n.callee.property?.name)) {
        roots.push({ file, id: `hook ${n.arguments[0].value}`, cls: cls?.name ?? null, fn: isFn(n.arguments[1]) ? n.arguments[1] : null, ref: n.arguments[1]?.name });
      }
      for (const [k, v] of Object.entries(n)) {
        if (k === 'loc') continue;
        if (Array.isArray(v)) v.forEach((x) => deep(x, cls)); else if (v && typeof v === 'object') deep(v, cls);
      }
    };
    deep(ast, null);
  }

  const lookupClass = (file, name) => {
    const f = files.get(file);
    if (f?.classes.has(name)) return { file, cls: f.classes.get(name) };
    const imp = f?.imports.get(name);
    if (!imp) return null;
    const target = files.get(imp.file);
    const real = imp.name === 'default' ? target?.defaultName : imp.name;
    return target?.classes.has(real) ? { file: imp.file, cls: target.classes.get(real) } : null;
  };
  const lookupMethod = (file, clsName, method, skipOwn = false) => {
    let at = lookupClass(file, clsName);
    for (let i = 0; at && i < 8; i += 1) {
      if (!(skipOwn && i === 0) && at.cls.methods.has(method)) return { file: at.file, cls: at.cls.name, id: `${at.cls.name}.${method}`, fn: at.cls.methods.get(method) };
      at = at.cls.parent ? lookupClass(at.file, at.cls.parent) : null;
    }
    return null;
  };
  const lookupFn = (file, name) => {
    const f = files.get(file);
    if (f?.fns.has(name)) return { file, cls: null, id: name, fn: f.fns.get(name) };
    const imp = f?.imports.get(name);
    if (!imp) return null;
    const real = imp.name === 'default' ? files.get(imp.file)?.defaultName : imp.name;
    const t = files.get(imp.file);
    return t?.fns.has(real) ? { file: imp.file, cls: null, id: real, fn: t.fns.get(real) } : null;
  };

  const cache = new Map();
  const found = new Map();
  for (const root of roots) {
    const start = root.fn ? root : lookupFn(root.file, root.ref);
    if (!start?.fn) continue;
    const seen = new Set();
    const queue = [{ file: start.file, cls: start.cls, fn: start.fn, chain: [`${root.file} ${root.id}`] }];
    while (queue.length) {
      const at = queue.shift();
      if (seen.has(at.fn)) continue;
      seen.add(at.fn);
      if (!cache.has(at.fn)) cache.set(at.fn, callsOf(at.fn, files.get(at.file).imports, at.file));
      for (const call of cache.get(at.fn)) {
        const engine = call.object === 'ActorEngine' && ENGINE_WRITE.test(call.name ?? '');
        const setting = call.name === 'set' && call.objectNode?.property?.name === 'settings';
        if (engine || setting || DOC_WRITE.has(call.name)) {
          const write = `${at.file} ${engine ? 'ActorEngine.' : setting ? 'settings.' : ''}${call.name}`;
          const key = `${root.file} ${root.id} -> ${write}`;
          if (!found.has(key)) found.set(key, { key, line: call.line, chain: [...at.chain, `${at.file}:${call.line} ${call.name}`] });
          continue;
        }
        if (call.object === 'ActorEngine') continue;
        let next = null;
        if (call.object === null) next = lookupFn(at.file, call.name);
        else if (call.object === 'this') next = at.cls && lookupMethod(at.file, at.cls, call.name);
        else if (call.object === 'super') next = at.cls && lookupMethod(at.file, at.cls, call.name, true);
        else next = lookupMethod(at.file, call.object, call.name);
        if (next?.fn) queue.push({ ...next, chain: [...at.chain, `${next.file} ${next.id}`] });
      }
    }
  }
  return { roots: roots.length, chains: [...found.values()].sort((a, b) => a.key.localeCompare(b.key)) };
}

/** A loop shaped like the follower one, so the audit fails loudly if it ever goes blind. */
function selfCheck(acorn) {
  const { chains } = auditRenderWrites(new Map([
    ['scripts/a.js', "import { M } from './b.js'; function queue(x) { setTimeout(async () => { await M.reconcile(x); }, 0); } Hooks.on('renderApplicationV2', (app) => { queue(app.actor); app.element.addEventListener('click', () => app.actor.setFlag('x', 'y', 1)); });"],
    ['scripts/b.js', "import { ActorEngine } from './c.js'; export class M { static async reconcile(o) { await this.write(o); } static async write(o) { await ActorEngine.updateActor(o, {}); } }"],
    ['scripts/c.js', 'export class ActorEngine { static async updateActor() {} }'],
  ]), acorn);
  if (chains.length !== 1 || !chains[0].key.endsWith('scripts/b.js ActorEngine.updateActor')) { console.error('render-write audit: self-check failed', chains); process.exit(2); }
}

function readSources() {
  const out = new Map();
  const walk = (dir) => { for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) { const p = `${dir}/${e.name}`; if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) out.set(p, fs.readFileSync(path.join(ROOT, p), 'utf8')); } };
  walk('scripts'); out.set('index.js', fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8'));
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const acorn = load();
  selfCheck(acorn);
  const { roots, chains } = auditRenderWrites(readSources(), acorn);
  if (process.argv.includes('--json')) { console.log(JSON.stringify({ roots, chains }, null, 1)); process.exit(0); }
  const unreviewed = chains.filter((c) => !REVIEWED[c.key]);
  const gone = Object.keys(REVIEWED).filter((k) => !chains.some((c) => c.key === k));
  for (const c of unreviewed) console.error(`UNREVIEWED ${c.key}\n    ${c.chain.join('\n    -> ')}`);
  for (const k of gone) console.error(`GONE (remove from REVIEWED) ${k}`);
  console.log(`render paths: ${roots}; chains that reach a write: ${chains.length}, reviewed ${chains.length - unreviewed.length}, unreviewed ${unreviewed.length}`);
  process.exit(unreviewed.length || gone.length ? 1 : 0);
}
