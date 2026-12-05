import { populationNote } from './feat-normalization-population.mjs';
// PKG-E2 / F-FEA-003 second pass (owner ruling on AUD-RQ-FEA-003). Reduces the raw key-level pack-vs-hook report to semantic classes. It CLASSIFIES AND CITES; it never
// changes either representation and never decides a rules question. Published rules are authoritative: neither the pack nor the hook wins by default.
//
// Classes (per feat; the worst class over its rule pairs wins, in the order below):
//   RUNTIME_CONSUMER_CONFLICT   the two representations use different rule `type`s (or a different number of rules), so the active runtime routes them through different consumers.
//   MECHANICAL_CONFLICT         same rule type; at least one effective mechanical key is present on both sides with different values.
//   SOURCE_VERIFICATION_REQUIRED same type, no shared-key conflict, but one side carries effective mechanical keys the other lacks (the published text must say whether the absent side implies them).
//   CANONICALLY_RESOLVED        a MECHANICAL_CONFLICT whose differing scalar values appear in the certified canonical rule text for exactly one side (evidence cited; still needs owner confirmation to apply).
//   SEMANTICALLY_EQUIVALENT     identical after (1) identity-alias normalization (the runtime reads raw.option ?? raw.id ?? raw.key ?? raw.name), (2) removal of display-only keys, and
//                               (3) for ATTACK_OPTION, the same default hydration the runtime performs (DEFAULT_ATTACK_OPTIONS merged under the rule).
import fs from 'node:fs';
import path from 'node:path';

const DISPLAY_KEYS = new Set(['label', 'summary', 'description', 'source', 'sourceBook', 'note', 'notes']);
const IDENTITY_KEYS = ['option', 'id', 'key', 'name'];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

export function loadRuntimeConsumerText(root) {
  const files = walk(path.join(root, 'scripts')).filter((f) => !/-normalization-hooks\.js$/.test(f) && !f.includes(`${path.sep}patches${path.sep}`));
  return files.map((f) => ({ file: path.relative(root, f), text: fs.readFileSync(f, 'utf8') }));
}

export function consumersOfType(consumerText, type) {
  const needle = [`'${type}'`, `"${type}"`];
  return consumerText.filter((c) => needle.some((n) => c.text.includes(n))).map((c) => c.file);
}

function identityOf(rule) {
  for (const k of IDENTITY_KEYS) if (rule?.[k] !== undefined && rule?.[k] !== null && rule?.[k] !== '') return String(rule[k]);
  return null;
}

// Effective mechanical view: identity -> `id`, display keys dropped, ATTACK_OPTION defaults merged under the rule (as hydrateOption does).
export function effectiveRule(rule, defaultsTable) {
  const id = identityOf(rule);
  const base = rule?.type === 'ATTACK_OPTION' && id && defaultsTable?.[camel(id)] ? { ...JSON.parse(JSON.stringify(defaultsTable[camel(id)])), ...rule } : { ...rule };
  const out = {};
  for (const [k, v] of Object.entries(base)) {
    if (DISPLAY_KEYS.has(k) || IDENTITY_KEYS.includes(k)) continue;
    out[k] = v;
  }
  if (id) out.id = camel(id);
  return out;
}
function camel(v) { return String(v).trim().replace(/[^a-zA-Z0-9]+(.)/g, (_m, c) => c.toUpperCase()).replace(/^./, (c) => c.toLowerCase()); }

function scalarTokens(v) {
  if (typeof v === 'number') return [String(v)];
  if (typeof v === 'string') return [v.toLowerCase()];
  return [];
}

function canonicalTextFor(identities, name) {
  const rec = identities.find((i) => String(i.displayName ?? i.normalizedName ?? '').toLowerCase() === name.toLowerCase());
  if (!rec) return null;
  const pubs = (rec.certifiedPublications ?? []).map((p) => ({ book: p.book, page: p.canonicalPublication?.page ?? null, canonicalId: p.canonicalId, text: [...(p.content?.canonicalRulesShape ?? []), p.content?.quickSummary ?? ''].join(' ') }));
  return { canonicalId: rec.canonicalId, publications: pubs };
}

