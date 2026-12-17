import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanSkeleton,diffSkeleton,renderSkeletonSummary,renderSkeletonMarkdown,renderSkeletonCsv,renderSkeletonDiff,treeSkeleton,writeSkeletonArtifacts,readSkeleton } from '../tools/architecture-context/skeleton.mjs';

const DIR=path.dirname(fileURLToPath(import.meta.url));
const CLI=path.resolve(DIR,'../tools/architecture-context/cli.mjs');
const write=(file,text)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);};
const git=(repo,...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();
const node=(...args)=>execFileSync(process.execPath,[CLI,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
function fixture(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'swse-skeleton-test-'));
  const repo=path.join(temp,'repo'),cache=path.join(temp,'external-cache');
  fs.mkdirSync(repo,{recursive:true});git(repo,'init','-q');
  git(repo,'checkout','-q','-b','review/skeleton');
  write(path.join(repo,'.gitignore'),'ignored/\n*.bak\n');
  write(path.join(repo,'scripts/engine/store.js'),'export const engine = 1;\n');
  write(path.join(repo,'scripts/sheets/character.js'),'export const ui = 2;\n');
  write(path.join(repo,'docs/architecture.md'),'# Architecture\n');
  write(path.join(repo,'README.md'),'Welcome\n');
  git(repo,'add','.');git(repo,'-c','user.email=fixture@example.net','-c','user.name=Fixture','commit','-q','-m','initial');
  write(path.join(repo,'ignored/nope.js'),'ignored\n');
  write(path.join(repo,'scripts/temp.bak'),'ignored\n');
  return {repo,cache,dispose(){fs.rmSync(temp,{recursive:true,force:true});}};
}
test('skeleton captures tracked and nonignored new files with sizes, directories, classifications and no ignored content',()=>{
  const f=fixture();try{
    write(path.join(f.repo,'scripts/engine/pending.js'),'export const newEngine=true;\n');
    const reg=[{path:'scripts/engine/store.js',primarySystem:'store-economy',role:'engine-or-service',runtimeReachability:'reachable-static'}];
    const snap=scanSkeleton(f.repo,{registry:reg});
    assert.equal(snap.summary.files,6);
    assert.equal(snap.summary.tracked,5);
    assert.equal(snap.summary.untracked,1);
    assert.equal(snap.files.find(x=>x.path==='scripts/engine/store.js').domain,'store-economy');
    assert.equal(snap.files.find(x=>x.path==='scripts/engine/pending.js').domain,null);
    assert.equal(snap.files.find(x=>x.path==='scripts/engine/pending.js').untracked,true);
    assert.equal(snap.files.find(x=>x.path==='README.md').bytes,8);
    assert.ok(!snap.files.some(x=>x.path.startsWith('ignored/')||x.path.endsWith('.bak')||x.path.startsWith('.git/')));
    const root=snap.directories.find(x=>x.path==='');
    assert.equal(root.totalFiles,6);
    assert.equal(snap.directories.find(x=>x.path==='scripts/engine').totalFiles,2);
    assert.equal(snap.directories.find(x=>x.path==='scripts').childDirectories,2);
  }finally{f.dispose()}
});

test('rename detection is unique-by-content; untracked, changed and deleted content are shown accurately',()=>{
  const f=fixture();try{
    const old=scanSkeleton(f.repo);
    git(f.repo,'mv','scripts/sheets/character.js','scripts/sheets/character-sheet.js');
    write(path.join(f.repo,'README.md'),'Welcome modified\n');
    fs.unlinkSync(path.join(f.repo,'docs/architecture.md'));
    write(path.join(f.repo,'scripts/engine/new.js'),'new content\n');
    const fresh=scanSkeleton(f.repo),diff=diffSkeleton(old,fresh);
    assert.equal(diff.initial,false);
    assert.equal(diff.summary.moved,1);
    assert.equal(diff.moved[0].from,'scripts/sheets/character.js');
    assert.equal(diff.moved[0].to,'scripts/sheets/character-sheet.js');
    assert.equal(diff.summary.added,1);
    assert.equal(diff.summary.removed,1);
    assert.equal(diff.summary.modified,1);
    assert.ok(diff.modified.some(x=>x.path==='README.md'));
    assert.match(renderSkeletonDiff(diff),/Possible moved/);
    assert.equal(diffSkeleton(null,fresh).initial,true);
  }finally{f.dispose()}
});

test('skeleton renderers present full relative paths, complete CSV and scoped tree without claiming proof of live runtime',()=>{
  const f=fixture();try{
    const snap=scanSkeleton(f.repo);
    const md=renderSkeletonMarkdown(snap,{scope:'scripts/engine'});
    assert.match(md,/scripts\/engine\/store\.js/);
    assert.doesNotMatch(md,/scripts\/sheets\/character\.js/);
    assert.match(md,/not live Foundry certification/i);
    const brief=renderSkeletonSummary(snap,{scope:'scripts',depth:3});
    assert.match(brief,/Quick Map/);
    assert.match(brief,/engine\//);
    assert.doesNotMatch(brief,/\| `scripts\/engine\/store\.js` \|/);
    const t=treeSkeleton(snap,{scope:'scripts',depth:3,includeFiles:true});
    assert.match(t,/store\.js/);
    assert.match(t,/character\.js/);
    const csv=renderSkeletonCsv(snap);
    assert.match(csv,/"scripts\/engine\/store\.js"/);
    assert.equal(csv.trim().split('\n').length,snap.files.length+1);
  }finally{f.dispose()}
});

test('skeleton files stay outside the repository, remain stable and can be read back',()=>{
  const f=fixture();try{
    const snap=scanSkeleton(f.repo),diff=writeSkeletonArtifacts(f.cache,{current:snap});
    assert.equal(diff.initial,true);
    assert.equal(readSkeleton(f.cache).summary.files,snap.summary.files);
    assert.ok(fs.existsSync(path.join(f.cache,'repo-skeleton.csv')));
    assert.ok(fs.existsSync(path.join(f.cache,'repo-skeleton.md')));
    assert.ok(fs.existsSync(path.join(f.cache,'repo-skeleton-changes.md')));
    assert.equal(git(f.repo,'status','--porcelain'),'');
  }finally{f.dispose()}
});

test('skeleton refuses relative path traversal in scope',()=>{
  const f=fixture();try{
    const snap=scanSkeleton(f.repo);
    assert.throws(()=>treeSkeleton(snap,{scope:'../elsewhere'}),/Invalid --scope/);
    assert.throws(()=>renderSkeletonSummary(snap,{scope:'/etc'}),/Invalid --scope/);
  }finally{f.dispose()}
});

test('full CLI skeleton auto-build, same-cache reuse, refresh-on-use and previous-build diff',()=>{
  const f=fixture();try{
    // The fixture generator satisfies the live census JSON contract without external dependencies.
    const generator=String.raw`import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const args=process.argv,root=process.cwd(),out=args[args.indexOf('--out')+1];
const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
const reg=files.map(p=>({path:p,primarySystem:p.includes('engine')?'store-economy':'ui-shell',role:'module',runtimeReachability:'reachable-static',imports:[],exports:[],classes:[],tests:{direct:[],transitiveCount:0,ciTestCount:0}}));
fs.mkdirSync(path.join(out,'registry'),{recursive:true});
const put=(p,v)=>fs.writeFileSync(path.join(out,p),JSON.stringify(v)+'\n');
put('registry/index.json',{schema:'swse.architecture-census.registry-index/1',auditedCommit:sha,shards:{fixture:reg.length}});
put('registry/fixture.json',{schema:'swse.architecture-census.registry/1',auditedCommit:sha,files:reg});
put('import-graph.json',{schema:'swse.architecture-census.import-graph/1',auditedCommit:sha,edges:[]});
put('state-writers.json',{schema:'swse.architecture-census.state-writers/1',auditedCommit:sha,sites:[]});
put('registrations.json',{schema:'swse.architecture-census.registrations/1',auditedCommit:sha,hooks:[],sheets:[],sockets:[]});
`;
    write(path.join(f.repo,'tools/architecture-census/build-census.mjs'),generator);
    git(f.repo,'add','.');git(f.repo,'-c','user.email=fixture@example.net','-c','user.name=Fixture','commit','-q','-m','add generator');
    const args=['--repo',f.repo,'--cache-dir',f.cache];
    const a=node('skeleton',...args);
    assert.match(a,/Quick Map/);
    const initial=JSON.parse(node('skeleton',...args,'--format','json'));
    assert.equal(initial.summary.files,6);
    const mtime1=fs.statSync(path.join(f.cache,'context-meta.json')).mtimeMs;
    node('skeleton',...args,'--format','tree','--depth','3');
    const mtime2=fs.statSync(path.join(f.cache,'context-meta.json')).mtimeMs;
    assert.equal(mtime1,mtime2,'unchanged repo must reuse cache');
    write(path.join(f.repo,'scripts/engine/untracked.js'),'export const newModule=true;\n');
    const b=JSON.parse(node('skeleton',...args,'--format','json'));
    assert.equal(b.summary.files,initial.summary.files+1);
    assert.equal(b.summary.untracked,1);
    const report=node('skeleton',...args,'--format','diff');
    assert.match(report,/untracked\.js/);
    assert.throws(()=>node('skeleton',...args,'--baseline'),/Command failed/);
    assert.throws(()=>node('skeleton',...args,'--format','json','--scope','scripts'),/Command failed/);
    write(path.join(f.repo,'scripts/engine/untracked.js'),'modified again\n');
    assert.throws(()=>node('skeleton',...args,'--no-auto-refresh'),/Command failed/);
    const again=JSON.parse(node('skeleton',...args,'--format','json'));
    assert.ok(again.files.some(x=>x.path==='scripts/engine/untracked.js'&&x.bytes===15));
  }finally{f.dispose()}
});
