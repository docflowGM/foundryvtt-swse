/**
 * AST-based ESM import/export analysis for the Architecture Doctor.
 * Uses acorn, resolved the same way as the architecture census (repo root,
 * /opt/node-tools, $NODE_TOOLS). When acorn is unavailable or a file fails to
 * parse, callers fall back to the lexical scanner and must NOT report a
 * confirmed mismatch from it. Read-only; no source edits.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let cached;
export function loadAcorn() {
  if (cached !== undefined) return cached;
  if (process.env.SWSE_CONTEXT_DISABLE_ACORN === '1') { cached = null; return cached; }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const roots = [process.env.NODE_TOOLS || '', path.resolve(here, '../..'), '/opt/node-tools', process.cwd()].filter(Boolean);
  for (const c of roots) {
    try { cached = createRequire(path.join(c, 'noop.js'))('acorn'); return cached; } catch { /* next */ }
  }
  cached = null;
  return cached;
}
/** Test hook: pass null to force the lexical fallback, undefined to restore auto-detection. */
export function setAcornOverride(v) { cached = v; }
export const acornAvailable = () => !!loadAcorn();

const nameOf = n => (n.type === 'Literal' ? String(n.value) : n.name);

function patternNames(p, out) {
  if (!p) return;
  switch (p.type) {
    case 'Identifier': out.push(p.name); break;
    case 'ObjectPattern': for (const x of p.properties) patternNames(x.type === 'RestElement' ? x.argument : x.value, out); break;
    case 'ArrayPattern': for (const x of p.elements) patternNames(x, out); break;
    case 'AssignmentPattern': patternNames(p.left, out); break;
    case 'RestElement': patternNames(p.argument, out); break;
    default: break;
  }
}

/**
 * Parse once; return module statements (same shape the lexical scanner used)
 * and the module's export table. Returns null if acorn is missing or the
 * source does not parse as an ES module.
 */
export function analyzeModule(source) {
  const acorn = loadAcorn();
  if (!acorn || source == null) return null;
  let ast;
  try {
    ast = acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, locations: true });
  } catch { return null; }
  const lineStarts = [];
  const statements = [];
  const exp = { symbols: new Set(), stars: [], complete: true, parser: 'acorn' };
  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') {
      const spec = String(node.source.value);
      const base = { spec, line: node.loc.start.line, start: node.source.start + 1, end: node.source.end - 1, namespace: false };
      if (!node.specifiers.length) { statements.push({ kind: 'import-side-effect', named: [], hasDefault: false, ...base }); continue; }
      statements.push({
        kind: 'import', ...base,
        named: node.specifiers.filter(s => s.type === 'ImportSpecifier').map(s => nameOf(s.imported)),
        hasDefault: node.specifiers.some(s => s.type === 'ImportDefaultSpecifier'),
      });
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.declaration) {
        const d = node.declaration;
        if (d.type === 'VariableDeclaration') { const n = []; for (const x of d.declarations) patternNames(x.id, n); n.forEach(x => exp.symbols.add(x)); }
        else if (d.id) exp.symbols.add(d.id.name);
      }
      for (const s of node.specifiers) exp.symbols.add(nameOf(s.exported));
      if (node.source) {
        statements.push({
          kind: 'reexport-named', spec: String(node.source.value), line: node.loc.start.line,
          start: node.source.start + 1, end: node.source.end - 1,
          named: node.specifiers.map(s => nameOf(s.local)), hasDefault: false, namespace: false,
        });
      }
    } else if (node.type === 'ExportDefaultDeclaration') {
      exp.symbols.add('default');
    } else if (node.type === 'ExportAllDeclaration') {
      if (node.exported) exp.symbols.add(nameOf(node.exported)); else exp.stars.push(String(node.source.value));
      statements.push({
        kind: 'reexport-star', spec: String(node.source.value), line: node.loc.start.line,
        start: node.source.start + 1, end: node.source.end - 1, named: [], hasDefault: false, namespace: !!node.exported,
      });
    }
  }
  void lineStarts;
  return { statements, exports: exp };
}