export function classifyFeat(d, packRulesByName, hookRules, ctx) {
  // d is a diverge record; packRules / hookRules are the raw arrays.
  const packRules = packRulesByName; // naming kept for call-site clarity
  const notes = [];
  const pairs = [];
  const n = Math.max(packRules.length, hookRules.length);
  for (let i = 0; i < n; i++) pairs.push([packRules[i] ?? null, hookRules[i] ?? null]);
  let cls = 'SEMANTICALLY_EQUIVALENT';
  const rank = { SEMANTICALLY_EQUIVALENT: 0, SOURCE_VERIFICATION_REQUIRED: 1, MECHANICAL_CONFLICT: 2, RUNTIME_CONSUMER_CONFLICT: 3 };
  const bump = (c) => { if (rank[c] > rank[cls]) cls = c; };
  const conflicts = []; const oneSided = []; const typeInfo = [];
  if (packRules.length !== hookRules.length) { bump('RUNTIME_CONSUMER_CONFLICT'); notes.push(`rule count differs (pack ${packRules.length}, hook ${hookRules.length})`); }
  for (const [p, h] of pairs) {
    if (!p || !h) continue;
    if (p.type !== h.type) {
      bump('RUNTIME_CONSUMER_CONFLICT');
      typeInfo.push({ packType: p.type, hookType: h.type, packConsumers: consumersOfType(ctx.consumerText, p.type), hookConsumers: consumersOfType(ctx.consumerText, h.type) });
      continue;
    }
    const pe = effectiveRule(p, ctx.defaults); const he = effectiveRule(h, ctx.defaults);
    for (const k of new Set([...Object.keys(pe), ...Object.keys(he)])) {
      const a = pe[k]; const b = he[k];
      if (JSON.stringify(a) === JSON.stringify(b)) continue;
      if (a === undefined) oneSided.push({ key: k, side: 'hook', value: b });
      else if (b === undefined) oneSided.push({ key: k, side: 'pack', value: a });
      else conflicts.push({ key: k, pack: a, hook: b });
    }
  }
  if (conflicts.length) bump('MECHANICAL_CONFLICT'); else if (oneSided.length) bump('SOURCE_VERIFICATION_REQUIRED');
  const canon = canonicalTextFor(ctx.identities, d.name);
  let resolved = null; const textSupport = [];
  if (cls === 'MECHANICAL_CONFLICT' && canon) {
    const text = canon.publications.map((p) => p.text).join(' ').toLowerCase();
    const has = (tok) => (/^\d+$/.test(tok) ? new RegExp(`(^|[^0-9])${tok}([^0-9]|$)`).test(text) : text.includes(tok));
    const hits = conflicts.map((c) => {
      const pk = scalarTokens(c.pack).filter(has); const hk = scalarTokens(c.hook).filter(has);
      return { key: c.key, numeric: typeof c.pack === 'number' && typeof c.hook === 'number', packMatches: pk.length > 0, hookMatches: hk.length > 0 };
    });
    for (const h of hits) if (h.packMatches !== h.hookMatches) textSupport.push({ key: h.key, textMentions: h.packMatches ? 'pack value' : 'hook value' });
    // Only NUMERIC scalar conflicts can be resolved by the certified text alone; a string such as an activation/action word may describe a different step of the
    // feat (e.g. entering vs ending), so for those the text support is shown as a hint and the case stays a MECHANICAL_CONFLICT.
    const allDecided = hits.length > 0 && hits.every((h) => h.numeric && h.packMatches !== h.hookMatches);
    const sides = new Set(hits.map((h) => (h.packMatches ? 'pack' : 'hook')));
    if (allDecided && sides.size === 1) resolved = { favors: [...sides][0], evidence: canon.publications.map((p) => ({ book: p.book, page: p.page })), keys: hits.map((h) => h.key) };
  }
  if (resolved) cls = 'CANONICALLY_RESOLVED';
  const consumed = (k) => ctx.consumerText.some((c) => new RegExp(`\\b${k}\\b`).test(c.text));
  return {
    name: d.name, cls, hookSource: d.srcs, conflicts, oneSided: oneSided.map((o) => ({ ...o, runtimeReferencesKey: consumed(o.key) })),
    typeInfo, notes, resolved, textSupport, canonicalId: canon?.canonicalId ?? null, publications: canon?.publications.map((p) => ({ book: p.book, page: p.page })) ?? []
  };
}

