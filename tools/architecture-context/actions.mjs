/**
 * Optional, HEURISTIC UI data-action/data-namespace string matching.
 * Scans only local repository source; no runtime hooks or generated app changes.
 * A shared string is a navigation lead, NOT proof that a handler fires.
 */
import fs from 'node:fs';
import path from 'node:path';

const validAction = value => /^[a-z][a-z\d:_-]{2,85}$/i.test(value) && !value.includes('{{');
const lineAt = (text,index) => 1+(text.slice(0,index).match(/\n/g)||[]).length;

export function discoverUIActions(repo, registry, { maxBytes = 800_000 }={}){
  const templates = [], handlers = [];
  for(const r of registry){
    const p=r.path;
    if (!/\.(hbs|html|js|mjs)$/.test(p) || (!p.startsWith('scripts/')&&!p.startsWith('templates/')))continue;
    const full=path.join(repo,p);
    let content;
    try{if(fs.statSync(full).size>maxBytes)continue;content=fs.readFileSync(full,'utf8');}catch{continue;}
    if(/\.(hbs|html)$/.test(p))templates.push({path:p,content});
    else handlers.push({path:p,content});
  }
  const declarations=new Map();
  for(const t of templates){
    const re=/(?:\bdata-action\s*=\s*["']([a-z][\w:-]+)["'])|\b(data-(?:eqw|swse|holo)-[\w-]+)\b/gi;
    for(const m of t.content.matchAll(re)){
      const action=m[1]?`action:${m[1]}`:`selector:${m[2].toLowerCase()}`;
      if(!validAction(action.split(':').slice(1).join(':')))continue;
      if(!declarations.has(action))declarations.set(action,[]);
      if(declarations.get(action).length<25)declarations.get(action).push({path:t.path,line:lineAt(t.content,m.index)});
    }
  }
  const handlerIndex=new Map();
  const handlerPatterns=[
    {kind:'action', re:/\bcase\s*['"]([a-z][\w:-]+)['"]\s*:/gi},
    {kind:'action', re:/\baction\s*={2,3}\s*['"]([a-z][\w:-]+)['"]/gi},
    {kind:'action', re:/\[data-action\s*=\s*['"]([a-z][\w:-]+)['"]\]/gi},
    {kind:'selector',re:/\[(data-(?:eqw|swse|holo)-[\w-]+)(?:\]|\s*=)/gi},
  ];
  for(const h of handlers)for(const {kind,re} of handlerPatterns){
    re.lastIndex=0;
    for(const match of h.content.matchAll(re)){
      const action=`${kind}:${match[1].toLowerCase()}`;
      if(!declarations.has(action))continue;
      if(!handlerIndex.has(action))handlerIndex.set(action,new Map());
      if(!handlerIndex.get(action).has(h.path)) handlerIndex.get(action).set(h.path,{path:h.path,line:lineAt(h.content,match.index),kind:'regex-candidate'});
    }
  }
  const bindings=[];
  for(const [action,sources] of declarations){
    const handlersFound=[...(handlerIndex.get(action)?.values()||[])].slice(0,15);
    bindings.push({action,sources,handlers:handlersFound});
  }
  bindings.sort((a,b)=>a.action.localeCompare(b.action));
  return {schema:'swse.architecture-context.ui-action-leads/1',method:'Literal data-action or namespaced data-attribute in HBS/HTML; JS case/equality/attribute selectors matched by regex; STATIC HINT ONLY',
    scannedTemplates:templates.length,scannedScripts:handlers.length,bindings};
}
