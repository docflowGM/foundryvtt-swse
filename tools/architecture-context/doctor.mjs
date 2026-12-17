/**
 * SWSE context graph doctor.
 * Static, conservative diagnostics over the existing architecture census and
 * optional current source. No dependency substitution or game rules decisions.
 * This module never writes source files. See repair.mjs for the opt-in, limited
 * extension-only repair path.
 */
import fs from 'node:fs';
import path from 'node:path';
import { analyzeModule, acornAvailable } from './esm-analysis.mjs';

const jsFile = p => /\.(?:js|mjs|cjs)$/.test(p || '');
const isRuntime = p => p === 'index.js' || p?.startsWith('scripts/');
const normalize = p => String(p || '').replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+/g, '/');
const pkey = p => normalize(p).toLowerCase();

function sourceFile(repo, rel) {
  const full = path.resolve(repo, rel);
  if (full === repo || !full.startsWith(repo + path.sep)) return null;
  let st;
  try { st = fs.lstatSync(full); } catch { return null; }
  // No reading symlinked source: aliases can escape the checkout.
  if (!st.isFile() || st.size > 2_500_000) return null;
  const realRepo=fs.realpathSync(repo);
  const real=fs.realpathSync(full);
  if(!real.startsWith(realRepo+path.sep))return null;
  return full;
}

function repoSource(repo, rel) {
  const full = sourceFile(repo, rel);
  return full ? fs.readFileSync(full, 'utf8') : null;
}