// Consumer pattern for RUNTIME_CONSUMER_CONFLICT feats (static string-literal scan of non-hook, non-patch runtime files; generic readers are not visible to it).
export function consumerPattern(r) {
  if (!r.typeInfo.length) return 'RULE_COUNT_ONLY';
  const p = r.typeInfo.some((t) => t.packConsumers.length); const h = r.typeInfo.some((t) => t.hookConsumers.length);
  const pAll = r.typeInfo.every((t) => t.packConsumers.length); const hAll = r.typeInfo.every((t) => t.hookConsumers.length);
  if (pAll && hAll) return 'BOTH_CONSUMED';
  if (hAll && !p) return 'PACK_TYPE_NOT_CONSUMED';
  if (pAll && !h) return 'HOOK_TYPE_NOT_CONSUMED';
  if (!p && !h) return 'NEITHER_LITERAL_CONSUMER';
  return 'MIXED';
}

export function hookOnlyCoverage(rep, ctx) {
  return rep.hookOnly.map((h) => {
    const types = [...new Set((h.hookRules ?? []).map((r) => r.type))];
    const canon = canonicalTextFor(ctx.identities, h.name);
    return {
      name: h.name, srcs: h.srcs, ruleCount: (h.hookRules ?? []).length, types,
      typesWithoutConsumer: types.filter((t) => !consumersOfType(ctx.consumerText, t).length),
      canonicalRecord: !!canon, publications: canon?.publications.map((p) => ({ book: p.book, page: p.page })) ?? []
    };
  });
}

const j = (v) => JSON.stringify(v);
export function renderSemanticMarkdown(results, rep, hookOnly) {
  const L = [];
  const by = (c) => results.filter((r) => r.cls === c);
  L.push(`# F-FEA-003 — semantic reconciliation of the ${results.length} differing feats (generated; second pass)`);
  L.push('');
  L.push(populationNote());
  L.push('');
  L.push('Generated by `tests/helpers/feat-semantic-reconcile.mjs` (`node tests/feat-semantic-reconciliation.test.mjs --write`). Input: the raw key-level report (`feat-normalization-vs-pack-diff-report.md`). **Published rules are authoritative; neither the pack nor the hook wins by default. Nothing here overwrites either representation or decides a rules question.**');
  L.push('');
  L.push('## Classes');
  L.push('');
  L.push('| Class | Meaning | Feats |'); L.push('| --- | --- | ---: |');
  L.push(`| SEMANTICALLY_EQUIVALENT | identical after identity-alias normalization (\`option\`/\`id\`/\`key\`/\`name\`, as the runtime reads them), removal of display-only keys, and the runtime's own ATTACK_OPTION default hydration | ${by('SEMANTICALLY_EQUIVALENT').length} |`);
  L.push(`| CANONICALLY_RESOLVED | a conflict on a numeric value that the certified canonical rule text decides for exactly one side (evidence cited; applying it still needs the owner) | ${by('CANONICALLY_RESOLVED').length} |`);
  L.push(`| MECHANICAL_CONFLICT | same rule type; an effective mechanical key is on both sides with different values | ${by('MECHANICAL_CONFLICT').length} |`);
  L.push(`| SOURCE_VERIFICATION_REQUIRED | same type, no conflicting shared key, but one side carries effective mechanical keys the other lacks | ${by('SOURCE_VERIFICATION_REQUIRED').length} |`);
  L.push(`| RUNTIME_CONSUMER_CONFLICT | the representations use different rule \`type\`s or a different number of rules, so the runtime routes them through different consumers | ${by('RUNTIME_CONSUMER_CONFLICT').length} |`);
  L.push('');
  L.push('Method limits: the consumer scan is a static string-literal search of runtime files outside the normalization hooks and patch modules; a generic reader is invisible to it. "Text support" compares scalar values with the certified `canonicalRulesShape`/`quickSummary` words only; it is a pointer for the reviewer, not a finding.');
  L.push('');
  L.push('## RUNTIME_CONSUMER_CONFLICT — consumer pattern');
  L.push('');
  const pat = {}; for (const r of by('RUNTIME_CONSUMER_CONFLICT')) (pat[r.pattern] ??= []).push(r.name);
  L.push('| Pattern | Feats | Names |'); L.push('| --- | ---: | --- |');
  for (const [k, v] of Object.entries(pat).sort()) L.push(`| ${k} | ${v.length} | ${v.join(', ')} |`);
  L.push('');
  L.push('These are engineering/rules-mapping questions, not 59 independent owner rulings: for each, someone must establish whether the two differently-typed rules express the same mechanic. Where the pack\'s rule type has no runtime consumer, that rule is inert at runtime today.');
  L.push('');
  for (const c of ['MECHANICAL_CONFLICT', 'CANONICALLY_RESOLVED', 'SOURCE_VERIFICATION_REQUIRED']) {
    L.push(`## ${c}`); L.push('');
    for (const r of by(c)) {
      const pubs = r.publications.map((p) => `${p.book} p.${p.page}`).join('; ') || '(no certified publication)';
      L.push(`### ${r.name}`);
      L.push(`Publication: ${pubs} · canonicalId \`${r.canonicalId}\` · hook source: ${r.hookSource.join(', ')}`);
      for (const x of r.conflicts) L.push(`- conflict \`${x.key}\`: pack=${j(x.pack)} hook=${j(x.hook)}`);
      for (const x of r.oneSided) L.push(`- ${x.side}-only \`${x.key}\`=${j(x.value)}${x.runtimeReferencesKey ? '' : ' (key not referenced by any runtime consumer)'}`);
      for (const x of r.textSupport) L.push(`- canonical text mentions the ${x.textMentions} for \`${x.key}\` (pointer only)`);
      if (r.resolved) L.push(`- resolved by certified text in favor of the **${r.resolved.favors}** value for ${r.resolved.keys.join(', ')}: ${r.resolved.evidence.map((e) => `${e.book} p.${e.page}`).join('; ')} — owner confirmation required before either side is changed`);
      L.push('');
    }
  }
  L.push('## SEMANTICALLY_EQUIVALENT — proposed consolidation (not applied)'); L.push('');
  for (const r of by('SEMANTICALLY_EQUIVALENT')) L.push(`- ${r.name}: identical effective rule; the pack and hook may be consolidated into one canonical schema entry with a parity test (the classifier itself is that parity check). Not applied: no data or hook was changed.`);
  L.push('');
  L.push('## Hook-only feats (separate coverage concern; not judged)'); L.push('');
  L.push(`${hookOnly.length} feats have rules only in the hooks. ${hookOnly.filter((h) => h.typesWithoutConsumer.length).length} of them use a rule type with no runtime consumer literal (listed below); that means either a generic reader the scan cannot see or a rule that does nothing yet.`);
  L.push('');
  L.push('| Feat | Rules | Rule types | Types with no consumer literal | Certified record |'); L.push('| --- | ---: | --- | --- | --- |');
  for (const h of hookOnly) L.push(`| ${h.name} | ${h.ruleCount} | ${h.types.join(', ')} | ${h.typesWithoutConsumer.join(', ') || '—'} | ${h.canonicalRecord ? 'yes' : 'NO'} |`);
  L.push('');
  return L.join('\n');
}

