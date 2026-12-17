/**
 * SWSE V2 repository skeleton (v4).
 * Filesystem census only: Git tracked + non-ignored untracked files.
 * This is a directory map, NOT a second mechanical/architectural authority.
 * All operations are read-only; callers decide where to write generated results.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const SKELETON_SCHEMA='swse.architecture-context.skeleton/1';
export const DIFF_SCHEMA='swse.architecture-context.skeleton-diff/1';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
/** Published snapshot directory: excluded from the inventory and the freshness fingerprint so publishing can never invalidate itself. */
export const GENERATED_DIR='docs/architecture/generated';
export const inGenerated=p=>p===GENERATED_DIR||String(p).startsWith(GENERATED_DIR+'/');
const normalize=p=>String(p).replaceAll('\\','/');
const splitNul=s=>s.split('\0').filter(Boolean);
const goodRel=p=>p&&!path.posix.isAbsolute(p)&&!p.includes('\0')&&!p.split('/').some(s=>s==='.'||s==='..');
function git(repo,...args){
  return execFileSync('git',args,{cwd:repo,encoding:'utf8',maxBuffer:40_000_000,stdio:['ignore','pipe','pipe']});
}
export function hashFile(full){
  const hash=crypto.createHash('sha1');
  const st=fs.lstatSync(full);
  if(st.isSymbolicLink()){
    const data=Buffer.from(fs.readlinkSync(full));
    return crypto.createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
  }
  if(!st.isFile())return null;
  // git-style identity for local contents. Clean/indexed blobs use `git ls-files --stage`.
  hash.update(`blob ${st.size}\0`);
  const fd=fs.openSync(full,'r'),buf=Buffer.allocUnsafe(256*1024);
  try{for(;;){const n=fs.readSync(fd,buf,0,buf.length,null);if(!n)break;hash.update(buf.subarray(0,n));}}
  finally{fs.closeSync(fd);}
  return hash.digest('hex');
}
function stageEntries(repo){
  const staged=new Map();
  for(const entry of splitNul(git(repo,'ls-files','--stage','-z'))){
    const hit=entry.match(/^(\d{6}) ([0-9a-f]{40,64}) (\d)\t([\s\S]+)$/);
    if(!hit)continue;
    const rel=normalize(hit[4]);
    // Stage 0 is the normal merge-free entry; unmerged stages are kept as a warning.
    if(hit[3]==='0')staged.set(rel,{mode:hit[1],oid:hit[2],stage:0});
    else if(!staged.has(rel))staged.set(rel,{mode:hit[1],oid:hit[2],stage:Number(hit[3])});
  }
  return staged;
}
function dirsFromFiles(files){
  const dirs=new Map([['',{path:'',name:'(root)',parent:null,depth:0,directFiles:0,totalFiles:0,directBytes:0,totalBytes:0,childDirectories:0}]]);
  function ensure(p){
    if(dirs.has(p))return dirs.get(p);
    const parent=p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
    const obj={path:p,name:p.split('/').at(-1),parent,depth:p.split('/').length,directFiles:0,totalFiles:0,directBytes:0,totalBytes:0,childDirectories:0};
    dirs.set(p,obj);ensure(parent).childDirectories++;
    return obj;
  }
  for(const f of files){
    let parent=f.parent;
    const direct=ensure(parent);
    direct.directFiles++;direct.directBytes+=f.bytes||0;
    for(;;){const obj=ensure(parent);obj.totalFiles++;obj.totalBytes+=f.bytes||0;if(!parent)break;parent=obj.parent;}
  }
  return [...dirs.values()].sort((a,b)=>cmp(a.path,b.path));
}

/**
 * Enumerate every present tracked file + every nonignored untracked file.
 * A tracked path missing from the working tree is represented in the change report,
 * not as a current file. Ignored/build products and .git are deliberately excluded.
 * Registry metadata is optional, and is not elevated to a runtime truth claim.
 */
