#!/usr/bin/env node
/**
 * Task-oriented context from existing SWSE architectural census.
 * Read-only by default; only explicit repair --apply-safe can edit syntactically resolvable import suffixes. No network access or third-party dependencies.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCensus, queryGraph, impactGraph } from './graph.mjs';
import { discoverUIActions } from './actions.mjs';
import { renderMarkdown, impactMarkdown, renderDiagram } from './report.mjs';
import { doctorGraph, doctorMarkdown } from './doctor.mjs';
import { applySafeRepairs } from './repair.mjs';
import { publishSnapshot, checkSnapshot, rebuildCheck } from './publish.mjs';
import { GENERATED_DIR, scanSkeleton, writeSkeletonArtifacts, readSkeleton, readSkeletonDiff, renderSkeletonMarkdown, renderSkeletonSummary, renderSkeletonDiff, renderSkeletonCsv, treeSkeleton } from './skeleton.mjs';

const scriptDir=path.dirname(fileURLToPath(import.meta.url));
const defaultRepo=path.resolve(scriptDir,'../..');
const help=`SWSE V2 architecture context tool (read-only game code)

Usage:
  node tools/architecture-context/cli.mjs build [--repo PATH] [--cache-dir PATH]
  node tools/architecture-context/cli.mjs query --query "equipment drag and drop to hand" [--no-auto-refresh]
  node tools/architecture-context/cli.mjs publish [--check [--rebuild]]   # permanent snapshot in docs/architecture/generated
  node tools/architecture-context/cli.mjs impact --file scripts/engine/inventory/InventoryEngine.js
  node tools/architecture-context/cli.mjs diagram --query "level up" [--out FILE]
  node tools/architecture-context/cli.mjs stats
  node tools/architecture-context/cli.mjs skeleton                         # concise folder map, auto-refreshed
  node tools/architecture-context/cli.mjs skeleton --format full-md --out "$env:TEMP\swse-repo-skeleton.md"
  node tools/architecture-context/cli.mjs skeleton --format json --out "$env:TEMP\swse-repo-skeleton.json"
  node tools/architecture-context/cli.mjs skeleton --format csv --out "$env:TEMP\swse-repo-skeleton.csv"
  node tools/architecture-context/cli.mjs skeleton --format tree --depth 4 --include-files
  node tools/architecture-context/cli.mjs skeleton --format diff          # previous snapshot vs current
  node tools/architecture-context/cli.mjs doctor [--format json] [--kind BROKEN_IMPORT] [--file PATH]
  node tools/architecture-context/cli.mjs doctor --fail-on high
  node tools/architecture-context/cli.mjs repair                    # read-only plan
  node tools/architecture-context/cli.mjs repair --apply-safe       # explicit local edits on clean review branch

Options:
  --repo PATH           Local git repository root (defaults to script's repo root)
  --cache-dir PATH      Generated census cache (default: OS temp folder per repository)
  --refresh             Force a full rebuild even when the cache is fresh
  --no-auto-refresh     Fail closed on a missing/stale index; do not rebuild automatically
  --query TEXT          Natural-language search
  --kind TYPE           Filter doctor findings by category (repeatable)
  --max-findings N      Maximum doctor findings / skeleton changes shown (default 40)
  --scope PATH          For skeleton Markdown/tree only, limit display to a subdirectory
  --include-files       Show file names inside the skeleton folder tree
  --fail-on high        With doctor: exit nonzero on high-confidence, high-severity runtime import findings
  --apply-safe          With repair: apply ONLY uniquely resolved .js/.mjs suffix additions to local source
  --action NAME         Literal data-action value or selector:data-eqw-...
  --file PATH           Focus file (repeatable in query; required in impact)
  --depth 0..3          Static graph neighborhood depth (query default 1, impact default 2)
  --max-files N         Max implementation files (default 18)
  --max-tokens N        Approximate Markdown report budget (default 2500)
  --format md|json      Output format, default md; skeleton also supports tree, diff, csv, full-md
  --mermaid             Append a small diagram to Markdown query report, if space permits
  --out PATH            Write report at path; otherwise print to stdout (explicit in-repo outputs will dirty git)
  --census-dir PATH     Explicit census location (default is generated cache)
  --baseline            Read historic committed census; requires --allow-stale
  --allow-stale         Explicitly allow out-of-date index; result is flagged STALE
  --help                Show this usage

Safety: queries/doctor/repair/skeleton auto-refresh stale/missing caches into an external temp directory.
Skeleton inventories Git tracked plus non-ignored untracked files; automatic exports stay outside git.
Doctor never changes source. Repair is preview-only unless --apply-safe is explicitly provided;
it never deletes orphan candidates, renames import/export symbols, commits, or pushes.
Explicit --baseline/--census-dir never auto-refresh. The index is static evidence, NOT runtime certification.
`;

function parseArgv(args){
  const command=args[0]&&!args[0].startsWith('--')?args.shift():'query';
  const opts={file:[],kind:[]};
  const flags=new Set(['check','rebuild','refresh','no-auto-refresh','baseline','allow-stale','mermaid','help','apply-safe','include-files']);
  while(args.length){
    const k=args.shift();
    if(!k.startsWith('--'))throw new Error(`Unexpected argument: ${k}`);
    const name=k.slice(2);
    if(flags.has(name)){opts[name]=true;continue;}
    if(!['repo','cache-dir','query','action','file','kind','max-findings','fail-on','depth','max-files','max-tokens','format','out','census-dir','scope'].includes(name))throw new Error(`Unknown option: ${k}`);
    const v=args.shift(); if(!v || v.startsWith('--'))throw new Error(`Missing value for ${k}`);
    if(name==='file'||name==='kind')opts[name].push(v);else opts[name]=v;
  }
  return {command,opts};
}
function execGit(repo,...args){
  try{return execFileSync('git',args,{cwd:repo,encoding:'utf8',maxBuffer:30_000_000,stdio:['ignore','pipe','pipe']}).trim();}
  catch(e){throw new Error(`Git failed (${args.join(' ')}): ${e.stderr?.toString().trim()||e.message}`)}
}
/**
 * Fingerprint the actual index + changed working-tree bytes, rather than just
 * names/status. `git status --porcelain` can stay identical while a dirty
 * tracked source file is edited repeatedly, which would otherwise let a stale
 * graph masquerade as fresh. Streams changed files in bounded chunks.
 *
 * A clean worktree intentionally retains the v1 SHA256("") fingerprint.
 */