export function renderOwnerDecisionMarkdown(results) {
  const L = [];
  const open = results.filter((r) => r.cls === 'MECHANICAL_CONFLICT' || r.cls === 'SOURCE_VERIFICATION_REQUIRED' || r.cls === 'CANONICALLY_RESOLVED');
  L.push('# AUD-RQ-FEA-003 — reduced owner-decision list (generated)');
  L.push('');
  L.push(`From 93 raw differences, ${results.filter((r) => r.cls === 'SEMANTICALLY_EQUIVALENT').length} are semantically equivalent and ${results.filter((r) => r.cls === 'RUNTIME_CONSUMER_CONFLICT').length} are representation/consumer questions (see the reconciliation report). The feats below are the ones where the two representations state different mechanics or one carries mechanics the other lacks. No recommendation is made; published text is authoritative.`);
  L.push('');
  L.push('| Feat | Class | What differs | Publication |'); L.push('| --- | --- | --- | --- |');
  for (const r of open) {
    const what = [...r.conflicts.map((x) => `\`${x.key}\` pack=${j(x.pack)} / hook=${j(x.hook)}`), ...r.oneSided.map((x) => `${x.side}-only \`${x.key}\`=${j(x.value)}`)].join('; ');
    L.push(`| ${r.name} | ${r.cls} | ${what.replace(/\|/g, '\\|')} | ${r.publications.map((p) => `${p.book} p.${p.page}`).join('; ')} |`);
  }
  L.push('');
  return L.join('\n');
}
