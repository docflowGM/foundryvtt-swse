import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadCensus, queryGraph, impactGraph, matchDomains } from '../tools/architecture-context/graph.mjs';
import { renderDiagram, renderMarkdown } from '../tools/architecture-context/report.mjs';
import { discoverUIActions } from '../tools/architecture-context/actions.mjs';

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const CLI=path.resolve(__dirname,'../tools/architecture-context/cli.mjs');
function writeJson(p,v){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');}
function invoke(...args){return execFileSync(process.execPath,[CLI,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']});}
function file(pathName, domain, props={}){
  return {path:pathName,primarySystem:domain,role:props.role||'module',ext:pathName.split('.').at(-1),
  runtimeReachability:props.reach||'reachable-static',exports:props.exports||[],classes:props.classes||[],
  tests:{direct:props.tests||[],transitiveCount:0,ciTestCount:0},...props};
}
function fixture(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'swse-context-test-'));
 const repo=path.join(temp,'repo'),cache=path.join(temp,'cache');
 fs.mkdirSync(repo,{recursive:true});
 execFileSync('git',['init','-q'],{cwd:repo});
 fs.writeFileSync(path.join(repo,'README.md'),'sample\n');
 execFileSync('git',['add','README.md'],{cwd:repo});
 execFileSync('git',['-c','user.email=test@example.net','-c','user.name=SWSE Test','commit','-q','-m','fixture'],{cwd:repo});
 const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim();
 const ps={
  ui:'scripts/sheets/v2/character-sheet/equipment-workspace-ui.js',
  actor:'scripts/governance/actor-engine/actor-engine.js',
  engine:'scripts/engine/inventory/InventoryEngine.js',
  templ:'templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs',
  test:'tests/equipment-workspace.test.mjs',
  user:'scripts/apps/progression-framework/shell/progression-shell.js',
  contract:'docs/architecture/v2-contracts/B-EQP-equipment.md',
 };
 const rows=[
  file(ps.ui,'equipment',{exports:['bindEquipmentWorkspace'],tests:[ps.test],templatesReferenced:[ps.templ]}),
  file(ps.actor,'actor-core',{exports:['ActorEngine']}),
  file(ps.engine,'equipment',{exports:['InventoryEngine','requestWeaponPosture'],tests:[ps.test]}),
  file(ps.templ,'ui-shell',{role:'presentation-template',referencedBy:[ps.ui]}),
  file(ps.test,'testing',{role:'test',reach:'test-only-import'}),
  file(ps.user,'progression',{exports:['ProgressionShell']}),
  file(ps.contract,'documentation',{role:'evidence-or-doc',reach:'doc-only'}),
 ];
 writeJson(path.join(cache,'registry/index.json'),{schema:'swse.architecture-census.registry-index/1',auditedCommit:sha,total:rows.length,shards:{sample:rows.length}});
 writeJson(path.join(cache,'registry/sample.json'),{schema:'swse.architecture-census.registry/1',auditedCommit:sha,shard:'sample',count:rows.length,files:rows});
 writeJson(path.join(cache,'import-graph.json'),{schema:'swse.architecture-census.import-graph/1',auditedCommit:sha,edgeCount:3,edges:[[ps.ui,ps.engine,'static'],[ps.engine,ps.actor,'static'],[ps.test,ps.ui,'static']]});
 writeJson(path.join(cache,'state-writers.json'),{schema:'swse.architecture-census.state-writers/1',auditedCommit:sha,sites:[[ps.engine,123,'update','actor-like','actor','equipment','reachable-static']]});
 writeJson(path.join(cache,'registrations.json'),{schema:'swse.architecture-census.registrations/1',auditedCommit:sha,hooks:[],settings:[],sheets:[],globals:[],sockets:[]});
 writeJson(path.join(cache,'reachability.json'),{schema:'swse.architecture-census.reachability/1',auditedCommit:sha,roots:['index.js']});
 const digest=crypto.createHash('sha256').update('').digest('hex');
 writeJson(path.join(cache,'context-meta.json'),{schema:'swse.architecture-context.cache/1',sha,indexCommit:sha,digest,dirty:false});
 return {repo,cache,sha,ps,remove:()=>fs.rmSync(temp,{recursive:true,force:true})};
}

test('categorizes actual task language into mechanical and UI domains',()=>{
 const domains=matchDomains('Drag weapon equipment to right hand in Holopad');
 assert.ok(domains.some(([d])=>d==='equipment'));
 assert.ok(domains.some(([d])=>d==='ui-shell'));
});

test('loads existing census schema, ranks candidates, identifies tests and static references',()=>{
 const f=fixture();try{
  const graph=loadCensus(f.cache);
  assert.equal(graph.registry.length,7);
  const result=queryGraph(graph,{query:'weapon equipment to hand',maxFiles:5,depth:2});
  assert.ok(result.selected.some(x=>x.path===f.ps.engine));
  assert.ok(result.selected.some(x=>x.path===f.ps.ui));
  assert.ok(result.tests.some(x=>x.path===f.ps.test));
  assert.ok(result.contractPaths.some(x=>x.path===f.ps.contract));
  assert.ok(result.dependencyEdges.some(e=>e.from===f.ps.ui&&e.to===f.ps.engine));
 }finally{f.remove();}
});

test('impact query finds reverse callers, tests, and writer leads without claiming proven violations',()=>{
 const f=fixture();try{
  const graph=loadCensus(f.cache),report=impactGraph(graph,f.ps.engine,{depth:3});
  assert.ok(report.consumers.some(x=>x.path===f.ps.ui));
  assert.ok(report.tests.includes(f.ps.test));
  assert.equal(report.writerSites[0].line,123);
  assert.match(report.note,/runtime behavior remains unproven/i);
 }finally{f.remove();}
});

test('compact report is within a conservative budget and diagram is valid Mermaid syntax',()=>{
 const f=fixture();try{
  const res=queryGraph(loadCensus(f.cache),{query:'weapon drag hand equipment',depth:2});
  const md=renderMarkdown(res,{maxTokens:700,includeDiagram:true});
  assert.ok(md.length<=700*3.6+15,`Too long: ${md.length}`);
  assert.match(md,/B-EQP-equipment\.md/);
  assert.match(md,/Static structural links only/);
  const mermaid=renderDiagram(res);
  assert.match(mermaid,/^flowchart LR/m);
  assert.match(mermaid,/-->/);
 }finally{f.remove();}
});

test('CLI produces machine-readable query and impact from a fresh external cache',()=>{
 const f=fixture();try{
  const res=JSON.parse(invoke('query','--repo',f.repo,'--census-dir',f.cache,'--query','weapon drag hand','--format','json'));
  assert.equal(res.stale,false);
  assert.equal(res.snapshotCommit,f.sha);
  assert.ok(res.selected.length>0);
  assert.ok(res.selected.every(x=>!('entry' in x)));
  const impact=JSON.parse(invoke('impact','--repo',f.repo,'--census-dir',f.cache,'--file',f.ps.engine,'--format','json'));
  assert.ok(impact.consumers.some(x=>x.path===f.ps.ui));
  const diagram=invoke('diagram','--repo',f.repo,'--census-dir',f.cache,'--query','equipment drag hand');
  assert.match(diagram,/flowchart LR/);
 }finally{f.remove();}
});

test('stale detection fails closed when working tree changes and explicit override labels it stale',()=>{
 const f=fixture();try{
  fs.appendFileSync(path.join(f.repo,'README.md'),'dirty\n');
  assert.throws(()=>invoke('query','--repo',f.repo,'--census-dir',f.cache,'--query','weapon'),/SWSE context error|Command failed/);
  const p=invoke('query','--repo',f.repo,'--census-dir',f.cache,'--query','weapon','--allow-stale');
  assert.match(p,/STALE INDEX/);
 }finally{f.remove();}
});

test('unversioned census is blocked and historical baseline needs intentional override',()=>{
 const f=fixture();try{
  fs.unlinkSync(path.join(f.cache,'context-meta.json'));
  assert.throws(()=>invoke('stats','--repo',f.repo,'--census-dir',f.cache),/SWSE context error|Command failed/);
  assert.throws(()=>invoke('query','--repo',f.repo,'--baseline','--query','weapon'),/SWSE context error|Command failed/);
 }finally{f.remove();}
});

test('does not emit false confidence when index evidence is incomplete',()=>{
 const f=fixture();try{
  const g=loadCensus(f.cache);
  assert.throws(()=>impactGraph(g,'scripts/nonexistent.js'),/File missing from index/);
  assert.throws(()=>queryGraph(g,{query:'',focus:[]}),/Provide/);
  const result=queryGraph(g,{focus:[f.ps.ui],query:'',maxFiles:4});
  assert.equal(result.selected[0].path,f.ps.ui);
 }finally{f.remove();}
});


test('UI scanner links literal data-action and namespaced equipment action names as unverified leads',()=>{
 const f=fixture();try{
  const ui=path.join(f.repo,f.ps.ui),template=path.join(f.repo,f.ps.templ);
  fs.mkdirSync(path.dirname(ui),{recursive:true});
  fs.mkdirSync(path.dirname(template),{recursive:true});
  fs.writeFileSync(ui,`switch(action) { case 'draw-weapon': this.act(); }\nconst place = root.querySelector('[data-eqw-place]');\n`);
  fs.writeFileSync(template,`<button data-action="draw-weapon">Draw</button>\n<div data-eqw-place="right"></div>`);
  const actionGraph=discoverUIActions(f.repo,loadCensus(f.cache).registry);
  const action=actionGraph.bindings.find(x=>x.action==='action:draw-weapon');
  assert.ok(action);
  assert.equal(action.sources[0].path,f.ps.templ);
  assert.equal(action.handlers[0].path,f.ps.ui);
  const selector=actionGraph.bindings.find(x=>x.action==='selector:data-eqw-place');
  assert.ok(selector.handlers.some(x=>x.path===f.ps.ui));
  writeJson(path.join(f.cache,'ui-action-leads.json'),actionGraph);
  const result=queryGraph(loadCensus(f.cache),{action:'draw-weapon',maxFiles:5});
  assert.ok(result.actionCandidates.some(x=>x.action==='action:draw-weapon'));
  assert.ok(result.selected.some(x=>x.path===f.ps.templ));
  assert.ok(result.selected.some(x=>x.path===f.ps.ui));
 }finally{f.remove();}
});

test('CLI supports targeted action lookups without a broad repository search',()=>{
 const f=fixture();try{
  writeJson(path.join(f.cache,'ui-action-leads.json'),{schema:'swse.architecture-context.ui-action-leads/1',bindings:[
    {action:'action:draw-weapon',sources:[{path:f.ps.templ,line:3}],handlers:[{path:f.ps.ui,line:12}]},
  ]});
  const out=JSON.parse(invoke('query','--repo',f.repo,'--census-dir',f.cache,'--action','draw-weapon','--format','json'));
  assert.equal(out.action,'action:draw-weapon');
  assert.equal(out.actionCandidates[0].handlers[0].line,12);
 }finally{f.remove();}
});

function installStubGenerator(f){
  const stub=path.join(f.repo,'tools/architecture-census/build-census.mjs');
  fs.mkdirSync(path.dirname(stub),{recursive:true});
  fs.writeFileSync(stub,`import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const i=process.argv.indexOf('--out');
if(!process.argv.includes('--current') || i<0)process.exit(3);
const dest=process.argv[i+1];
fs.cpSync(${JSON.stringify(f.cache)},dest,{recursive:true,force:true});
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
for(const p of ['registry/index.json','registry/sample.json','import-graph.json','state-writers.json','reachability.json','registrations.json']){
 const filename=path.join(dest,p);const value=JSON.parse(fs.readFileSync(filename,'utf8'));value.auditedCommit=sha;fs.writeFileSync(filename,JSON.stringify(value));
}
console.log('stub current census written');
`);
  execFileSync('git',['add','tools/architecture-census/build-census.mjs'],{cwd:f.repo});
  execFileSync('git',['-c','user.email=test@example.net','-c','user.name=SWSE Test','commit','-q','-m','add generator stub'],{cwd:f.repo});
 }

test('refresh/build delegates to the existing census generator and preserves pure JSON stdout',()=>{
 const f=fixture();try{
  installStubGenerator(f);
  const outCache=path.join(path.dirname(f.cache),'new-output');
  const raw=invoke('query','--repo',f.repo,'--cache-dir',outCache,'--refresh','--query','weapon hand','--format','json');
  const result=JSON.parse(raw);
  assert.equal(result.stale,false);
  assert.ok(result.selected.some(x=>x.path===f.ps.engine));
  assert.ok(fs.existsSync(path.join(outCache,'ui-action-leads.json')));
  assert.ok(fs.existsSync(path.join(outCache,'context-meta.json')));
 }finally{f.remove();}
});

test('automatic refresh builds cold cache and does not rebuild an unchanged cache',()=>{
 const f=fixture();try{
  installStubGenerator(f);
  const cache=path.join(path.dirname(f.cache),'auto-cache');
  assert.equal(fs.existsSync(path.join(cache,'context-meta.json')),false);
  const first=JSON.parse(invoke('query','--repo',f.repo,'--cache-dir',cache,'--query','weapon hand','--format','json'));
  assert.equal(first.stale,false);
  assert.ok(first.selected.some(x=>x.path===f.ps.engine));
  const meta=path.join(cache,'context-meta.json');
  const m=JSON.parse(fs.readFileSync(meta,'utf8'));
  m.createdAt='TEST_SENTINEL_NO_REBUILD';
  writeJson(meta,m);
  const second=JSON.parse(invoke('impact','--repo',f.repo,'--cache-dir',cache,'--file',f.ps.engine,'--format','json'));
  assert.equal(second.stale,false);
  assert.equal(JSON.parse(fs.readFileSync(meta,'utf8')).createdAt,'TEST_SENTINEL_NO_REBUILD');
 }finally{f.remove();}
});

test('automatic refresh detects repeated edits to same dirty path, including staged content',()=>{
 const f=fixture();try{
  installStubGenerator(f);
  const cache=path.join(path.dirname(f.cache),'auto-cache');
  const meta=()=>JSON.parse(fs.readFileSync(path.join(cache,'context-meta.json'),'utf8'));
  invoke('stats','--repo',f.repo,'--cache-dir',cache);
  const cleanDigest=meta().digest;
  fs.appendFileSync(path.join(f.repo,'README.md'),'first edit\n');
  invoke('query','--repo',f.repo,'--cache-dir',cache,'--query','weapon');
  const dirty1=meta().digest;
  assert.notEqual(dirty1,cleanDigest);
  fs.appendFileSync(path.join(f.repo,'README.md'),'second edit same path\n');
  const old=meta().createdAt;
  invoke('stats','--repo',f.repo,'--cache-dir',cache);
  assert.notEqual(meta().digest,dirty1,'changing content with unchanged porcelain status must invalidate cache');
  execFileSync('git',['add','README.md'],{cwd:f.repo});
  const beforeStaged=meta().digest;
  invoke('stats','--repo',f.repo,'--cache-dir',cache);
  assert.notEqual(meta().digest,beforeStaged,'staging same worktree bytes must invalidate cache');
 }finally{f.remove();}
});

test('no-auto-refresh fails closed, historic and explicit indexes never update themselves',()=>{
 const f=fixture();try{
  installStubGenerator(f);
  const cache=path.join(path.dirname(f.cache),'auto-cache');
  assert.throws(()=>invoke('stats','--repo',f.repo,'--cache-dir',cache,'--no-auto-refresh'));
  invoke('stats','--repo',f.repo,'--cache-dir',cache);
  fs.appendFileSync(path.join(f.repo,'README.md'),'one more change\n');
  assert.throws(()=>invoke('query','--repo',f.repo,'--cache-dir',cache,'--query','weapon','--no-auto-refresh'));
  assert.throws(()=>invoke('query','--repo',f.repo,'--census-dir',cache,'--query','weapon'));
  const stale=invoke('query','--repo',f.repo,'--cache-dir',cache,'--query','weapon','--allow-stale');
  assert.match(stale,/STALE INDEX/);
 }finally{f.remove();}
});
