/**
 * SWSE architecture context query layer. Node stdlib only.
 * Consumes the EXISTING architecture census; creates no new rules authorities.
 * All graph edges are static evidence, not runtime proof.
 */
import fs from 'node:fs';
import path from 'node:path';

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const normalize = p => String(p || '').replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+/g, '/');
const STOP = new Set('a an and are as at be by can do does for from how i in into is it of on or our should the their these this to use using we what when where which who why will with you your fix add make implement issue buggy work working please code system file current real existing actual new'.split(' '));

export const DOMAINS = Object.freeze({
  'actor-core': ['actor', 'actors', 'actorengine', 'document', 'persistence', 'derived', 'hp'],
  'abilities-effects': ['ability', 'abilities', 'modifier', 'modifiers', 'effect', 'stacking', 'attribute'],
  progression: ['chargen', 'character creation', 'levelup', 'level up', 'advancement', 'progression', 'finalization', 'class selection', 'prerequisite', 'session'],
  classes: ['class', 'prestige', 'multiclass'],
  species: ['species', 'race', 'ancestry', 'near human'],
  skills: ['skill', 'skills', 'reroll', 'take 10', 'trained'],
  feats: ['feat', 'feats', 'feat grant'],
  talents: ['talent', 'talents', 'talent tree'],
  force: ['force', 'lightsaber', 'power', 'force points', 'dark side'],
  combat: ['combat', 'attack', 'damage', 'initiative', 'action economy', 'turn'],
  equipment: ['equipment', 'equip', 'inventory', 'weapon', 'armor', 'hand', 'manipulator', 'holster', 'draw weapon', 'stow', 'grip', 'posture', 'slot'],
  customization: ['customization', 'workbench', 'upgrade', 'modification'],
  'store-economy': ['store', 'credits', 'purchase', 'transaction', 'payment', 'trade', 'economy'],
  vehicles: ['vehicle', 'starship', 'pilot', 'crew', 'gunner', 'station'],
  droids: ['droid', 'droids', 'chassis'],
  'npc-followers': ['npc', 'follower', 'companion', 'minion', 'ally'],
  'mentor-suggestion': ['mentor', 'suggestion', 'survey', 'reflection'],
  'galactic-profiles': ['galactic profile', 'archetype', 'profile compiler'],
  holonet: ['holonet', 'holocom', 'holocomm', 'messenger', 'message', 'transmission', 'intel'],
  games: ['pazaak', 'dejarik', 'minigame'],
  houserules: ['house rule', 'house rules', 'settings'],
  'ui-shell': ['ui', 'ux', 'holopad', 'sheet', 'template', 'handlebars', 'layout', 'render', 'button', 'dialog', 'minimize', 'drag drop'],
  governance: ['permission', 'authorization', 'mutation', 'actorengine', 'security', 'approval'],
  infrastructure: ['hook', 'init', 'registration', 'bootstrap', 'socket'],
  'data-registries': ['registry', 'compendium', 'canonical', 'database'],
  'settings-config': ['setting', 'configuration', 'localization'],
  chat: ['chat', 'dice', 'message card'],
  rolls: ['roll', 'dice', 'rollcore'],
});

export const CONTRACTS = Object.freeze({
  'actor-core': 'B-ACT-actor-core.md',
  'abilities-effects': 'B-ABL-abilities-effects.md',
  progression: 'B-PRG-progression.md',
  classes: 'B-CLS-classes.md',
  species: 'B-SPC-species.md',
  skills: 'B-SKL-skills.md',
  feats: 'B-FEA-feats.md',
  talents: 'B-TAL-talents.md',
  force: 'B-FRC-force.md',
  combat: 'B-CMB-combat.md',
  equipment: 'B-EQP-equipment.md',
  customization: 'B-CUS-customization.md',
  'store-economy': 'B-STO-store-economy.md',
  vehicles: 'B-VEH-vehicles.md',
  droids: 'B-DRD-droids.md',
  'npc-followers': 'B-NPC-npc-followers.md',
  'mentor-suggestion': 'B-MEN-mentor-suggestion.md',
  'galactic-profiles': 'B-GAL-galactic-profiles.md',
  holonet: 'B-HOL-holonet.md',
  games: 'B-GAM-games.md',
  houserules: 'B-HRL-houserules.md',
  'ui-shell': 'B-UIS-ui-shell.md',
  governance: 'B-GOV-governance.md',
  infrastructure: 'B-INF-infrastructure.md',
  'data-registries': 'B-DAT-data-registries.md',
  'settings-config': 'B-SET-settings-config.md',
  chat: 'B-CHT-chat.md',
  rolls: 'B-ROL-rolls.md',
});

