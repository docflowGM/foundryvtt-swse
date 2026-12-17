/** Explicit opt-in, deterministic, syntax-only ESM import repairs.
 * Never deletes files, renames exports, guesses targets, or commits changes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function git(repo,...args){return execFileSync('git',args,{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
function inside(repo,relative){
 const full=path.resolve(repo,relative);
 if(!full.startsWith(repo+path.sep))throw new Error(`Unsafe source path: ${relative}`);
 const st=fs.lstatSync(full);
 if(!st.isFile())throw new Error(`Not a regular file: ${relative}`);
 const realRoot=fs.realpathSync(repo),real=fs.realpathSync(full);
 if(!real.startsWith(realRoot+path.sep))throw new Error(`Symlink leaves repo: ${relative}`);
 return full;
}

/**
 * Applies ONLY qualified .js/.mjs suffix additions for existing uniquely
 * resolved literal relative module paths. Safety barriers:
 *  - clean git tree and an isolated (non-main) branch,
 *  - current, verified census and exact source offsets,
 *  - all-or-nothing writes with Node syntax and git whitespace validation,
 *  - no commit, merge, push, deletion, or symbol rewrite.
 */
export function applySafeRepairs(repo,report,{indexCommit}={}){
 if(!report?.safeActions?.length)return {applied:0,files:[],message:'No deterministic safe fixes in the selected report.'};
 repo=path.resolve(repo);
 const branch=git(repo,'branch','--show-current');
 if(!branch||['main','master'].includes(branch))throw new Error('Refusing source edits on main/master or detached HEAD. Create a dedicated review branch.');
 if(git(repo,'status','--porcelain','--untracked-files=all'))throw new Error('Refusing source edits with a dirty or staged working tree. Commit/stash unrelated work first.');
 const sha=git(repo,'rev-parse','HEAD');
 if(indexCommit!==sha||report.graphCommit!==sha)throw new Error('Refusing source edits from an outdated or unverifiable census snapshot.');
 const grouped=new Map();
 for(const fix of report.safeActions){
   if(fix.kind!=='ADD_ESM_EXTENSION'||!/^\.\.?\//.test(fix.from)||!fix.to.startsWith(fix.from)||!/^\.(?:m?js)$/.test(fix.to.slice(fix.from.length)))
     throw new Error('Unsupported safe-action form; no changes applied.');
   if(!fix.file.startsWith('scripts/')&&!fix.file.startsWith('index.js'))throw new Error(`Unsupported source category: ${fix.file}`);
   if(!grouped.has(fix.file))grouped.set(fix.file,[]);
   grouped.get(fix.file).push(fix);
 }
 const originals=new Map(),modified=new Map();
 // Precompute ALL files and offsets before writing anything.
 for(const [file,fixes] of grouped){
   const full=inside(repo,file),original=fs.readFileSync(full,'utf8');
   originals.set(full,original);
   let content=original;
   fixes.sort((a,b)=>b.start-a.start);
   let upper=content.length;
   for(const f of fixes){
     if(!Number.isSafeInteger(f.start)||!Number.isSafeInteger(f.end)||f.end>upper||f.start<0||f.end-f.start!==f.from.length||content.slice(f.start,f.end)!==f.from)
       throw new Error(`Stale or overlapping source span in ${file} at ${f.line}. No changes applied.`);
     content=content.slice(0,f.start)+f.to+content.slice(f.end);
     upper=f.start;
   }
   modified.set(full,content);
 }
 const written=[];
 try{
   for(const [full,content] of modified){fs.writeFileSync(full,content);written.push(full);}
   // node --check file.js may falsely return success for ESM-in-.js on some Node
   // versions; force module parsing on stdin for reliable syntax validation.
   for(const file of written)execFileSync(process.execPath,['--input-type=module','--check'],{cwd:repo,input:fs.readFileSync(file),stdio:['pipe','pipe','pipe'],timeout:20000});
   git(repo,'diff','--check');
 }catch(error){
   for(const file of written)fs.writeFileSync(file,originals.get(file));
   throw new Error(`Validation failed; all tool changes rolled back: ${error.message}`);
 }
 return {applied:report.safeActions.length,files:[...grouped.keys()],branch,commit:sha,
  message:'Applied deterministic extension-only changes locally. NOT committed or pushed. Review git diff and run repository test gates.'};
}