const EXCLUDE_GENERATED=['--','.',`:(exclude)${GENERATED_DIR}`];
function repoFingerprint(repo){
  const sha=execGit(repo,'rev-parse','HEAD');
  // The published snapshot (docs/architecture/generated) is excluded so publishing cannot make the graph stale.
  const porcelain=execGit(repo,'status','--porcelain','--untracked-files=all',...EXCLUDE_GENERATED);
  const hash=crypto.createHash('sha256').update(porcelain);
  if(!porcelain)return {sha,digest:hash.digest('hex'),dirty:false};
  // Staged file blobs can change while their porcelain status stays the same.
  const staged=execGit(repo,'diff','--cached','--raw','-z',...EXCLUDE_GENERATED);
  hash.update('\0STAGED\0').update(staged);
  // The same modified path can be edited many times without a git-status change.
  const dirtyFiles=[...new Set(execGit(repo,'ls-files','-m','-d','-o','--exclude-standard','-z',...EXCLUDE_GENERATED).split('\0').filter(Boolean))].sort();
  const chunk=Buffer.allocUnsafe(256*1024);
  for(const rel of dirtyFiles){
    hash.update('\0FILE\0').update(rel).update('\0');
    const full=path.resolve(repo,rel);
    // Never read outside the repository, including a user-supplied symlink.
    if(full!==repo&&!full.startsWith(repo+path.sep))throw new Error(`Unsafe tracked path: ${rel}`);
    let st;
    try{st=fs.lstatSync(full)}catch(e){if(e.code==='ENOENT'){hash.update('DELETED');continue;}throw e;}
    if(st.isSymbolicLink()){hash.update('SYMLINK').update(fs.readlinkSync(full));continue;}
    if(!st.isFile()){hash.update('NOT_FILE').update(String(st.mode));continue;}
    const fd=fs.openSync(full,'r');
    try{
      for(;;){const n=fs.readSync(fd,chunk,0,chunk.length,null);if(!n)break;hash.update(chunk.subarray(0,n));}
    }finally{fs.closeSync(fd);}
  }
  return {sha,digest:hash.digest('hex'),dirty:true};
}
function defaultCache(repo){
  const key=crypto.createHash('sha256').update(path.resolve(repo)).digest('hex').slice(0,16);
  return path.join(os.tmpdir(),'swse-architecture-context',key);
}
function indexCurrent(repo,cache){
  if(!fs.existsSync(path.join(repo,'tools','architecture-census','build-census.mjs')))
    throw new Error('Existing tools/architecture-census/build-census.mjs is required. Run this inside the SWSE repository.');
  const rel=path.relative(repo,cache);
  if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))
    throw new Error('Use a cache directory OUTSIDE the repository to avoid polluting indexed git state.');
  fs.mkdirSync(cache,{recursive:true});
  const before=repoFingerprint(repo);
  let previousSkeleton=null;
  try{previousSkeleton=readSkeleton(cache);}catch(e){if(e.code!=='ENOENT')throw e;}
  // Existing generator is single source of static evidence. No new scanner authority.
  const generatorOutput=execFileSync(process.execPath,[path.join(repo,'tools','architecture-census','build-census.mjs'),'--current','--out',cache],
    {cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:600_000,maxBuffer:40_000_000});
  // Keep stdout reserved for machine-readable context output (--format json).
  if(generatorOutput.trim()) process.stderr.write(`Census generator: ${generatorOutput.trim()}\n`);
  const actionGraph=discoverUIActions(repo,loadCensus(cache).registry);
  fs.writeFileSync(path.join(cache,'ui-action-leads.json'),JSON.stringify(actionGraph,null,2)+'\n');
  const fingerprint=repoFingerprint(repo);
  if(before.sha!==fingerprint.sha||before.digest!==fingerprint.digest)
    throw new Error('Repository changed while building the index. Rerun after edits settle; a mixed snapshot will not be certified.');
  const graph=loadCensus(cache);
  if(graph.auditedCommit!==fingerprint.sha)throw new Error('Census HEAD differs from git HEAD. Rerun build after repository changes settle.');
  const skeleton=scanSkeleton(repo,{registry:graph.registry,commit:fingerprint.sha,digest:fingerprint.digest});
  const delta=writeSkeletonArtifacts(cache,{current:skeleton,previous:previousSkeleton});
  const after=repoFingerprint(repo);
  if(after.sha!==fingerprint.sha||after.digest!==fingerprint.digest)
    throw new Error('Repository changed while building the skeleton. Rerun to avoid a mixed inventory snapshot.');
  const metadata={schema:'swse.architecture-context.cache/1',...fingerprint,indexCommit:graph.auditedCommit,files:graph.registry.length,edges:graph.edges.length,skeletonFiles:skeleton.files.length,skeletonDirectories:skeleton.directories.length,skeletonChanges:delta.summary,createdAt:new Date().toISOString()};
  fs.writeFileSync(path.join(cache,'context-meta.json'),JSON.stringify(metadata,null,2)+'\n');
  return metadata;
}
function verifyCache(repo,cache,allowStale){
  const graph=loadCensus(cache), fp=repoFingerprint(repo);
  let meta=null;
  try{meta=JSON.parse(fs.readFileSync(path.join(cache,'context-meta.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const reasons=[];
  if(graph.auditedCommit!==fp.sha)reasons.push(`index commit ${graph.auditedCommit.slice(0,12)} differs from HEAD ${fp.sha.slice(0,12)}`);
  if(!meta)reasons.push('no build metadata: cannot verify worktree freshness');
  else if(meta.digest!==fp.digest)reasons.push('working tree changed since index build');
  if(graph.censusIntegrity!=='consistent')reasons.push('mixed census schema/commit evidence');
  if(reasons.length&&!allowStale)throw new Error('Stale/unverifiable census: '+reasons.join('; ')+'. Rebuild with `build` or `--refresh`, or explicitly use `--allow-stale` for historical reference.');
  return {graph, fp, meta, stale:reasons.length>0, reasons};
}
function renderPublishCheck(r){
  if(r.ok)return `Published architecture snapshot is current and consistent (${r.manifest.source.state} at generation; source tree ${r.manifest.source.treeDigest.slice(0,16)}…).\n`;
  return `Published architecture snapshot is NOT verified:\n${r.problems.map(p=>`  - ${p.kind}: ${p.detail}`).join('\n')}\nRun \`node tools/architecture-context/cli.mjs publish\` after source changes settle.\n`;
}
function positiveInteger(value,fallback,limit){
  if(value==null)return fallback;
  if(!/^\d+$/.test(String(value))||Number(value)>limit||Number(value)<0)throw new Error(`Expected integer 0..${limit}, got ${value}`);
  return Number(value);
}
function printOrWrite(text,out){
  if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,text);process.stderr.write(`Wrote ${path.resolve(out)}\n`)}else process.stdout.write(text);
}
export function runCLI(argv=process.argv.slice(2)){
  const {command,opts}=parseArgv([...argv]);
  if(opts.help){process.stdout.write(help);return;}
  if(!['build','query','impact','diagram','stats','doctor','repair','skeleton','publish'].includes(command))throw new Error(`Unknown command: ${command}`);
  const repo=path.resolve(opts.repo||defaultRepo);
  const cache=path.resolve(opts['cache-dir']||defaultCache(repo));
  if(opts.baseline&&opts['census-dir'])throw new Error('Choose either --baseline or --census-dir');
  if(command==='skeleton'&&(opts.baseline||opts['census-dir']||opts['allow-stale']))throw new Error('skeleton requires a current, verified checkout; historical/custom/stale censuses are not a filesystem snapshot.');
  if(opts.baseline&&!opts['allow-stale'])throw new Error('The committed baseline is historical. Add --allow-stale explicitly.');
  const census=opts.baseline?path.join(repo,'data','audits','architecture-census'):path.resolve(opts['census-dir']||cache);
  if(command==='publish'){
    if(opts.baseline||opts['census-dir']||opts['allow-stale'])throw new Error('publish requires a current, verified checkout; historical/custom/stale censuses cannot be published.');
    if(opts.rebuild&&!opts.check)throw new Error('--rebuild only applies to publish --check');
    if(opts.check&&!opts.rebuild){
      const r=checkSnapshot({repo});
      printOrWrite(opts.format==='json'?JSON.stringify(r,null,2)+'\n':renderPublishCheck(r),opts.out);
      if(!r.ok)process.exitCode=3;
      return;
    }
  }
  if(command==='build'){
    if(opts.baseline||opts['census-dir'])throw new Error('build always generates a current census; use --cache-dir to set its output');
    const result=indexCurrent(repo,cache);
    printOrWrite(JSON.stringify({cacheDir:cache,...result},null,2)+'\n',opts.out);
    return;
  }
  if(opts.refresh){
    if(opts.baseline||opts['census-dir'])throw new Error('--refresh cannot be combined with --baseline or --census-dir');
    indexCurrent(repo,cache);
  }
  // Query/impact/diagram/stats/skeleton automatically heal a missing or stale default
  // cache on their next invocation. Explicit historic/custom indexes and
  // intentional --allow-stale always remain read-only.
  const canAutoRefresh=!opts.refresh&&!opts['no-auto-refresh']&&!opts.baseline&&!opts['census-dir']&&!opts['allow-stale'];
  let checked;
  try{checked=verifyCache(repo,census,!!opts['allow-stale']);}
  catch(error){
    if(!canAutoRefresh)throw error;
    process.stderr.write(`Refreshing missing/stale SWSE context index (${error.message})\n`);
    indexCurrent(repo,cache);
    checked=verifyCache(repo,census,false);
  }
  if(command==='skeleton'||command==='publish'){
    let missing=false;
    try{readSkeleton(cache);readSkeletonDiff(cache);}catch(e){if(e.code==='ENOENT')missing=true;else throw e;}
    if(missing){
      if(opts['no-auto-refresh'])throw new Error('Skeleton artifacts are missing. Run `build` or remove --no-auto-refresh.');
      process.stderr.write('Generating missing repository skeleton artifacts.\n');
      indexCurrent(repo,cache);
      checked=verifyCache(repo,census,false);
    }
  }
  const {graph,fp,stale,reasons}=checked;
  const maxTokens=positiveInteger(opts['max-tokens'],2500,20_000);
  const maxFiles=positiveInteger(opts['max-files'],18,200);
  const depth=positiveInteger(opts.depth,command==='skeleton'?3:command==='impact'?2:1,command==='skeleton'?20:5);
  const legalFormats=command==='skeleton'?['md','json','tree','diff','csv','full-md']:['md','json'];
  if(opts.format&&!legalFormats.includes(opts.format))throw new Error('--format must be '+legalFormats.join(', '));
  if(opts['apply-safe']&&command!=='repair')throw new Error('--apply-safe only works with repair');
  if(opts['fail-on']&&!(command==='doctor'&&opts['fail-on']==='high'))throw new Error('--fail-on only supports doctor --fail-on high');
  const metadata={snapshotCommit:graph.auditedCommit,currentHead:fp.sha,dirty:fp.dirty,stale,reasons};
  let result,output;
  if(command==='publish'){
    const skeleton=readSkeleton(cache);
    if(skeleton.snapshotCommit!==fp.sha||skeleton.worktreeDigest!==fp.digest)throw new Error('Working skeleton differs from the current checkout; re-run with --refresh.');
    if(opts.check){
      const r=checkSnapshot({repo}),deep=rebuildCheck({repo,graph,skeleton});
      if(!deep.equivalent){r.ok=false;r.problems.push({kind:'REBUILD_MISMATCH',detail:`published files differ from a fresh regeneration: ${deep.differing.join(', ')||'tree digest mismatch'}`});}
      printOrWrite(opts.format==='json'?JSON.stringify({...r,deep},null,2)+'\n':renderPublishCheck(r)+(deep.equivalent?'Fresh regeneration is byte-identical to the published artifacts.\n':''),opts.out);
      if(!r.ok)process.exitCode=3;
      return;
    }
    const r=publishSnapshot({repo,graph,skeleton});
    result=r;
    output=opts.format==='json'?JSON.stringify({changed:r.changed,state:r.state,verify:{ok:r.verify.ok,problems:r.verify.problems},totals:r.manifest.totals,doctor:r.manifest.doctor},null,2)+'\n'
      :`Published architecture snapshot (${r.state}) to ${GENERATED_DIR}/\n`+(r.changed.length?r.changed.map(c=>`  ${c.status}: ${c.file}`).join('\n'):'  No files changed: snapshot already describes this source tree.')+`\nTotals: ${JSON.stringify(r.manifest.totals)}\nDoctor: ${r.manifest.doctor.findings} findings (${r.manifest.doctor.highSeverity} high)\nVerification: ${r.verify.ok?'ok':'PROBLEMS '+JSON.stringify(r.verify.problems)}\nNothing was committed or pushed.\n`;
    if(!r.verify.ok)process.exitCode=3;
  } else if(command==='skeleton'){
    const skeleton=readSkeleton(cache),delta=readSkeletonDiff(cache);
    if(skeleton.snapshotCommit!==fp.sha || skeleton.worktreeDigest!==fp.digest)
      throw new Error('Skeleton fingerprint differs from current Git checkout; re-run with --refresh.');
    const scope=opts.scope||'';
    if(opts.format==='json'){
      if(scope)throw new Error('--scope is not supported for full JSON output; query the full inventory and filter by path.');
      output=JSON.stringify(skeleton,null,2);
    }else if(opts.format==='csv'){
      if(scope)throw new Error('--scope is not supported for CSV output; export the full census.');
      output=renderSkeletonCsv(skeleton);
    }else if(opts.format==='diff'){
      if(scope)throw new Error('--scope is not supported with skeleton --format diff.');
      output=renderSkeletonDiff(delta,{limit:positiveInteger(opts['max-findings'],80,10000)});
    }else if(opts.format==='tree')output=treeSkeleton(skeleton,{scope,depth,includeFiles:!!opts['include-files']});
    else if(opts.format==='full-md')output=renderSkeletonMarkdown(skeleton,{scope,depth,showFiles:!!opts['include-files']});
    else output=renderSkeletonSummary(skeleton,{scope,depth,showFiles:!!opts['include-files'],cacheDir:cache,delta});
  } else if(command==='doctor' || command==='repair'){
    if(opts['apply-safe']&&(opts.baseline||opts['census-dir']||opts['allow-stale']||stale))
      throw new Error('Safe repair requires a CURRENT verified index, not a historical/stale/custom census.');
    const maxFindings=positiveInteger(opts['max-findings'],40,1000);
    result={...metadata,...doctorGraph(graph,{repo,onlyFiles:opts.file,onlyKinds:opts.kind})};
    const applied=command==='repair'&&opts['apply-safe']
      ?applySafeRepairs(repo,result,{indexCommit:graph.auditedCommit}):null;
    if(applied) result.applied=applied;
    output=opts.format==='json'?JSON.stringify(result,null,2):doctorMarkdown(result,{maxFindings});
    if(applied && opts.format!=='json') output+='\n## Safe repair result\n\n'+JSON.stringify(applied,null,2)+'\n';
    if(stale&&opts.format!=='json') output=`> **STALE INDEX:** ${reasons.join('; ')}. Historical leads only.\n\n`+output;
    if(opts['fail-on']==='high' && result.findings.some(f=>f.severity==='high'&&f.confidence==='high'&&f.scope==='reachable-runtime')) process.exitCode=2;
  } else if(command==='stats'){
    result={...metadata,censusDir:census,files:graph.registry.length,edges:graph.edges.length,writerFiles:graph.writers.size,warning:'Graph evidence is static, not Foundry-tested.'};
    output=opts.format==='json'?JSON.stringify(result,null,2):`# SWSE Context Index\n\n- Census: \`${census}\`\n- Files: ${result.files}\n- Edges: ${result.edges}\n- Writer site files: ${result.writerFiles}\n- Census SHA: \`${graph.auditedCommit}\`\n- ${stale?'STALE: '+reasons.join('; '):'Freshness verified against HEAD and working tree status'}\n`;
  } else if(command==='impact'){
    if(opts.file.length!==1)throw new Error('impact needs exactly one --file');
    result={...metadata,...impactGraph(graph,opts.file[0],{depth,maxFiles})};
    output=opts.format==='json'?JSON.stringify(result,null,2):impactMarkdown(result,{maxTokens});
  } else {
    if(!opts.query&&!opts.file.length&&!opts.action)throw new Error('query/diagram require --query, --file, or --action');
    const graphResult=queryGraph(graph,{query:opts.query||'',focus:opts.file,action:opts.action||'',maxFiles,depth});
    result={...metadata,...graphResult};
    if(command==='diagram')output=renderDiagram(result,{maxNodes:Math.min(maxFiles,25)});
    else if(opts.format==='json')output=JSON.stringify(result,(key,value)=>key==='entry'?undefined:value,2);
    else output=renderMarkdown(result,{maxTokens,includeDiagram:!!opts.mermaid});
    if(stale&&opts.format!=='json')output=`> **STALE INDEX:** ${reasons.join('; ')}. For historical navigation only.\n\n`+output;
  }
  printOrWrite(output+(output.endsWith('\n')?'':'\n'),opts.out);
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{runCLI()}catch(e){process.stderr.write(`SWSE context error: ${e.message}\n`);process.exitCode=1;}
}