export function words(s) {
  const spaced = String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2');
  return [...new Set(spaced.toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 2 && !STOP.has(x)))];
}

function filenames(root) {
  const index = readJson(path.join(root, 'registry', 'index.json'));
  if (index.schema !== 'swse.architecture-census.registry-index/1') throw new Error('Unsupported registry index schema');
  const shards = Object.keys(index.shards || {}).sort();
  if (!shards.length) throw new Error('No census registry shards');
  const files = [];
  for (const shard of shards) {
    const data = readJson(path.join(root, 'registry', `${shard}.json`));
    if (data.schema !== 'swse.architecture-census.registry/1') throw new Error(`Unsupported registry shard schema: ${shard}`);
    files.push(...(data.files || []));
  }
  return files;
}

export function loadCensus(root) {
  const importGraph = readJson(path.join(root, 'import-graph.json'));
  if (importGraph.schema !== 'swse.architecture-census.import-graph/1') throw new Error('Unsupported import-graph schema');
  const registry = filenames(root);
  const commits = new Set([importGraph.auditedCommit, ...registry.slice(0, 5).map(x => x.auditedCommit).filter(Boolean)]);
  const byPath = new Map();
  for (const r of registry) {
    if (!r.path || byPath.has(normalize(r.path))) throw new Error(`Missing/duplicate registry path: ${r.path}`);
    byPath.set(normalize(r.path), r);
  }
  const out = new Map(), inbound = new Map(), allEdges = [], edgeKeys = new Set();
  function add(from, to, kind) {
    from = normalize(from); to = normalize(to);
    if (!from || !to || from === to || !byPath.has(from) || !byPath.has(to)) return;
    const key = `${from}\u0000${to}\u0000${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    const edge = { from, to, kind };
    allEdges.push(edge);
    if (!out.has(from)) out.set(from, []);
    if (!inbound.has(to)) inbound.set(to, []);
    out.get(from).push(edge); inbound.get(to).push(edge);
  }
  for (const e of importGraph.edges || []) {
    if (Array.isArray(e) && e.length >= 3) add(e[0], e[1], `import:${e[2]}`);
  }
  // Existing census identifies literal refs; do not invent dynamic invocation edges.
  for (const r of registry) {
    for (const file of r.templatesReferenced || []) {
      if (typeof file === 'string') add(r.path, file.replace(/^\/systems\/foundryvtt-swse\//, ''), 'template-reference');
    }
    for (const item of r.referencedBy || []) {
      const from = typeof item === 'string' ? item : item?.path;
      if (from) add(from, r.path, 'source-string-reference');
    }
    for (const p of r.tests?.direct || []) {
      const testPath = typeof p === 'string' ? p : p?.path;
      if (testPath) add(testPath, r.path, 'test-import');
    }
  }
  let writers = { sites: [] }, registrations = {};
  const readOptional = file => { try { return readJson(path.join(root, file)); } catch(e) { if(e.code === 'ENOENT') return null; throw e; } };
  writers = readOptional('state-writers.json') || writers;
  registrations = readOptional('registrations.json') || registrations;
  const reachability = readOptional('reachability.json') || {};
  const uiActions = readOptional('ui-action-leads.json');
  if(uiActions?.schema === 'swse.architecture-context.ui-action-leads/1') {
    for (const entry of uiActions.bindings || []) {
      for (const source of entry.sources || []) for (const handler of entry.handlers || []) {
        add(source.path, handler.path, `ui-action-candidate:${entry.action}`);
      }
    }
  }
  const byWriter = new Map();
  for (const row of writers.sites || []) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const file = normalize(row[0]);
    if (!byWriter.has(file)) byWriter.set(file, []);
    byWriter.get(file).push({ line: row[1], method: row[2], classification: row[3], receiver: row[4] });
  }
  const hooks = new Map(), sheets = new Map(), sockets = new Map();
  for (const h of registrations.hooks || []) for (const site of h.sites || []) {
    if (!hooks.has(site.path)) hooks.set(site.path, []);
    hooks.get(site.path).push({ name: h.name, line: site.line, reachable: site.reachable });
  }
  for (const s of registrations.sheets || []) {
    if (!sheets.has(s.path)) sheets.set(s.path, []);
    sheets.get(s.path).push(s);
  }
  for (const s of registrations.sockets || []) {
    if (!sockets.has(s.path)) sockets.set(s.path, []);
    sockets.get(s.path).push(s);
  }
  return {
    dir: root, auditedCommit: importGraph.auditedCommit, registry, byPath, out, inbound, edges: allEdges,
    writers: byWriter, hooks, sheets, sockets, reachability, uiActions,
    censusIntegrity: commits.size <= 1 ? 'consistent' : 'mixed-commit-evidence',
  };
}

export function matchDomains(query) {
  const raw = String(query).toLowerCase();
  const tokens = new Set(words(query));
  const matches = [];
  for (const [domain, aliases] of Object.entries(DOMAINS)) {
    let score = 0;
    if (tokens.has(domain)) score += 12;
    for (const a of aliases) {
      if (a.includes(' ')) { if (raw.includes(a)) score += 8; }
      else if (tokens.has(a)) score += 5;
    }
    if (score) matches.push([domain, score]);
  }
  return matches.sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
}

const isTest = p => p.startsWith('tests/') || /\.test\.[cm]?js$/.test(p);
function lexicalScore(r, queryWords, explicitPaths, domains) {
  const p = normalize(r.path), lower = p.toLowerCase();
  const base = lower.split('/').pop() || '';
  const toks = new Set(words(p));
  const symbols = new Set(words([...(r.exports || []), ...(r.classes || [])].join(' ')));
  let score = 0;
  for (const name of explicitPaths) {
    if (p === name) score += 180;
    else if (p.endsWith('/' + name)) score += 85;
    else if (lower.includes(name.toLowerCase())) score += 30;
  }
  for (const term of queryWords) {
    if (base.toLowerCase().includes(term)) score += 11;
    else if (toks.has(term)) score += 5;
    else if (lower.includes(term)) score += 2;
    if (symbols.has(term)) score += 5;
  }
  const domainScore = domains.find(([d]) => d === r.primarySystem)?.[1] || 0;
  score += Math.min(18, domainScore * 1.5);
  if (r.path.startsWith('scripts/')) score += 3;
  if (r.path.startsWith('templates/')) score += 1;
  if (isTest(p)) score *= .42;
  if (r.path.startsWith('docs/') || r.path.startsWith('data/audits/')) score *= .24;
  if (/^(?:orphan-unreferenced|unreachable-importers-only|tool-only-import|test-only-import)$/.test(r.runtimeReachability || '')) score *= .63;
  if (r.runtimeReachability === 'reachable-static') score += 2;
  return score;
}

/** Graph-local retrieval, with rank hints, never assertions of runtime invocation. */
export function queryGraph(graph, { query = '', focus = [], action = '', maxFiles = 18, depth = 1, includeTests = true } = {}) {
  const terms = words(query);
  const domains = matchDomains(query);
  const focused = focus.map(normalize);
  if (!terms.length && !focused.length && !action) throw new Error('Provide --query text, --file paths, or --action');
  const base = new Map();
  for (const r of graph.registry) {
    const score = lexicalScore(r, terms, focused, domains);
    if (score > 3) base.set(r.path, score);
  }
  // Exact action-name queries create focused, traceable seeds rather than guessing by filenames.
  const actionLabel = action ? (action.includes(':') ? action : `action:${action}`) : null;
  if (actionLabel && graph.uiActions) {
    for (const entry of graph.uiActions.bindings || []) if (entry.action === actionLabel) {
      for (const source of entry.sources || []) if (graph.byPath.has(source.path)) base.set(source.path, (base.get(source.path)||0)+150);
      for (const handler of entry.handlers || []) if (graph.byPath.has(handler.path)) base.set(handler.path, (base.get(handler.path)||0)+100);
    }
  }
  const seeded = [...base.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0, Math.max(5, Math.min(14,maxFiles)));
  const scores = new Map(seeded);
  const why = new Map(seeded.map(([k]) => [k, ['direct-term/domain match']]));
  let frontier = seeded.map(([k,v])=>({path:k,score:v}));
  for (let h = 1; h <= Math.max(0, Math.min(3, depth)); h++) {
    const next = [];
    for (const {path: src,score} of frontier) {
      const adj = [
        ...(graph.out.get(src) || []).map(e=>({neighbor:e.to,via:`dependency of ${src}`,kind:e.kind,forward:true})),
        ...(graph.inbound.get(src) || []).map(e=>({neighbor:e.from,via:`consumer of ${src}`,kind:e.kind,forward:false})),
      ];
      for (const e of adj) {
        if (e.kind === 'test-import' && !includeTests) continue;
        const r = graph.byPath.get(e.neighbor);
        if (!r) continue;
        const affinity = domains.some(([d]) => d === r.primarySystem) ? 1.25 : .7;
        const promotion = score * (e.forward ? .27 : .17) * affinity / (h === 1 ? 1 : (h * 1.75));
        const v = (base.get(e.neighbor) || 0) + promotion;
        if (v > (scores.get(e.neighbor) || 0)) {
          scores.set(e.neighbor,v);
          why.set(e.neighbor,[e.via,e.kind]);
          if (h < depth) next.push({path:e.neighbor,score:promotion});
        }
      }
    }
    frontier = next.sort((a,b)=>b.score-a.score).slice(0,55);
  }
  const ranked = [...scores.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const selected = ranked.filter(([p])=>!isTest(p)&&!p.startsWith('docs/')&&!p.startsWith('data/audits/')).slice(0,maxFiles)
    .map(([p,score])=>({ path:p,score:+score.toFixed(2),reason:why.get(p)||[],entry:graph.byPath.get(p) }));
  const selectedSet = new Set(selected.map(r=>r.path));
  const tests = new Map();
  if(includeTests) for(const item of selected){
    const file=item.path;
    for (const t of item.entry.tests?.direct || []) {
      const testPath = typeof t === 'string' ? t : t?.path;
      if(testPath && isTest(testPath)) tests.set(testPath,(tests.get(testPath)||0)+3);
    }
    for (const e of graph.inbound.get(file) || []) if(isTest(e.from)) tests.set(e.from,(tests.get(e.from)||0)+2);
  }
  const relatedTests=[...tests.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,12).map(([p,weight])=>({path:p,weight}));
  const actionCandidates=(graph.uiActions?.bindings || []).filter(a => (actionLabel && a.action===actionLabel) ||
    [...(a.sources||[]),...(a.handlers||[])].some(x=>selectedSet.has(x.path))).slice(0,12).map(a=>({
      action:a.action,sources:a.sources.slice(0,8),handlers:a.handlers.slice(0,8),verification:'static-regex-candidate'
    }));
  const dependencies=graph.edges.filter(e=>selectedSet.has(e.from) && selectedSet.has(e.to) && !e.kind.startsWith('test-'));
  const domainPaths=[];
  for(const [d] of domains.slice(0,4)) {
    const f=CONTRACTS[d];
    if(f){const p=`docs/architecture/v2-contracts/${f}`; if(graph.byPath.has(p)) domainPaths.push({domain:d,path:p})}
  }
  return { query, focus:focused, action:actionLabel, terms, matchedDomains:domains, selected, tests:relatedTests, actionCandidates,
    dependencyEdges:dependencies, contractPaths:domainPaths, graphCommit:graph.auditedCommit,
    edgeCount:graph.edges.length, registryFiles:graph.registry.length };
}

export function impactGraph(graph, file, { depth = 2, maxFiles = 30 }={}) {
  file=normalize(file);
  if (!graph.byPath.has(file)) throw new Error(`File missing from index: ${file}`);
  const seen = new Map([[file,0]]), queue=[file];
  while(queue.length){
    const p=queue.shift(),level=seen.get(p);
    if(level>=Math.min(5,Math.max(1,depth)))continue;
    for(const edge of graph.inbound.get(p)||[]){
      if(!seen.has(edge.from)){seen.set(edge.from,level+1);queue.push(edge.from)}
    }
  }
  const direct=graph.out.get(file)||[];
  const consumers=[...seen.entries()].filter(([p])=>p!==file).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0])).slice(0,maxFiles)
    .map(([path,distance])=>({path,distance,reachability:graph.byPath.get(path)?.runtimeReachability||null}));
  const tests=consumers.filter(x=>isTest(x.path)).map(x=>x.path);
  const domain=graph.byPath.get(file)?.primarySystem;
  const contract=CONTRACTS[domain];
  return { file, depth, domain, reachability:graph.byPath.get(file)?.runtimeReachability,
    immediateDependencies:direct.slice(0,maxFiles), consumers, tests, writerSites:graph.writers.get(file)||[],
    contract:contract?`docs/architecture/v2-contracts/${contract}`:null,
    note:'Reverse imports and static references are change-impact leads; runtime behavior remains unproven.' };
}
