import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCensus } from '../tools/architecture-context/graph.mjs';
import { doctorGraph, scanModuleStatements } from '../tools/architecture-context/doctor.mjs';
import { acornAvailable } from '../tools/architecture-context/esm-analysis.mjs';
import { applySafeRepairs } from '../tools/architecture-context/repair.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const CLI=path.resolve(HERE,'../tools/architecture-context/cli.mjs');
function write(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);}
function json(file,value){write(file,JSON.stringify(value,null,2)+'\n');}
function git(repo,...args){return execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();}
function run(...args){return execFileSync(process.execPath,[CLI,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']});}
function mkFixture({broken=true,repair=false}={}){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'swse-doctor-test-'));
 const repo=path.join(base,'repo'),cache=path.join(base,'cache');
 fs.mkdirSync(repo,{recursive:true});
 git(repo,'init','-q');
 git(repo,'checkout','-q','-b','review/context-doctor');
 const app='scripts/app.js',lib='scripts/lib.js',barrel='scripts/barrel.js',setup='scripts/setup.js',orphan='scripts/orphan.js',testonly='scripts/testonly.js';
 const data={
  [app]:repair?"import { named } from './lib';\nconsole.log(named);\n":broken?"import { named, missing } from './lib.js';\nimport { named as inherited } from './barrel.js';\nimport './missing.js';\nimport './setup.js';\n":"import { named } from './lib.js';\n",
  [lib]:"export const named = 42;\nexport default function example(){}\n",
  [barrel]:"export * from './lib.js';\n",
  [setup]:"export const done = true;\n",
  [orphan]:"export function old(){return 1;}\n",
  [testonly]:"export const only = 'test';\n",
  'tests/entry.test.mjs':"import { old } from '../scripts/orphan.js?fresh=1';\n",
  'README.md':'test\n',
 };
 for(const [p,s] of Object.entries(data))write(path.join(repo,p),s);
 git(repo,'add','.');git(repo,'-c','user.email=fixture@example.net','-c','user.name=SWSE Fixture','commit','-q','-m','fixture');
 const sha=git(repo,'rev-parse','HEAD');
 const files=[app,lib,barrel,setup,orphan,testonly,'tests/entry.test.mjs'].map(p=>({path:p,primarySystem:'equipment',role:'module',ext:p.split('.').pop(),runtimeReachability:p===orphan?'orphan-unreferenced':p===testonly?'test-only-import':'reachable-static',exports:[],tests:{direct:[],transitiveCount:0,ciTestCount:0},imports:[]}));
 json(path.join(cache,'registry/index.json'),{schema:'swse.architecture-census.registry-index/1',auditedCommit:sha,total:files.length,shards:{sample:files.length}});
 json(path.join(cache,'registry/sample.json'),{schema:'swse.architecture-census.registry/1',auditedCommit:sha,shard:'sample',count:files.length,files});
 const unresolved=broken?[{from:app,spec:'./missing.js',kind:'static'},{from:'tests/entry.test.mjs',spec:'../scripts/orphan.js?fresh=1',kind:'dynamic'}]:[];
 json(path.join(cache,'import-graph.json'),{schema:'swse.architecture-census.import-graph/1',auditedCommit:sha,edges:[[app,lib,'static'],[app,barrel,'static'],[barrel,lib,'reexport'],['tests/entry.test.mjs',orphan,'dynamic']],unresolvedImports:unresolved,staticImportCycles:[[app,barrel,lib]],unresolvedDynamicImports:[{from:app,expr:'expression'}]});
 json(path.join(cache,'reachability.json'),{schema:'swse.architecture-census.reachability/1',auditedCommit:sha,roots:['index.js']});
 json(path.join(cache,'state-writers.json'),{schema:'swse.architecture-census.state-writers/1',auditedCommit:sha,sites:[]});
 json(path.join(cache,'registrations.json'),{schema:'swse.architecture-census.registrations/1',auditedCommit:sha,hooks:[],settings:[],sheets:[],sockets:[]});
 json(path.join(cache,'duplication.json'),{schema:'swse.architecture-census.duplication/1',auditedCommit:sha,unusedNamedExports:[{path:orphan,unusedNamedExports:['old']} ]});
 json(path.join(cache,'context-meta.json'),{schema:'swse.architecture-context.cache/1',sha,indexCommit:sha,digest:crypto.createHash('sha256').update('').digest('hex'),dirty:false});
 return {base,repo,cache,sha,app,lib,orphan,dispose:()=>fs.rmSync(base,{recursive:true,force:true})};
}

test('scanner separates side-effect imports, named/default imports, re-exports and comments',()=>{
 const statements=scanModuleStatements(`import './one.js';\nimport X, {foo as bar} from './two';\nexport * from './three.js';\nexport {z as alias} from './four.js';\n// import Q from './should-not-appear.js';\n/*\nimport B from './blocked.js';\n*/\n`);
 assert.deepEqual(statements.map(x=>x.spec),['./one.js','./two','./three.js','./four.js']);
 assert.deepEqual(statements[1].named,['foo']);
 assert.equal(statements[1].hasDefault,true);
 assert.deepEqual(statements[3].named,['z']);
});

test('doctor includes real broken import, symbol mismatch, cycles and review-only orphan leads',()=>{
 const f=mkFixture();try{
  const result=doctorGraph(loadCensus(f.cache),{repo:f.repo});
  assert.ok(result.findings.some(x=>x.kind==='BROKEN_IMPORT'&&x.specifier==='./missing.js'));
  assert.ok(result.findings.some(x=>x.kind===(acornAvailable()?'IMPORT_EXPORT_MISMATCH':'IMPORT_EXPORT_UNVERIFIED')&&x.symbol==='missing'),'missing symbol is confirmed with acorn, otherwise only unverified');
  assert.ok(!result.findings.some(x=>x.specifier?.includes('fresh=1')),'cache-busting URL is resolvable');
  assert.ok(!result.findings.some(x=>x.kind==='IMPORT_EXPORT_MISMATCH'&&x.symbol==='named'&&x.target===f.lib));
  assert.ok(result.findings.some(x=>x.kind==='ORPHAN_CANDIDATE'&&x.file===f.orphan));
  assert.ok(result.findings.some(x=>x.kind==='UNUSED_EXPORT_CANDIDATE'));
  assert.ok(result.findings.some(x=>x.kind==='IMPORT_CYCLE'));
  assert.ok(result.findings.every(x=>x.kind!=='ORPHAN_CANDIDATE'||x.status==='REVIEW_REQUIRED'));
 }finally{f.dispose();}
});

test('doctor --format json produces actionable inventories; scoped Markdown is bounded',()=>{
 const f=mkFixture();try{
  const j=JSON.parse(run('doctor','--repo',f.repo,'--census-dir',f.cache,'--format','json'));
  assert.ok(j.summary.findings>=5);assert.equal(j.stale,false);
  const md=run('doctor','--repo',f.repo,'--census-dir',f.cache,'--kind','ORPHAN_CANDIDATE','--max-findings','1');
  assert.match(md,/ORPHAN_CANDIDATE/);assert.doesNotMatch(md,/\| D-\d+ \| \w+ \| BROKEN_IMPORT \|/);
  const status=execFileSync('git',['status','--porcelain'],{cwd:f.repo,encoding:'utf8'});
  assert.equal(status,'');
 }finally{f.dispose();}
});

test('repair is read-only by default and can apply only safe extension append on clean review branch',()=>{
 const f=mkFixture({broken:false,repair:true});try{
  const before=fs.readFileSync(path.join(f.repo,f.app),'utf8');
  const result=JSON.parse(run('repair','--repo',f.repo,'--cache-dir',f.cache,'--format','json'));
  assert.equal(result.summary.safeFixes,1);
  assert.equal(fs.readFileSync(path.join(f.repo,f.app),'utf8'),before);
  const applied=JSON.parse(run('repair','--repo',f.repo,'--cache-dir',f.cache,'--format','json','--apply-safe'));
  assert.equal(applied.applied.applied,1);
  assert.equal(fs.readFileSync(path.join(f.repo,f.app),'utf8'),"import { named } from './lib.js';\nconsole.log(named);\n");
  assert.equal(git(f.repo,'diff','--name-only'),f.app);
 }finally{f.dispose();}
});

test('repair blocks edits on dirty checkout and default branch',()=>{
 const f=mkFixture({broken:false,repair:true});try{
  const report=doctorGraph(loadCensus(f.cache),{repo:f.repo});
  write(path.join(f.repo,'README.md'),'dirty!\n');
  assert.throws(()=>applySafeRepairs(f.repo,report,{indexCommit:f.sha}),/dirty|staged/i);
  git(f.repo,'checkout','--','README.md');
  git(f.repo,'branch','-m','main');
  assert.throws(()=>applySafeRepairs(f.repo,report,{indexCommit:f.sha}),/main\/master/);
 }finally{f.dispose();}
});

test('repair blocks stale/explicit historical indexes and invalid branch flags',()=>{
 const f=mkFixture({broken:false,repair:true});try{
  assert.throws(()=>run('repair','--repo',f.repo,'--census-dir',f.cache,'--apply-safe'),/Command failed/);
  write(path.join(f.repo,'README.md'),'dirty\n');
  assert.throws(()=>run('repair','--repo',f.repo,'--cache-dir',f.cache,'--allow-stale','--apply-safe'),/Command failed/);
 }finally{f.dispose();}
});

test('diagnostics do not claim import statements inside multiline templates or comments',()=>{
 const code="const demo = `\nimport {a} from './fake.js';\n`;\n/*\nimport {b} from './also-fake.js';\n*/\nimport { real } from './real.js';\n";
 const r=scanModuleStatements(code);
 assert.deepEqual(r.map(x=>x.spec),['./real.js']);
});

test('a failed post-fix syntax check rolls back all source edits',()=>{
 const f=mkFixture({broken:false,repair:true});try{
  const p=path.join(f.repo,f.app);
  const original=fs.readFileSync(p,'utf8').replace('console.log(named);','function bad( {');
  write(p,original);
  git(f.repo,'add','scripts/app.js');git(f.repo,'-c','user.email=fixture@example.net','-c','user.name=SWSE Fixture','commit','-q','-m','invalid fixture');
  const sha=git(f.repo,'rev-parse','HEAD');
  for(const rel of ['registry/index.json','registry/sample.json','import-graph.json']){
   const file=path.join(f.cache,rel),data=JSON.parse(fs.readFileSync(file,'utf8'));
   data.auditedCommit=sha;json(file,data);
  }
  const report=doctorGraph(loadCensus(f.cache),{repo:f.repo});
  assert.equal(report.summary.safeFixes,1);
  assert.equal(report.safeActions.length,1,'expected deterministic action for rollback test');
  assert.throws(()=>applySafeRepairs(f.repo,report,{indexCommit:sha}),/Validation failed/);
  assert.equal(fs.readFileSync(p,'utf8'),original,'rollback restored the original invalid source byte-for-byte');
  assert.equal(git(f.repo,'status','--porcelain'),'');
 }finally{f.dispose();}
});

test('doctor --fail-on high exits nonzero only for a high-confidence runtime broken import',()=>{
 const f=mkFixture();try{
  const p=path.join(f.cache,'import-graph.json'),d=JSON.parse(fs.readFileSync(p,'utf8'));
  d.unresolvedImports=[{from:f.app,spec:'./missing.js',kind:'static'}];
  json(p,d);
  assert.throws(()=>run('doctor','--repo',f.repo,'--census-dir',f.cache,'--fail-on','high'),/Command failed/);
  const code=JSON.parse(run('doctor','--repo',f.repo,'--census-dir',f.cache,'--format','json'));
  assert.ok(code.summary.highSeverity>=1);
 }finally{f.dispose();}
});
