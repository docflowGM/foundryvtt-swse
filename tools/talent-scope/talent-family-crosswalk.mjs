#!/usr/bin/env node
// Talent -> mechanical-family crosswalk (derived, read-only view). Maps each published talent record in packs/talents.db onto the SAME
// F01-F16 planning families as the feat matrix (tools/feat-scope/mechanical-family-matrix.mjs), so shared V2 authorities can be implemented
// and tested once for feats and talents. It is NOT a registry and NOT a completion count: family labels are inferred from the declared
// carriers/rule types/tags and never change a talent's identity, tree, prerequisites or certification (talent identities stay in
// data/canonical/talents.json; corrections use the Talent Certification Amendment process). `evidence` records only what the data DECLARES
// (structured rules, action cards, manual flags, named handler); a declaration is not an executable-completion finding.
// Usage: node tools/talent-scope/talent-family-crosswalk.mjs [--write|--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { familyOf, FAMILIES } from '../feat-scope/mechanical-family-matrix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'data/audits/talent-scope/talent-family-crosswalk.json');
// abilityMeta keys that are bookkeeping, not mechanical carriers
const META_KEYS = new Set(['staticSheetPolicy', 'applicationScope', 'mechanicsMode', 'requiresRuntimeContext', 'requiresSelectedChoice', 'notes', 'implementedBy',
  'conditionSummary', 'status', 'description', 'metadataPhase', 'metadataNotes', 'engineOwner', 'recommendedAction', 'implementationNote', 'source', 'backcheckNotes',
  'tags', 'choiceMetaStatus', 'implementationDeferred', 'implementationStatus', 'runtime', 'resolutionMode', 'manualResolution', 'actionType', 'combatActionId']);

const asArray = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

export function build() {
  const rows = fs.readFileSync(path.join(ROOT, 'packs/talents.db'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const talents = rows.map((r) => {
    const s = r.system ?? {}; const am = s.abilityMeta ?? {};
    const carriers = new Set();
    for (const k of Object.keys(am)) {
      if (META_KEYS.has(k) || /^phase\d|Cleanup$/.test(k)) continue;
      const v = am[k];
      if (Array.isArray(v) && v.length === 0) continue;
      if (k === 'modifiers' && !asArray(v).some((m) => m && m.enabled !== false && m.target && m.target !== 'metadata')) continue;
      carriers.add(k);
    }
    const ruleTypes = [...new Set(asArray(am.rules).map((x) => x?.type).filter(Boolean))].sort();
    const families = [...new Set([...carriers, ...ruleTypes].map((c) => familyOf(c)))];
    const tagFamily = familyOf(...asArray(s.tags));
    const primary = families[0] ?? tagFamily;
    return {
      id: r._id, name: r.name, treeId: s.treeId ?? null, primaryFamily: primary,
      families: families.length ? families.sort() : [tagFamily],
      familyBasis: families.length ? 'declared carriers/rule types' : 'tags only (no declared mechanical carrier)',
      carriers: [...carriers].sort(), ruleTypes,
      evidence: {
        structuredRules: ruleTypes.length > 0,
        actionCard: asArray(am.combatActions).length > 0,
        manualFlag: am.manualResolution === true || asArray(am.combatActions).some((a) => a?.manualResolution === true),
        namedHandler: typeof am.implementedBy === 'string' && am.implementedBy.length > 0,
      },
    };
  }).sort((a, b) => a.id.localeCompare(b.id));
  const byFamily = {};
  for (const f of Object.keys(FAMILIES)) byFamily[f] = { label: FAMILIES[f], primary: talents.filter((t) => t.primaryFamily === f).length, anyEffect: talents.filter((t) => t.families.includes(f)).length };
  return {
    schema: 'talent-family-crosswalk/1',
    note: 'Derived by tools/talent-scope/talent-family-crosswalk.mjs from packs/talents.db and the feat matrix family rules. A planning view, not a registry or completion count. Do not hand-edit; regenerate with --write.',
    totals: { talents: talents.length, uniqueIds: new Set(talents.map((t) => t.id)).size, withStructuredRules: talents.filter((t) => t.evidence.structuredRules).length, tagsOnly: talents.filter((t) => t.familyBasis.startsWith('tags')).length },
    byFamily, talents,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = JSON.stringify(build(), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('talent-family-crosswalk is stale; run with --write'); process.exit(1); }
    console.log('talent-family-crosswalk OK');
  } else if (process.argv.includes('--write')) {
    fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, text);
    const b = JSON.parse(text); console.log(JSON.stringify(b.totals), Object.entries(b.byFamily).map(([k, v]) => `${k}:${v.primary}/${v.anyEffect}`).join(' '));
  } else console.log(text.slice(0, 600));
}
