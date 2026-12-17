/** Rendering the graph's small, source-grounded task context. */
import path from 'node:path';

const cap = (s,n=100)=>String(s||'').length>n?String(s).slice(0,n-1)+'…':String(s||'');
const safe = s => String(s).replace(/[|\r\n]/g,' ').replace(/`/g,"'");
const label = s => safe(s).replace(/"/g, "'").slice(0,95);

export function renderDiagram(result, { maxNodes = 15 } = {}) {
  const nodes=result.selected.slice(0,maxNodes).map(x=>x.path),lookup=new Map(nodes.map((x,i)=>[x,`F${i}`]));
  const lines=['flowchart LR'];
  for(const [p,id] of lookup)lines.push(`    ${id}["${label(path.posix.basename(p))}"]`);
  const shown=new Set();
  for(const e of result.dependencyEdges){
    if(!lookup.has(e.from)||!lookup.has(e.to))continue;
    const key=`${e.from}|${e.to}`;
    if(shown.has(key))continue;
    shown.add(key);
    lines.push(`    ${lookup.get(e.from)} --> ${lookup.get(e.to)}`);
  }
  if(!shown.size)lines.push('    %% No edges among selected top files. Graph is not a runtime call trace.');
  return lines.join('\n')+'\n';
}

export function renderMarkdown(result, { maxTokens = 2500, includeDiagram = false }={}) {
  if(maxTokens<450)throw new Error('Set --max-tokens to at least 450');
  const chars=Math.floor(maxTokens*3.6); // deliberately conservative token budget estimate, not an exact tokenizer
  let body=`# SWSE Repository Context — ${safe(cap(result.query||result.focus.join(', '),130))}\n\n`;
  body+=`**Source:** generated architecture census at \`${result.graphCommit}\` · ${result.registryFiles} indexed files · ${result.edgeCount} static edges.\n`;
  body+='**Evidence classification:** Static structural links only. No FOUNDRY_TESTED/UI_TESTED claim. Current code and actual execution remain authoritative.\n\n';
  body+=`## Relevant domains\n\n${result.matchedDomains.slice(0,6).map(([n])=>`\`${n}\``).join(', ')||'No matched domain'}\n\n`;
  body+='## Read these V2 authority documents first\n\n';
  const docs=['docs/architecture/ARCHITECTURE.md','docs/architecture/v2-contracts/A-global-invariants.md',...result.contractPaths.map(x=>x.path)];
  body+=([...new Set(docs)]).map(p=>`- \`${p}\``).join('\n')+'\n\n';
  body+='## Relevant implementation files (ranked leads)\n\n';
  body+='| File | Evidence | Reachability |\n|---|---|---|\n';
  let included=0;
  for(const x of result.selected){
    const e=x.entry;
    const desc=[e.primarySystem,e.role,(e.exports||[]).slice(0,2).join(', ')].filter(Boolean).join(' · ');
    const line=`| \`${safe(x.path)}\` | ${safe(cap(desc,85))} | ${safe(e.runtimeReachability||'unknown')} |\n`;
    if(body.length+line.length+340>chars)break;
    body+=line; included++;
  }
  if(result.actionCandidates?.length) {
    body+='\n## UI action/selector leads (heuristic; verify actual binding)\n\n';
    for(const a of result.actionCandidates.slice(0,6)) {
      const handlers=a.handlers.slice(0,3).map(h=>`\`${h.path}:${h.line}\``).join(', ')||'none matched';
      const sources=a.sources.slice(0,2).map(h=>`\`${h.path}:${h.line}\``).join(', ');
      const line=`- ${safe(a.action)} — templates: ${sources}; candidate handlers: ${handlers}\n`;
      if(body.length+line.length+300<chars)body+=line;
    }
  }
  body+='\n## Related tests\n\n';
  for(const t of result.tests){
    const line=`- \`${t.path}\`\n`;
    if(body.length+line.length+260>chars)break;
    body+=line;
  }
  body+='\n## Relevant static relationships\n\n';
  for(const e of result.dependencyEdges.slice(0,18)){
    const line=`- \`${e.from}\` → \`${e.to}\` (${e.kind})\n`;
    if(body.length+line.length+260>chars)break;
    body+=line;
  }
  if(includeDiagram){
    const d='\n```mermaid\n'+renderDiagram(result,{maxNodes:Math.min(included,11)})+'```\n';
    if(body.length+d.length+250<chars)body+=d;
  }
  const foot='\n## Next verification\n\nRead the listed source files at the checked-out commit, confirm runtime wiring/permissions, inspect any mutations, and run the relevant tests. A graph reference is not proof a feature is active.\n';
  if(body.length+foot.length>chars)body=body.slice(0,Math.max(0,chars-foot.length-25))+'\n\n[Report trimmed to budget]\n';
  return body+foot;
}

export function impactMarkdown(result, {maxTokens=2500}={}){
  const chars=Math.floor(Math.max(450,maxTokens)*3.6);
  let body=`# SWSE Change Impact — \`${result.file}\`\n\n`;
  body+=`Domain: \`${result.domain||'unknown'}\` · static reachability: \`${result.reachability||'unknown'}\` · search depth: ${result.depth}.\n`;
  if(result.contract)body+=`Authority: \`${result.contract}\`\n`;
  body+='\n## Static dependencies\n';
  for(const e of result.immediateDependencies){const l=`- \`${e.to}\` (${e.kind})\n`;if(body.length+l.length+250<chars)body+=l;}
  body+='\n## Potentially affected consumers (closest first)\n';
  for(const e of result.consumers){const l=`- distance ${e.distance}: \`${e.path}\` [${e.reachability}]\n`;if(body.length+l.length+300<chars)body+=l;}
  body+='\n## Write-site leads (heuristic, NOT verified violations)\n';
  for(const w of result.writerSites.slice(0,12)){const l=`- line ${w.line}: ${w.method} on ${safe(w.receiver)} (${w.classification})\n`;if(body.length+l.length+220<chars)body+=l;}
  body+='\n**Verify before editing:** This graph cannot establish runtime call order, action legality, authorization, or actual UI reachability.\n';
  return body;
}