function resolveLocal(graph, from, rawSpec) {
  if (typeof rawSpec !== 'string') return { status: 'unknown', reason: 'non-literal specifier' };
  const spec = rawSpec.split(/[?#]/, 1)[0];
  if (!spec || spec !== rawSpec && spec.trim() === '') return { status: 'unknown', reason: 'empty specifier' };
  if (!spec.startsWith('.') && !spec.startsWith('/') && !spec.startsWith('scripts/')) return { status: 'external', spec };
  let target;
  if (spec.startsWith('.')) target = path.posix.normalize(path.posix.join(path.posix.dirname(normalize(from)), spec));
  else if (spec.startsWith('/systems/foundryvtt-swse/')) target = spec.slice('/systems/foundryvtt-swse/'.length);
  else if (spec.startsWith('/')) target = spec.slice(1);
  else target = spec;
  if (target === '..' || target.startsWith('../')) return { status: 'invalid', target, spec, reason: 'outside repository' };
  const candidates = [target, target + '.js', target + '.mjs', target + '/index.js', target + '/index.mjs'];
  const matches = [...new Set(candidates)].filter(x => graph.byPath.has(x));
  if (matches.length) return { status: 'resolved', target: matches[0], candidates: matches, spec, querySuffix:rawSpec.slice(spec.length) };
  const alternatives=[];
  for (const candidate of candidates) {
    const lower = pkey(candidate);
    const actual = graph.lowerPathIndex?.get(lower);
    if (actual && !alternatives.includes(actual)) alternatives.push(actual);
  }
  return { status: 'missing', spec, target, alternatives };
}

function codePositions(source) {
  const code=new Uint8Array(source.length);
  let mode='code';
  for(let i=0;i<source.length;i++){
    const c=source[i],next=source[i+1];
    if(mode==='code'){
      if(c==='/' && next==='/'){mode='line-comment';i++;continue;}
      if(c==='/' && next==='*'){mode='block-comment';i++;continue;}
      if(c==='\"' || c==="'"){mode=c==='\"'?'double':'single';continue;}
      if(c==='`'){mode='template';continue;}
      code[i]=1;
    }else if(mode==='line-comment'){
      if(c==='\n'){mode='code';code[i]=1;}
    }else if(mode==='block-comment'){
      if(c==='*'&&next==='/'){mode='code';i++;}
    }else {
      if(c==='\\'){i++;continue;}
      if((mode==='single'&&c==="'")||(mode==='double'&&c==='\"')||(mode==='template'&&c==='`'))mode='code';
    }
  }
  return code;
}

/** Statements via acorn when the source parses; lexical fallback otherwise (tagged parser:'lexical'). */
export function scanModuleStatements(source) {
  const a=analyzeModule(source);
  if(a)return a.statements.sort((x,y)=>x.start-y.start).map(x=>({...x,parser:'acorn'}));
  return lexicalModuleStatements(source).map(x=>({...x,parser:'lexical'}));
}

function lexicalModuleStatements(source) {
  // Conservative single-statement lexical leads: do not span side-effect
  // imports, unrelated declarations, or arbitrary script blocks to find from.
  // Only statements at the start of a physical line are considered. Dynamic
  // import(expr), computed imports, and nonstandard syntax are left to review.
  const result=[];
  const patterns=[
    {kind:'import',regex:/^[ \t]*import[ \t]+((?:[\w$]+(?:\s*,\s*)?)?(?:\{[^}]{0,500}\}|\*\s+as\s+[\w$]+)|[\w$]+)[ \t\r\n]*from[ \t\r\n]*(["'])([^"'\r\n]+)\2/gm},
    {kind:'import-side-effect',regex:/^[ \t]*import[ \t]+(["'])([^"'\r\n]+)\1/gm},
    {kind:'reexport-named',regex:/^[ \t]*export[ \t]*\{([^}]{0,500})\}[ \t\r\n]*from[ \t\r\n]*(["'])([^"'\r\n]+)\2/gm},
    {kind:'reexport-star',regex:/^[ \t]*export[ \t]*\*(?:[ \t]+as[ \t]+([\w$]+))?[ \t\r\n]*from[ \t\r\n]*(["'])([^"'\r\n]+)\2/gm},
  ];
  const positions=codePositions(source);
  for(const {kind,regex} of patterns) {
    for(const match of source.matchAll(regex)) {
      const startLine=source.lastIndexOf('\n',match.index-1)+1;
      if(/^\s*\/\//.test(source.slice(startLine,match.index)))continue;
      const keywordIndex=match.index+match[0].search(/\b(?:import|export)\b/);
      if(!positions[keywordIndex])continue;
      const spec=kind==='import-side-effect'?match[2]:match[3];
      if(!spec)continue;
      const off=match[0].lastIndexOf(spec),start=match.index+off;
      const line=1+(source.slice(0,match.index).match(/\n/g)||[]).length;
      const clause=kind==='import'?match[1].trim():'';
      if(clause.startsWith('type '))continue;
      const namedGroup=clause.match(/\{([\s\S]*?)\}/);
      const named=kind==='reexport-named'
        ?match[1].split(',').map(x=>x.trim()).filter(Boolean).map(x=>x.split(/\s+as\s+/)[0].trim())
        :(namedGroup?namedGroup[1].split(',').map(x=>x.trim()).filter(Boolean).map(x=>x.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()):[]);
      const beforeGroup=clause.split('\{')[0].trim().replace(/,$/,'').trim();
      const hasDefault=kind==='import'&&!!beforeGroup&&!beforeGroup.startsWith('*');
      result.push({kind, spec,line,start,end:start+spec.length,named,hasDefault,namespace:kind==='reexport-star'&&!!match[1]});
    }
  }
  return result.sort((a,b)=>a.start-b.start).filter((x,i,a)=>i===0||x.start!==a[i-1].start);
}

function exportedSymbols(code,file='') {
  if(code!==null&&/\.json$/i.test(file))return {symbols:new Set(['default']),stars:[],complete:true,parser:'json'};
  const a=code===null?null:analyzeModule(code);
  if(a)return a.exports;
  return {...lexicalExportedSymbols(code),parser:'lexical'};
}
function lexicalExportedSymbols(code) {
  const symbols=new Set();const stars=[];let complete=true;
  if(code===null)return {symbols,stars,complete:false};
  if(/\bexport\s+default\b/.test(code)) symbols.add('default');
  for(const m of code.matchAll(/\bexport\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/g)) symbols.add(m[1]);
  for(const m of code.matchAll(/\bexport\s*\{([^}]{0,2000})\}(?:\s*from\s*(["'])([^"']+)\2)?/g)) {
    for(const part of m[1].split(',')){
      const name=part.trim().split(/\s+as\s+/).pop()?.trim();if(name) symbols.add(name);
    }
  }
  for(const m of code.matchAll(/\bexport\s*\*(?:\s+as\s+([\w$]+))?\s*from\s*(["'])([^"']+)\2/g)) {
    if(m[1])symbols.add(m[1]);else stars.push(m[3]);
  }
  if(/\bexport\s+(?:const|let|var)\s*\{|\bexport\s+\{[^}]*\.\.\./.test(code))complete=false;
  return {symbols,stars,complete};
}

function knownExport(graph, repo, target, symbol, memo, seen=new Set()) {
  if(seen.has(target))return {result:'unknown',reason:'export-star cycle'};
  seen.add(target);
  let e=memo.get(target);
  if(!e){e=exportedSymbols(repoSource(repo,target),target);memo.set(target,e);}
  if(e.symbols.has(symbol))return {result:'yes'};
  if(e.parser==='json')return {result:'unknown',reason:'named import from a JSON module (loader-dependent)'};
  if(e.parser==='lexical')return {result:'unknown',reason:'target parsed only lexically (acorn unavailable or parse failure)'};
  if(!e.complete)return {result:'unknown',reason:'target export table incomplete'};
  if(symbol==='default')return {result:'no'};
  let unknownReason=null;
  for(const spec of e.stars){
    const resolution=resolveLocal(graph,target,spec);
    if(resolution.status!=='resolved'){unknownReason=`export-star source unresolved: ${spec}`;continue;}
    const r=knownExport(graph,repo,resolution.target,symbol,memo,new Set(seen));
    if(r.result==='yes')return r;
    if(r.result==='unknown')unknownReason=r.reason||'export-star chain unverified';
  }
  return unknownReason?{result:'unknown',reason:unknownReason}:{result:'no'};
}

function runtimeWeight(r) {
  if(!r||!isRuntime(r.path))return {severity:'low',confidence:'review',scope:'non-runtime'};
  const reach=r.runtimeReachability||'';
  if(/^reachable(?:-static|-dynamic)?$/.test(reach))return {severity:'high',confidence:'high',scope:'reachable-runtime'};
  return {severity:'medium',confidence:'review',scope:reach||'unknown-runtime'};
}
const kindOrder={BROKEN_IMPORT:0,IMPORT_OUTSIDE_GRAPH:0.2,ARCHIVED_EVIDENCE_IMPORT:0.3,INTENTIONAL_SPEC_IMPORT:0.4,IMPORT_EXPORT_MISMATCH:1,IMPORT_EXPORT_UNVERIFIED:1.5,ESM_EXTENSIONLESS:2,IMPORT_CASE_MISMATCH:3,IMPORT_CYCLE:4,ORPHAN_CANDIDATE:5,UNUSED_EXPORT_CANDIDATE:6,DYNAMIC_IMPORT_UNRESOLVED:7};
const sevOrder={high:0,medium:1,low:2,info:3};
function pickSuggestion(graph, target) {
  const base=path.posix.basename(target).toLowerCase();
  const parent=path.posix.dirname(target);
  const candidates=[];
  for(const r of graph.registry){
    if(!jsFile(r.path))continue;
    const sameDir=path.posix.dirname(r.path)===parent;
    if(!sameDir)continue;
    if(path.posix.basename(r.path).toLowerCase()===base) candidates.push(r.path);
  }
  return candidates.slice(0,5);
}

// ---- missing-import classification (accuracy, not suppression) ---------------------------------------------------------------------
// A target absent from the graph index is NOT necessarily absent from the repository, and a broken import is not necessarily a defect in the
// live architecture. Every missing import keeps a visible finding; only its kind says what it is. Rules are explicit and narrow:
//  * IMPORT_OUTSIDE_GRAPH      - the target exists on disk but is outside graph coverage (e.g. tools/architecture-census is excluded on purpose).
//  * ARCHIVED_EVIDENCE_IMPORT  - the importer lives in a registered historical-evidence directory that carries its own README.
//  * INTENTIONAL_SPEC_IMPORT   - the importer is a failure-first contract specification (tests/contract-gap-specs/, header declares SPECIFICATION).
//  * BROKEN_IMPORT             - everything else (a genuine missing connection).
export const ARCHIVED_EVIDENCE_DIRS = Object.freeze({
  'docs/audits/galactic-profiles-v3-audit-scripts/': 'README states the scripts assume a detached worktree and must be adapted before reuse',
  'docs/audits/transaction-integrity/repro/': 'failure-first TX-series reproductions recovered as historical evidence (README.md)',
});
const SPEC_DIR = 'tests/contract-gap-specs/';
function classifyMissingImport(repo, fromPath, resolved) {
  const from = normalize(fromPath);
  const target = resolved?.target;
  if (target) {
    for (const cand of [target, target + '.js', target + '.mjs', target + '/index.js', target + '/index.mjs']) {
      const abs = path.join(repo, cand);
      if (abs.startsWith(path.resolve(repo) + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile())
        return { kind: 'IMPORT_OUTSIDE_GRAPH', severity: 'info', evidence: `target exists on disk (${cand}) but is outside graph coverage; not a missing file` };
    }
  }
  for (const [dir, why] of Object.entries(ARCHIVED_EVIDENCE_DIRS)) {
    if (from.startsWith(dir) && fs.existsSync(path.join(repo, dir, 'README.md')))
      return { kind: 'ARCHIVED_EVIDENCE_IMPORT', severity: 'info', evidence: `archived historical evidence: ${why}` };
  }
  if (from.startsWith(SPEC_DIR)) {
    const head = (repoSource(repo, from) || '').split('\n').slice(0, 3).join('\n');
    if (/failure-first\s+SPECIFICATION/i.test(head))
      return { kind: 'INTENTIONAL_SPEC_IMPORT', severity: 'info', evidence: 'failure-first specification for a proposed, not-yet-approved module (header declares SPECIFICATION)' };
  }
  return null;
}
function finding(id,kind,attrs){return {id,kind,...attrs};}

export function doctorGraph(graph,{repo,includeOrphans=true,includeCycles=true,includeUnusedExports=true,scanSource=true,onlyFiles=[],onlyKinds=[]}={}) {
  if(!repo)throw new Error('doctorGraph requires the repository root');
  const importData=JSON.parse(fs.readFileSync(path.join(graph.dir,'import-graph.json'),'utf8'));
  const duplicationPath=path.join(graph.dir,'duplication.json');
  const duplication=fs.existsSync(duplicationPath)?JSON.parse(fs.readFileSync(duplicationPath,'utf8')):{};
  const lowIndex=new Map();
  for(const r of graph.registry)lowIndex.set(pkey(r.path),r.path);
  graph.lowerPathIndex=lowIndex;
  const all=[];let n=0;const push=(kind,attrs)=>all.push(finding(`D-${String(++n).padStart(5,'0')}`,kind,attrs));
  const unresolved=(importData.unresolvedImports||[]);
  for(const issue of unresolved){
    const r=graph.byPath.get(issue.from)||{path:issue.from};
    const found=resolveLocal(graph,issue.from,issue.spec);
    if(found.status==='resolved')continue; // e.g. ?fresh URL imports that static census doesn't strip
    if(found.status==='external')continue;
    const weight=runtimeWeight(r);
    const suggestion=[...(found.alternatives||[]),...pickSuggestion(graph,found.target||'')].slice(0,5);
    const cls=found.alternatives?.length?null:classifyMissingImport(repo,issue.from,found);
    push(found.alternatives?.length?'IMPORT_CASE_MISMATCH':(cls?.kind||'BROKEN_IMPORT'), {
      file:issue.from,line:null,specifier:issue.spec,importKind:issue.kind,target:found.target||null,
      severity:cls?.severity||weight.severity,confidence:weight.confidence,scope:weight.scope,
      status:'REVIEW_REQUIRED',evidence:cls?cls.evidence:'existing architecture-census unresolved import',suggestions:[...new Set(suggestion)],
      instruction:'Verify whether this is a live module; preserve intentional dynamic URLs and source aliases. Never auto-change an unresolved path.'
    });
  }
  const scannedFiles=new Set();const symbolMemo=new Map();const safeActions=[];
  if(scanSource){
    for(const r of graph.registry){
      if(!jsFile(r.path))continue;
      // scanning only repo files and scripts tests tools, ignoring archived docs/repros
      if(!['scripts/','tests/','tools/'].some(pre=>r.path.startsWith(pre))&&r.path!=='index.js')continue;
      const src=repoSource(repo,r.path);
      if(src==null)continue;
      scannedFiles.add(r.path);
      for(const stmt of scanModuleStatements(src)){
        const resolved=resolveLocal(graph,r.path,stmt.spec);
        if(resolved.status==='missing'){
          const hasAlready=all.some(x=>(x.kind==='BROKEN_IMPORT'||x.kind==='IMPORT_CASE_MISMATCH'||x.kind==='IMPORT_OUTSIDE_GRAPH'||x.kind==='ARCHIVED_EVIDENCE_IMPORT'||x.kind==='INTENTIONAL_SPEC_IMPORT')&&x.file===r.path&&x.specifier===stmt.spec);
          if(!hasAlready){
            const weight=runtimeWeight(r);
            const cls2=resolved.alternatives?.length?null:classifyMissingImport(repo,r.path,resolved);
            push(resolved.alternatives?.length?'IMPORT_CASE_MISMATCH':(cls2?.kind||'BROKEN_IMPORT'),{
              file:r.path,line:stmt.line,specifier:stmt.spec,target:resolved.target,
              severity:cls2?.severity||weight.severity,confidence:'review',scope:weight.scope,status:'REVIEW_REQUIRED',evidence:cls2?cls2.evidence:'literal ESM source scan',
              suggestions:[...(resolved.alternatives||[]),...pickSuggestion(graph,resolved.target)],instruction:'Source scan is lexical; inspect actual module and alias configuration before modifying.'});
          }
          continue;
        }
        if(resolved.status!=='resolved')continue;
        // Direct browser ESM imports generally need explicit JS file extensions.
        // Only deterministic extension-appends can ever become a proposed safe action.
        const raw=stmt.spec.split(/[?#]/,1)[0];
        const ext=path.posix.extname(raw);
        const directTarget=resolved.target;
        if(!ext && stmt.spec===raw && (raw.startsWith('./')||raw.startsWith('../')) && /\.(?:js|mjs)$/.test(directTarget)) {
          const fixed=raw+path.posix.extname(directTarget);
          const strictTarget=path.posix.normalize(path.posix.join(path.posix.dirname(r.path),fixed));
          const safe= strictTarget===directTarget && resolved.candidates?.length===1 && isRuntime(r.path) && !!sourceFile(repo,r.path);
          push('ESM_EXTENSIONLESS',{
            file:r.path,line:stmt.line,specifier:stmt.spec,target:directTarget,
            severity:safe?'medium':'low',confidence:safe?'high':'review',scope:runtimeWeight(r).scope,
            status:safe?'SAFE_FIX_AVAILABLE':'REVIEW_REQUIRED',evidence:'literal relative import resolves only with .js/.mjs suffix',
            proposed:safe?fixed:null,instruction:'Only explicit --apply-safe may apply this syntactic suffix repair; review target module exports separately.'});
          if(safe) safeActions.push({file:r.path,line:stmt.line,start:stmt.start,end:stmt.end,from:stmt.spec,to:fixed,kind:'ADD_ESM_EXTENSION'});
        }
        if(!stmt.named.length&&!stmt.hasDefault)continue;
        for(const sym of [...stmt.named,...(stmt.hasDefault?['default']:[])]){
          const exp=knownExport(graph,repo,directTarget,sym,symbolMemo);
          if(exp.result==='no'&&stmt.parser==='acorn'){
            // Static ESM linking: a named binding the target (and its export-star chain)
            // does not provide is a link-time SyntaxError wherever the module graph loads.
            push('IMPORT_EXPORT_MISMATCH',{
              file:r.path,line:stmt.line,importKind:stmt.kind,symbol:sym,specifier:stmt.spec,target:directTarget,
              severity:runtimeWeight(r).severity,confidence:'review',classification:'CONFIRMED_STATIC',scope:runtimeWeight(r).scope,
              status:'REVIEW_REQUIRED',evidence:'acorn AST: importing module requests a binding absent from the target export table (incl. export-star chain)',
              suggestions:[...(symbolMemo.get(directTarget)?.symbols||[])].slice(0,12),
              instruction:'Confirmed statically, not runtime proof: check whether the importing module is ever loaded, then decide separately whether to fix the import, the export or retire the module. Never automatically rename an imported symbol.'});
          } else if(exp.result!=='yes'){
            push('IMPORT_EXPORT_UNVERIFIED',{
              file:r.path,line:stmt.line,importKind:stmt.kind,symbol:sym,specifier:stmt.spec,target:directTarget,
              severity:'info',confidence:'unknown',classification:'UNVERIFIED',scope:runtimeWeight(r).scope,
              status:'REVIEW_REQUIRED',evidence:exp.reason||(stmt.parser==='acorn'?'unresolved':'importing module parsed only lexically'),
              instruction:'The scanner could not prove the binding present or absent. Not a confirmed mismatch.'});
          }
        }
      }
    }
  }
  if(includeOrphans){
    for(const r of graph.registry){
      if(!isRuntime(r.path)||!jsFile(r.path))continue;
      const reach=r.runtimeReachability;
      if(!['orphan-unreferenced','unreachable-importers-only','string-referenced-only','test-only-import','tool-only-import'].includes(reach))continue;
      const refs=(graph.inbound.get(r.path)||[]);
      const includesDynamic=Boolean(r.dynamicImportPatterns?.length||r.hooks?.length||r.sockets?.length||r.sheetRegistrations);
      push('ORPHAN_CANDIDATE',{
        file:r.path,line:null,severity:'low',confidence:'review',scope:reach,status:'REVIEW_REQUIRED',
        evidence:`census reachability=${reach}; ${refs.length} static/string/test inbound leads`,
        consumers:refs.slice(0,7).map(x=>({from:x.from,kind:x.kind})),
        tests:(r.tests?.direct||[]).slice(0,6),
        hints:includesDynamic?['Has runtime/dynamic registration indicators; higher false-positive risk.']:[],
        instruction:'Zero traced runtime edges does not prove dead code. Inspect Foundry hooks, compendium paths, template registration and runtime probes. No automatic deletion.'});
    }
  }
  if(includeCycles){
    for(const nodes of (importData.staticImportCycles||[]).slice(0,80)){
      const inRuntime=nodes.some(isRuntime);
      push('IMPORT_CYCLE',{file:nodes[0],line:null,severity:inRuntime?'medium':'low',confidence:'high',scope:inRuntime?'runtime-graph':'non-runtime',status:'REVIEW_REQUIRED',
        nodes:nodes.slice(0,50),evidence:'static import strongly connected component from existing census',
        instruction:'Cycle existence is not proof of a bug. Investigate initialization-time effects before splitting.'});
    }
  }
  if(includeUnusedExports){
    for(const u of (duplication.unusedNamedExports||[])){
      if(!u.unusedNamedExports?.length)continue;
      push('UNUSED_EXPORT_CANDIDATE',{file:u.path,line:null,severity:'low',confidence:'review',scope:isRuntime(u.path)?'runtime':'other',status:'REVIEW_REQUIRED',
        symbols:u.unusedNamedExports.slice(0,25),evidence:'census named export has no statically identified importers',
        instruction:'Public macros, dynamic paths, testing, compatibility and reflective access can consume these. Do not auto-delete.'});
    }
  }
  for(const dynamic of (importData.unresolvedDynamicImports||[]).slice(0,100)){
    push('DYNAMIC_IMPORT_UNRESOLVED',{file:dynamic.from,line:null,severity:'info',confidence:'unknown',scope:'dynamic',status:'REVIEW_REQUIRED',
      expression:dynamic.expr,evidence:'nonliteral dynamic import not resolved by static census',
      instruction:'Not an import error. Resolve manually or instrument runtime only when relevant.'});
  }
  let filtered=all;
  if(onlyFiles.length){const set=new Set(onlyFiles.map(normalize));filtered=filtered.filter(f=>set.has(f.file)||f.nodes?.some(n=>set.has(n)));}
  if(onlyKinds.length){const set=new Set(onlyKinds);filtered=filtered.filter(f=>set.has(f.kind));}
  filtered.sort((a,b)=>(sevOrder[a.severity]??9)-(sevOrder[b.severity]??9)||(kindOrder[a.kind]??9)-(kindOrder[b.kind]??9)||a.file.localeCompare(b.file)||(a.line||0)-(b.line||0));
  filtered.forEach((f,i)=>f.id=`D-${String(i+1).padStart(5,'0')}`);
  const histogram={};for(const f of filtered)histogram[f.kind]=(histogram[f.kind]||0)+1;
  const actionable=filtered.filter(f=>f.status==='SAFE_FIX_AVAILABLE');
  return { schema:'swse.architecture-context.doctor/1',graphCommit:graph.auditedCommit,
    evidence:'static source/census diagnostics; not runtime proof',
    summary:{findings:filtered.length,scannedSourceFiles:scannedFiles.size,byKind:histogram,highSeverity:filtered.filter(f=>f.severity==='high').length,safeFixes:actionable.length},
    findings:filtered, safeActions:safeActions.filter(x=>actionable.some(f=>f.file===x.file&&f.line===x.line&&f.specifier===x.from)),
    safety:'No automatic deletion, import symbol substitution, barrel refactoring, or orphan removal. Only explicit opt-in extension-appends may edit source.' };
}

const escapeTable=s=>String(s??'').replaceAll('|','\\|').replace(/\s+/g,' ').slice(0,160);
export function doctorMarkdown(result,{maxFindings=40}={}){
  const s=result.summary;
  const lines=[`# SWSE Architecture Doctor`, '',`**Census:** \`${result.graphCommit}\` (verify freshness separately).`, `**Evidence:** ${result.evidence}.`,
    '',`- **${s.findings}** findings in selected scope; **${s.highSeverity}** high-severity leads; **${s.safeFixes}** syntactically safe extension fixes available.`,
    `- ${s.scannedSourceFiles} local module source files scanned.`,
    ...Object.entries(s.byKind).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`- ${k}: ${v}`),
    '', '## Highest priority findings', '', '| ID | Severity | Type | File / location | Evidence |', '|---|---|---|---|---|'];
  for(const f of result.findings.slice(0,maxFindings)){
    const loc=f.file+(f.line?':'+f.line:'');
    lines.push(`| ${f.id} | ${f.severity} | ${f.kind} | \`${escapeTable(loc)}\` | ${escapeTable(f.specifier||f.symbol||f.evidence)} |`);
  }
  if(result.findings.length>maxFindings)lines.push(`\n**${result.findings.length-maxFindings} further findings omitted.** Use --format json or --out for the full machine-readable inventory.`);
  lines.push('','## Action policy','','- `IMPORT_OUTSIDE_GRAPH`, `ARCHIVED_EVIDENCE_IMPORT`, `INTENTIONAL_SPEC_IMPORT`: classified, still visible; not defects in the live architecture (verify the evidence line).','- `BROKEN_IMPORT` and `IMPORT_EXPORT_MISMATCH`: inspect original source and runtime entrypoint; manual correction after verification.','- `ORPHAN_CANDIDATE` and `UNUSED_EXPORT_CANDIDATE`: review only; **never auto-delete**.','- `ESM_EXTENSIONLESS`: only deterministic suffix additions may be applied on a clean non-default branch using `repair --apply-safe`.','- `IMPORT_CYCLE` and `DYNAMIC_IMPORT_UNRESOLVED`: analysis leads, not confirmed defects.','', '**Nothing is automatically modified by `doctor`.**');
  return lines.join('\n')+'\n';
}