export function scanSkeleton(repo,{registry=[],commit=null,digest=null}={}){
  repo=path.resolve(repo);
  const head=commit||git(repo,'rev-parse','HEAD').trim();
  const tracked=stageEntries(repo);
  const untracked=new Set(splitNul(git(repo,'ls-files','--others','--exclude-standard','-z')).map(normalize));
  const modified=new Set(splitNul(git(repo,'ls-files','-m','-z')).map(normalize));
  const stagedChanged=new Set(splitNul(git(repo,'diff','--cached','--name-only','-z')).map(normalize));
  const facts=new Map(registry.map(r=>[normalize(r.path),r]));
  const names=new Set([...tracked.keys(),...untracked].filter(p=>!inGenerated(p)));
  const files=[];
  for(const rel of [...names].sort(cmp)){
    if(!goodRel(rel))throw new Error(`Unsafe repository path in git index: ${JSON.stringify(rel)}`);
    const full=path.resolve(repo,rel);
    if(full!==repo&&!full.startsWith(repo+path.sep))throw new Error(`Path escape in git index: ${rel}`);
    let stat;
    try{stat=fs.lstatSync(full);}catch(e){if(e.code==='ENOENT')continue;throw e;}
    const type=stat.isSymbolicLink()?'symlink':stat.isFile()?'file':stat.isDirectory()?'submodule-directory':'other';
    if(type==='other')continue;
    const trackedInfo=tracked.get(rel),fromCensus=facts.get(rel);
    const workingModified=modified.has(rel);
    const contentId=(type==='file'||type==='symlink')
      ?(trackedInfo&&!workingModified&&trackedInfo.stage===0?trackedInfo.oid:hashFile(full))
      :null;
    const parent=rel.includes('/')?rel.slice(0,rel.lastIndexOf('/')):'';
    const base=rel.split('/').at(-1);
    const ext=base.includes('.')?base.slice(base.lastIndexOf('.')+1).toLowerCase():'(none)';
    const item={
      path:rel,parent,name:base,extension:ext,type,bytes:type==='file'?stat.size:type==='symlink'?Buffer.byteLength(fs.readlinkSync(full)):0,
      tracked:!!trackedInfo,untracked:untracked.has(rel),workingModified,stagedChanged:stagedChanged.has(rel),
      contentId,gitMode:trackedInfo?.mode||null,mergeConflict:trackedInfo?.stage>0||false,
      domain:fromCensus?.primarySystem||null,role:fromCensus?.role||null,
      reachability:fromCensus?.runtimeReachability||null,
    };
    files.push(item);
  }
  const directories=dirsFromFiles(files);
  const byExtension={};const byTopDirectory={};const byDomain={};const byType={};
  for(const f of files){
    const top=f.path.includes('/')?f.path.split('/')[0]:'(root)';
    byExtension[f.extension]=(byExtension[f.extension]||0)+1;
    byTopDirectory[top]=(byTopDirectory[top]||0)+1;
    byDomain[f.domain||'not-in-census']=(byDomain[f.domain||'not-in-census']||0)+1;
    byType[f.type]=(byType[f.type]||0)+1;
  }
  const sortObject=o=>Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]||cmp(a[0],b[0])));
  return {
    schema:SKELETON_SCHEMA,snapshotCommit:head,worktreeDigest:digest||null,
    method:'Git tracked index + git nonignored untracked working-tree paths; no ignored or .git contents; no symlink traversal',
    files,directories,summary:{
      files:files.length,directories:directories.length,tracked:files.filter(f=>f.tracked).length,
      untracked:files.filter(f=>f.untracked).length,modified:files.filter(f=>f.workingModified).length,
      staged:files.filter(f=>f.stagedChanged).length,bytes:files.reduce((sum,f)=>sum+f.bytes,0),
      byExtension:sortObject(byExtension),byTopDirectory:sortObject(byTopDirectory),byDomain:sortObject(byDomain),byType:sortObject(byType),
    },
  };
}

