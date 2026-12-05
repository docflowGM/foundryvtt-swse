// EVIDENCE ONLY — not an operational feat authority (nothing under scripts/, templates/ or the generator may read this output).
// Phase 5C-M1A: effect-level crosswalk of every canonical feat declaration against the V2 execution contract that is supposed to read it.
// Reads the committed matrix + packs/feats.db; classifies each of the matrix's effect entries. Static classification is labelled STATIC;
// only entries backed by tests/feat-v2-contract-probes.test.mjs executions are labelled RUNTIME_PROBED. No feat data/mechanics are changed.
//   node tools/architecture-census/feat-v2-contract-crosswalk.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const IN = `${root}/data/audits/architecture-census/implementation/feat-mechanical-matrix.json`;
const OUT_JSON = `${root}/data/audits/architecture-census/implementation/feat-v2-contract-crosswalk.json`;
const OUT_MD = `${root}/docs/audits/feat-v2-contract-crosswalk.md`;
const matrix = JSON.parse(fs.readFileSync(IN, 'utf8'));
const pack = new Map(fs.readFileSync(`${root}/packs/feats.db`, 'utf8').split('\n').filter(Boolean).map((l) => { const d = JSON.parse(l); return [d._id, d]; }));

// Fields that are display/provenance/scope metadata, never mechanics. (Engine-read scope metadata such as mechanicsMode is classified
// separately: it is read by ModifierEngine.isModifierAllowedInContext on the defense/skill paths but not by collectModifierRollBonuses.)
const DISPLAY_OR_PROVENANCE = new Set(['label', 'summary', 'description', 'source', 'note', 'notes', 'title', 'text', 'conditionSummary', 'metadataPhase', 'metadataNotes', 'status', 'priority', 'enabled']);
const SCOPE_METADATA = new Set(['mechanicsMode', 'applicationScope', 'staticSheetPolicy', 'requiresRuntimeContext', 'requiresSelectedChoice', 'predicateRequirements']);
const ADVISORY_CARRIERS = new Set(['gmManaged', 'conditionNotes', 'ruleNotes', 'synergyNotes', 'combatActionCardNotes', 'combatActionCardSource', 'puntedTo', 'choiceKind']);

// Executed in tests/feat-v2-contract-probes.test.mjs (real resolvers against the shipped pack record). Everything else is STATIC.
const RUNTIME = {
  'Point-Blank Shot': { class: 'ALIGNED', note: 'M1B-1: damage delta +1 (single applicator: typed pool; ScopedCombatFeatResolver defers for data-driven records, was +2 in M1A); attack delta +1 applied only by the name-keyed branch because collectModifierRollBonuses skips attack.bonus without the selected-choice predicate (ECG-002: typed attack declaration unread)' },
  'Dodge': { class: 'ALIGNED', note: 'PASSIVE/MODIFIER registers defense.reflex +1 untyped through PassiveAdapter -> ModifierEngine._getPassiveModifiers (registration probed; defense aggregation not probed). Typing: declared untyped, printed bonus kind not adjudicated here' },
  'Martial Arts I': { class: 'ALIGNED', note: 'registers defense.reflex +1 dodge via PassiveAdapter -> ModifierEngine (registration probed)' },
  'Martial Arts II': { class: 'ALIGNED', note: 'as Martial Arts I (registration probed); die step is a separate UNARMED_DAMAGE_STEP effect' },
  'Martial Arts III': { class: 'ALIGNED', note: 'as Martial Arts I (registration probed)' },
};

