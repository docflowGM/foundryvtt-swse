#!/usr/bin/env node
// Effect-level rows for the unified feat + talent campaign, one family cluster at a time (currently F01 HP/healing and F11 Condition Track).
// DERIVED planning view, not a registry and not a completion count. Each row is one mechanical clause found in the CERTIFIED rules text of a
// canonical feature (packs/talents.db and packs/feats.db production records), keeps the parent canonical id, and carries the matched sentence as
// evidence. Extraction is a deterministic phrase match: it never infers a mechanic the text does not state, and `status` stays
// EXTRACTED_NOT_VERIFIED until a person/test establishes runtime behavior. `runtimeDeclared` only reports what the record declares (a structured
// rule, a named handler, an action card): a declaration is not a working consumer. Feat rows carry the existing feat-matrix status where one exists.
// Usage: node tools/talent-scope/effect-rows.mjs [--write|--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'data/audits/talent-scope/effect-rows-F01-F11.json');
const FEAT_MATRIX = path.join(ROOT, 'data/audits/feat-scope/mechanical-family-matrix.json');

// kind -> [family, regex over one sentence of certified text]. A sentence can yield several kinds.
const PATTERNS = [
  ['BONUS_HIT_POINTS', 'F01', /\b(bonus|temporary) hit points\b/i],
  ['HEAL_HIT_POINTS', 'F01', /\b(heals?|regains?|restores?|recovers?)\b[^.]*\bhit points\b|\bhit points\b[^.]*\b(healed|restored|regained)\b|\bheal(s|ed)? (damage|wounds)\b/i],
  ['SECOND_WIND', 'F01', /\bsecond wind\b/i],
  ['CONDITION_TRACK_STEP', 'F11', /\bcondition track\b[^.]*|[^.]*\bcondition track\b/i],
  ['PERSISTENT_CONDITION', 'F11', /\bpersistent\b[^.]*\bcondition|\bpersistent condition/i],
];
const STEP = /([+−-]\s?\d+|one|two|three|an additional|one less|one fewer)\s+steps?|\bsteps?\b/i;

const strip = (h) => String(h ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const sentences = (t) => t.split(/(?<=[.!?])\s+(?=[A-Z(])/).map((s) => s.trim()).filter(Boolean);
const readDb = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

function declared(r) {
  const am = r.system?.abilityMeta ?? {};
  const arr = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
  return {
    structuredRule: arr(am.rules).length > 0 || arr(am.resourceRules && Object.values(am.resourceRules).flat()).length > 0,
    namedHandler: typeof am.implementedBy === 'string' && am.implementedBy.length > 0,
    actionCard: arr(am.combatActions).length > 0,
    manualFlag: am.manualResolution === true || arr(am.combatActions).some((a) => a?.manualResolution === true),
  };
}

export function build() {
  const featStatus = new Map();
  for (const e of JSON.parse(fs.readFileSync(FEAT_MATRIX, 'utf8')).effects) {
    const k = e.feat; (featStatus.get(k) ?? featStatus.set(k, []).get(k)).push(`${e.effectKey}=${e.effectStatus}/${e.executionMode}`);
  }
  const rows = [];
  for (const [type, db] of [['TALENT', 'packs/talents.db'], ['FEAT', 'packs/feats.db']]) {
    for (const r of readDb(db)) {
      const s = r.system ?? {};
      const text = strip(typeof s.description === 'object' ? s.description?.value : s.description) || strip(s.benefit);
      const dc = declared(r); let n = 0;
      for (const sent of sentences(text)) {
        for (const [kind, family, re] of PATTERNS) {
          if (!re.test(sent)) continue;
          if (kind === 'CONDITION_TRACK_STEP' && !STEP.test(sent) && !/negate|does not|not move|avoid/i.test(sent)) continue;
          rows.push({
            effectId: `${r._id}:${kind}:${++n}`, featureType: type, canonicalId: r._id, name: r.name,
            tree: type === 'TALENT' ? (s.treeId ?? null) : null, family, kind, evidence: sent.slice(0, 400),
            runtimeDeclared: dc, status: 'EXTRACTED_NOT_VERIFIED',
            featMatrix: type === 'FEAT' ? (featStatus.get(r.name) ?? null) : null,
          });
        }
      }
    }
  }
  rows.sort((a, b) => a.effectId.localeCompare(b.effectId));
  const count = (f) => rows.filter(f).length;
  const feats = new Set(rows.filter((r) => r.featureType === 'FEAT').map((r) => r.canonicalId));
  const talents = new Set(rows.filter((r) => r.featureType === 'TALENT').map((r) => r.canonicalId));
  return {
    schema: 'unified-effect-rows/1',
    note: 'Derived by tools/talent-scope/effect-rows.mjs from certified production rules text. Planning view only; phrase extraction, not verified mechanics. Regenerate with --write.',
    clusters: ['F01', 'F11'],
    totals: { effects: rows.length, features: { feats: feats.size, talents: talents.size }, byFamily: { F01: count((r) => r.family === 'F01'), F11: count((r) => r.family === 'F11') },
      byKind: Object.fromEntries(PATTERNS.map(([k]) => [k, count((r) => r.kind === k)])), withStructuredRuleDeclared: count((r) => r.runtimeDeclared.structuredRule) },
    rows,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = JSON.stringify(build(), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('effect-rows-F01-F11 is stale; run with --write'); process.exit(1); }
    console.log('effect-rows-F01-F11 OK');
  } else if (process.argv.includes('--write')) { fs.writeFileSync(OUT, text); console.log(JSON.stringify(JSON.parse(text).totals)); }
  else console.log(text.slice(0, 500));
}