/** Compare snapshots. Rename/move detection needs an unambiguous identical contentId. */
export function diffSkeleton(previous,current){
  const before=new Map((previous?.files||[]).map(f=>[f.path,f]));
  const after=new Map(current.files.map(f=>[f.path,f]));
  const added=[],removed=[],modified=[],moved=[];
  for(const [p,f] of after){
    const old=before.get(p);
    if(!old)added.push(f);
    else if(old.contentId!==f.contentId || old.type!==f.type || old.bytes!==f.bytes || old.tracked!==f.tracked)modified.push({path:p,oldBytes:old.bytes,newBytes:f.bytes,oldContentId:old.contentId,newContentId:f.contentId});
  }
  for(const [p,f] of before){if(!after.has(p))removed.push(f);}
  // Only claim an apparent move when precisely one removed and one added share a blob ID.
  const byId=(items)=>{
    const m=new Map();for(const x of items){if(!x.contentId)continue;if(!m.has(x.contentId))m.set(x.contentId,[]);m.get(x.contentId).push(x);}return m;
  };
  const adds=byId(added),deletes=byId(removed),moveFrom=new Set(),moveTo=new Set();
  for(const [id,old] of deletes){const next=adds.get(id)||[];if(old.length===1&&next.length===1){
    moved.push({from:old[0].path,to:next[0].path,bytes:next[0].bytes,contentId:id});moveFrom.add(old[0].path);moveTo.add(next[0].path);
  }}
  const fn=(a,b)=>cmp(a.path||a.from,b.path||b.from);
  return {schema:DIFF_SCHEMA,initial:!previous,previousCommit:previous?.snapshotCommit||null,currentCommit:current.snapshotCommit,
    summary:{added:added.length-moveTo.size,removed:removed.length-moveFrom.size,modified:modified.length,moved:moved.length},
    added:added.filter(x=>!moveTo.has(x.path)).map(x=>({path:x.path,bytes:x.bytes})).sort(fn),
    removed:removed.filter(x=>!moveFrom.has(x.path)).map(x=>({path:x.path,bytes:x.bytes})).sort(fn),
    modified:modified.sort(fn),moved:moved.sort(fn)};
}