function classify(row, e) {
  const p = pack.get(row.canonicalId);
  const sub = `${p?.system?.executionModel}/${p?.system?.subType}`;
  const unread = (e.fieldsUnreadByContract ?? []);
  const mech = unread.filter((k) => !DISPLAY_OR_PROVENANCE.has(k));
  const scope = mech.filter((k) => SCOPE_METADATA.has(k));
  const real = mech.filter((k) => !SCOPE_METADATA.has(k));
  let cls; let basis;
  if (row.duplicateRuleKeys.length && e.carrier === 'rules' && row.duplicateRuleKeys.some((k) => k.startsWith(`${e.type}::`))) { cls = 'DUPLICATE_OR_REDUNDANT'; basis = `two live declarations share key ${row.duplicateRuleKeys.join(', ')}`; }
  else if (ADVISORY_CARRIERS.has(e.carrier) || e.type === 'ATTACK_ADVISORY_OPTION' || /ADVISORY|_NOTE$/.test(e.type ?? '')) { cls = 'MANUAL_OR_ADVISORY'; basis = 'carrier/type is descriptive or GM-adjudicated by design'; }
  else if (!e.owners.length) { cls = 'CONTRACT_EXTENSION_REQUIRED'; basis = 'no runtime reader found for this carrier/type; whether an existing V2 domain contract can host it (adapter) or a new contract is needed is the M1B domain review'; }
  else if (real.length) { cls = 'ADAPTER_REQUIRED'; basis = `reader exists but does not read declared field(s): ${real.join(', ')}`; }
  else { cls = 'ALIGNED'; basis = scope.length ? `declared fields read by the designated contract; scope metadata (${scope.join(', ')}) is not read by every reader (see inventory)` : 'declared fields read by the designated contract'; }
  const rt = RUNTIME[row.name];
  const evidence = rt && (e.carrier === 'modifiers' || e.type === 'ATTACK_OPTION') ? 'RUNTIME_PROBED' : 'STATIC';
  if (rt && evidence === 'RUNTIME_PROBED' && e.carrier === 'modifiers') { cls = rt.class === 'DUPLICATE_OR_REDUNDANT' ? rt.class : cls; basis = `${basis}; ${rt.note}`; }
  return { effectId: e.effectId, feat: row.name, canonicalId: row.canonicalId, carrier: e.carrier, type: e.type, subtype: e.carrier === 'modifiers' ? sub : undefined, contract: e.contract, consumerFunction: e.consumerFunction, mechanicalFieldsUnread: real, scopeMetadataUnread: scope, class: cls, evidence, basis };
}

const effects = matrix.rows.flatMap((r) => r.effects.map((e) => classify(r, e)));
const count = (f) => effects.reduce((m, x) => { const k = f(x); m[k] = (m[k] ?? 0) + 1; return m; }, {});
const out = {
  schema: 'feat-v2-contract-crosswalk/1', evidenceOnly: true, generatedBy: 'tools/architecture-census/feat-v2-contract-crosswalk.mjs',
  note: 'Crosswalk of the matrix effect entries against the V2 contract that reads them. Classes: ALIGNED, ADAPTER_REQUIRED, CONTRACT_EXTENSION_REQUIRED, DUPLICATE_OR_REDUNDANT, MANUAL_OR_ADVISORY. STATIC = source inspection of readers; RUNTIME_PROBED = executed in tests/feat-v2-contract-probes.test.mjs. No certification is implied.',
  summary: { effects: effects.length, byClass: count((x) => x.class), byEvidence: count((x) => x.evidence), runtimeProbedFeats: Object.keys(RUNTIME) },
  effects
};
const json = `${JSON.stringify(out, null, 2)}\n`;
const md = ['# Feat V2 contract crosswalk (Phase 5C-M1A, evidence only)', '', 'Generated by `tools/architecture-census/feat-v2-contract-crosswalk.mjs` from the committed matrix. Static classification is not execution proof; only RUNTIME_PROBED rows are executed.', '', '| Class | Effects |', '| --- | ---: |', ...Object.entries(out.summary.byClass).map(([k, v]) => `| ${k} | ${v} |`), '', '| Evidence | Effects |', '| --- | ---: |', ...Object.entries(out.summary.byEvidence).map(([k, v]) => `| ${k} | ${v} |`), '', 'Per-effect rows: `data/audits/architecture-census/implementation/feat-v2-contract-crosswalk.json`.', ''].join('\n');
if (process.argv.includes('--write')) { fs.writeFileSync(OUT_JSON, json); fs.writeFileSync(OUT_MD, md); console.log(JSON.stringify(out.summary, null, 1)); }
else if (process.argv.includes('--check')) { const ok = fs.existsSync(OUT_JSON) && fs.readFileSync(OUT_JSON, 'utf8') === json; console.log(ok ? 'crosswalk current' : 'crosswalk STALE'); process.exit(ok ? 0 : 1); }
else console.log(JSON.stringify(out.summary, null, 1));