function esc(s){return String(s).replaceAll('|','\\|').replaceAll('\n',' ');}
function readableBytes(n){if(n<1024)return `${n} B`;const units=['KB','MB','GB','TB'];let value=n/1024,i=0;while(value>=1024&&i<units.length-1){value/=1024;i++;}return `${value.toFixed(1)} ${units[i]}`;}
function subset(skeleton,scope=''){
  const raw=normalize(scope);
  if(raw.startsWith('/')||/^[A-Za-z]:/.test(raw)||raw.includes('\0'))throw new Error('Invalid --scope path (must be repository-relative)');
  const p=raw.replace(/^\.\//,'').replace(/\/+$/g,'');
  if(p&&!goodRel(p))throw new Error('Invalid --scope path (must be repository-relative)');
  const list=p?skeleton.files.filter(x=>x.path===p||x.path.startsWith(p+'/')):skeleton.files;
  return {p,files:list};
}
export function treeSkeleton(skeleton,{scope='',depth=3,includeFiles=false}={}){
  const {p,files}=subset(skeleton,scope);
  const dirs=new Set(),dirCount=new Map();
  for(const f of files){let cur=f.parent;while(cur&&(!p||cur===p||cur.startsWith(p+'/'))){dirs.add(cur);dirCount.set(cur,(dirCount.get(cur)||0)+1);if(cur===p)break;cur=cur.includes('/')?cur.slice(0,cur.lastIndexOf('/')):'';}}
  const root=p||'(repo)';
  const nodes=[];
  for(const d of dirs){if(d===p)continue;const relative=p?d.slice(p.length+1):d;const level=relative.split('/').length-1;if(level<depth)nodes.push({p:d,depth:level,label:d.split('/').at(-1)+'/',isDir:true,count:dirCount.get(d)||0});}
  if(includeFiles)for(const f of files){const relative=p?(f.path===p?'':f.path.slice(p.length+1)):f.path;if(!relative)continue;const level=relative.split('/').length-1;if(level<depth)nodes.push({p:f.path,depth:level,label:f.name+(f.type==='symlink'?'@':''),isDir:false,count:0});}
  nodes.sort((a,b)=>cmp(a.p,b.p)||Number(b.isDir)-Number(a.isDir));
  const lines=[root+'/'];
  for(const n of nodes)lines.push('  '.repeat(n.depth+1)+n.label+(n.isDir?`  (${n.count} files)`:''));
  return lines.join('\n')+'\n';
}
export function renderSkeletonCsv(skeleton){
  const columns=['path','parent','name','extension','type','bytes','tracked','untracked','workingModified','stagedChanged','domain','role','reachability','contentId'];
  const cell=value=>'"'+String(value??'').replaceAll('"','""')+'"';
  return [columns.join(','),...skeleton.files.map(f=>columns.map(k=>cell(f[k])).join(','))].join('\n')+'\n';
}
export function renderSkeletonSummary(skeleton,{scope='',depth=3,showFiles=false,cacheDir='',delta=null}={}){
  const {p,files}=subset(skeleton,scope);
  const lines=['# SWSE Repository Skeleton — Quick Map','',
    `- Commit: \`${skeleton.snapshotCommit}\``,
    `- Scope: \`${p||'(entire repository)'}\``,
    `- Files in scope: **${files.length}** / **${skeleton.summary.files}** in repo`,
    `- Repo directories: **${skeleton.summary.directories}**`,
    `- Tracked: ${skeleton.summary.tracked}; nonignored untracked: ${skeleton.summary.untracked}; modified: ${skeleton.summary.modified}; staged: ${skeleton.summary.staged}`,
    '', '## Areas (top-level file counts)', '', '| Area | Files |', '|---|---:|'];
  const groups={};for(const f of files){const rel=p?f.path.slice(p.length).replace(/^\//,''):f.path;const area=rel.split('/')[0]||'(root)';groups[area]=(groups[area]||0)+1;}
  for(const [area,n] of Object.entries(groups).sort((a,b)=>b[1]-a[1]||cmp(a[0],b[0])).slice(0,30))lines.push(`| \`${esc(area)}\` | ${n} |`);
  lines.push('','## Directory map','', '```text',treeSkeleton(skeleton,{scope:p,depth,includeFiles:showFiles}).trimEnd(),'```','');
  if(delta)lines.push(`Changes since previous rebuild: ${delta.initial?'first build, no comparison available':`+${delta.summary.added} added, -${delta.summary.removed} removed, ${delta.summary.modified} modified, ${delta.summary.moved} possible moves`}.`,'');
  if(cacheDir)lines.push('Full all-file artifacts written automatically to the external cache:',
    `- \`${path.join(cacheDir,'repo-skeleton.json')}\``,
    `- \`${path.join(cacheDir,'repo-skeleton.csv')}\``,
    `- \`${path.join(cacheDir,'repo-skeleton.md')}\``,
    `- \`${path.join(cacheDir,'repo-skeleton-changes.json')}\``,
    `- \`${path.join(cacheDir,'repo-skeleton-changes.md')}\``, '');
  lines.push('The skeleton describes current file locations, not proof of live Foundry behavior.');
  return lines.join('\n')+'\n';
}

export function renderSkeletonMarkdown(skeleton,{scope='',depth=3,showFiles=false}={}){
  const {p,files}=subset(skeleton,scope);
  const bytes=files.reduce((sum,x)=>sum+x.bytes,0);
  const topCounts={};for(const f of files){const rel=p?f.path.slice(p.length).replace(/^\//,''):f.path;const top=rel.split('/')[0]||'(root)';topCounts[top]=(topCounts[top]||0)+1;}
  const lines=[`# SWSE Repository Skeleton`, '',`- Current commit: \`${skeleton.snapshotCommit}\``,`- Working-tree fingerprint: \`${skeleton.worktreeDigest||'not recorded'}\``,`- Scope: \`${p||'(entire repository)'}\``,`- Files: **${files.length}**`,`- Working-tree size (included files): **${readableBytes(bytes)}**`,'- Source: Git-tracked files plus nonignored untracked files. Ignored build artifacts and `.git` are excluded.', '- Architectural classifications are census hints, not live Foundry certification.','', '## Departments (top-level areas)', '', '| Directory | Files |','|---|---:|'];
  for(const [k,n] of Object.entries(topCounts).sort((a,b)=>b[1]-a[1]||cmp(a[0],b[0])))lines.push(`| \`${esc(k)}\` | ${n} |`);
  lines.push('','## Folder tree','', '```text',treeSkeleton(skeleton,{scope:p,depth,includeFiles:showFiles}).trimEnd(),'```');
  lines.push('','## Files and locations','', '| Full relative path | Type | Bytes | Domain (census) |','|---|---|---:|---|');
  for(const f of files)lines.push(`| \`${esc(f.path)}\` | ${f.type}${f.untracked?' (untracked)':''} | ${f.bytes} | ${esc(f.domain||'unclassified')} |`);
  lines.push('');return lines.join('\n');
}
export function renderSkeletonDiff(diff,{limit=100}={}){
  const lines=['# SWSE Repository Skeleton Changes','',`- Previous commit: \`${diff.previousCommit||'(first build)'}\``,`- Current commit: \`${diff.currentCommit}\``];
  if(diff.initial)return lines.concat('','Initial build: no preceding snapshot, so no change claims can be made.\n').join('\n');
  lines.push(`- Added: **${diff.summary.added}**, removed: **${diff.summary.removed}**, modified: **${diff.summary.modified}**, possible moves: **${diff.summary.moved}**.`);
  for(const [k,label] of [['added','Added files'],['removed','Removed files'],['modified','Modified files'],['moved','Possible moved/renamed files']]){
    lines.push('',`## ${label}`,'');
    const items=diff[k];if(!items.length){lines.push('None.');continue;}
    for(const x of items.slice(0,limit))lines.push('- '+(k==='moved'?`\`${x.from}\` -> \`${x.to}\``:`\`${x.path}\``));
    if(items.length>limit)lines.push(`- ... ${items.length-limit} more. Use --format json for the complete list.`);
  }
  lines.push('','**Note:** Same-content moves are candidates, not proof of an intentional rename. This report never deletes files.','');return lines.join('\n');
}

export function writeSkeletonArtifacts(cache,{current,previous=null}={}){
  const delta=diffSkeleton(previous,current);
  fs.mkdirSync(cache,{recursive:true});
  fs.writeFileSync(path.join(cache,'repo-skeleton.json'),JSON.stringify(current,null,2)+'\n');
  fs.writeFileSync(path.join(cache,'repo-skeleton.md'),renderSkeletonMarkdown(current,{depth:3})+'\n');
  fs.writeFileSync(path.join(cache,'repo-skeleton.csv'),renderSkeletonCsv(current));
  fs.writeFileSync(path.join(cache,'repo-skeleton-changes.json'),JSON.stringify(delta,null,2)+'\n');
  fs.writeFileSync(path.join(cache,'repo-skeleton-changes.md'),renderSkeletonDiff(delta)+'\n');
  return delta;
}
export function readSkeleton(cache){
  const json=JSON.parse(fs.readFileSync(path.join(cache,'repo-skeleton.json'),'utf8'));
  if(json.schema!==SKELETON_SCHEMA)throw new Error(`Incompatible skeleton schema: ${json.schema}`);
  return json;
}
export function readSkeletonDiff(cache){
  const json=JSON.parse(fs.readFileSync(path.join(cache,'repo-skeleton-changes.json'),'utf8'));
  if(json.schema!==DIFF_SCHEMA)throw new Error(`Incompatible skeleton-diff schema: ${json.schema}`);
  return json;
}
