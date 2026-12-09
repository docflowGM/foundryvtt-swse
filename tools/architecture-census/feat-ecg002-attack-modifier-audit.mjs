#!/usr/bin/env node
// Phase 5C — ECG-002 effect-level audit (evidence only; no production change).
// Owner ruling 2026-12-04: Point-Blank Shot's typed attack contribution should become authoritative, but no consumer change may enable the
// previously unread roll-path attack modifiers until every one is classified for predicates, existing runtime implementation and duplication.
// Scope: every shipped feat modifier targeting "attack"/"attack.bonus" WITHOUT "attack.weapon-matches-selected-choice" (the ones
// collectModifierRollBonuses skips today). The proposed extension (ECG-002) would read such a modifier only when it is enabled, non-zero and
// every predicate is one modifierAppliesToWeaponRoll evaluates; anything else stays skipped. For the modifiers that WOULD start applying, the
// REAL resolveAttackBonus is executed with the shipped record in contexts that satisfy the predicates, to see whether an attack bonus is
// already applied by another path (duplication risk).
// Usage: node tools/architecture-census/feat-ecg002-attack-modifier-audit.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_JSON = path.join(ROOT, 'data/audits/architecture-census/implementation/feat-ecg002-attack-modifier-audit.json');
const OUT_MD = path.join(ROOT, 'docs/audits/feat-ecg002-attack-modifier-audit.md');
const P = await import(path.join(ROOT, 'tests/helpers/feat-v2-probes.mjs'));
const V = await import(path.join(ROOT, 'tools/phase-5c-ratchet/feat-contract-validator.mjs'));
const C = await V.loadContracts();

// runtime source index: where a feat name appears outside generated data (normalization hooks listed separately)
const runtime = [];
(function walk(d) { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) runtime.push([p, fs.readFileSync(path.join(ROOT, p), 'utf8')]); } })('scripts');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const handlersFor = (name) => {
  const forms = [name, slug(name), name.replace(/[^A-Za-z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toLowerCase())];
  const EXEC_DIRS = ['scripts/engine/combat/', 'scripts/engine/feat/', 'scripts/engine/feats/', 'scripts/combat/', 'scripts/rolls/', 'scripts/engine/effects/'];
  return runtime.filter(([p]) => EXEC_DIRS.some((d) => p.startsWith(d))).filter(([, t]) => forms.some((f) => f.length > 3 && (t.includes(`'${f}'`) || t.includes(`"${f}"`)))).map(([p]) => p).sort();
};

// every pack whose records can be embedded on an actor: the roll path iterates over ALL actor items (actorItems), not only feats
const PACKS = fs.readdirSync(path.join(ROOT, 'packs')).filter((f) => f.endsWith('.db')).sort();
const records = PACKS.flatMap((f) => fs.readFileSync(path.join(ROOT, 'packs', f), 'utf8').split('\n').filter(Boolean).map((l) => { try { return { ...JSON.parse(l), __pack: f }; } catch { return null; } }).filter(Boolean));
const rows = [];
for (const rec of records) {
  (rec.system?.abilityMeta?.modifiers ?? []).forEach((m, index) => {
    const targets = Array.isArray(m.target) ? m.target : [m.target];
    if (!targets.some((t) => t === 'attack' || t === 'attack.bonus')) return;
    const preds = Array.isArray(m.predicates) ? m.predicates : [];
    if (preds.includes('attack.weapon-matches-selected-choice')) return;
    const unknown = preds.filter((p) => !C.rollPredicates.includes(p));
    const value = Number(m.value ?? 0);
    let cls; let reason;
    if (m.enabled === false) { cls = 'SKIPPED_DISABLED'; reason = 'enabled:false — modifierAppliesToWeaponRoll returns false; no change under ECG-002'; }
    else if (!Number.isFinite(value) || value === 0) { cls = 'SKIPPED_ZERO_VALUE'; reason = 'value 0 — collectModifierRollBonuses skips it; no change'; }
    else if (unknown.length) { cls = 'SKIPPED_UNEVALUATED_PREDICATE'; reason = `predicate(s) ${unknown.join(', ')} not evaluated by modifierAppliesToWeaponRoll (default: false); no change`; }
    else { cls = 'WOULD_APPLY'; reason = 'enabled, non-zero, all predicates roll-evaluable: would start applying under ECG-002'; }
    const row = { feat: rec.name, pack: rec.__pack, itemType: rec.type ?? null, modifierIndex: index, executionModel: rec.system.executionModel ?? null, subType: rec.system.subType ?? null, target: targets.join('|'), type: m.type ?? null, value, predicates: preds, enabled: m.enabled !== false, class: cls, reason, runtimeHandlers: handlersFor(rec.name) };
    if (cls === 'WOULD_APPLY') {
      const contexts = [];
      const wantsRanged = preds.includes('attack.with-ranged') || preds.includes('range.within-point-blank');
      const wantsMelee = preds.includes('attack.with-melee');
      const ctx = preds.includes('range.within-point-blank') ? { pointBlankRange: true } : {};
      if (wantsRanged || !wantsMelee) contexts.push(['ranged', P.ranged(), ctx]);
      if (wantsMelee || !wantsRanged) contexts.push(['melee', P.melee(), ctx]);
      const embedded = { name: rec.name, system: rec.system, flags: rec.flags ?? {} };
      const delta = (weapon, c) => {
        const base = Number(P.math.resolveAttackBonus(P.makeActor(), weapon, null, c)?.total ?? P.math.resolveAttackBonus(P.makeActor(), weapon, null, c));
        const actor = P.makeActor(); actor.items = Object.assign([{ id: 'x0', type: rec.type, ...embedded }], { get(id) { return this.find((i) => i.id === id); } });
        const withIt = Number(P.math.resolveAttackBonus(actor, weapon, null, c)?.total ?? P.math.resolveAttackBonus(actor, weapon, null, c));
        return { base, withFeat: withIt, delta: withIt - base };
      };
      row.probes = contexts.map(([label, weapon, c]) => ({ context: label, ...delta(weapon, c) }));
      const applied = row.probes.filter((p) => p.delta !== 0);
      row.currentAttackApplication = applied.length ? 'APPLIED_BY_ANOTHER_PATH' : 'NOT_APPLIED';
      row.duplicationRisk = applied.some((p) => p.delta === value) ? 'DUPLICATE_IF_ENABLED' : applied.length ? 'DIFFERENT_VALUE_ALREADY_APPLIED' : 'NONE_OBSERVED';
      row.decisionNeeded = row.duplicationRisk === 'DUPLICATE_IF_ENABLED'
        ? 'gate or retire the other applicator in the same change (as M1B-1 did for damage)'
        : row.duplicationRisk === 'NONE_OBSERVED'
          ? 'printed-rule check: enabling would ADD this bonus where none applies today'
          : 'reconcile values against the printed rule before enabling';
    }
    rows.push(row);
  });
}
const count = (f) => rows.reduce((m, r) => { const k = f(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
const out = {
  schema: 'feat-ecg002-attack-modifier-audit/1', evidenceOnly: true, generatedBy: 'tools/architecture-census/feat-ecg002-attack-modifier-audit.mjs',
  rollPredicates: C.rollPredicates,
  summary: { modifiers: rows.length, byClass: count((r) => r.class), wouldApply: rows.filter((r) => r.class === 'WOULD_APPLY').map((r) => `${r.feat} [${r.pack}] (${r.duplicationRisk})`), byPack: count((r) => r.pack) },
  rows
};
const json = `${JSON.stringify(out, null, 1)}\n`;
const would = rows.filter((r) => r.class === 'WOULD_APPLY');
const md = ['# ECG-002 effect-level audit: unread roll-path attack modifiers (evidence only)', '',
  'Generated by `tools/architecture-census/feat-ecg002-attack-modifier-audit.mjs`. Scope: every shipped item modifier (all packs; the roll path reads every actor item) on `attack`/`attack.bonus` without `attack.weapon-matches-selected-choice` (skipped by `collectModifierRollBonuses` today). Nothing here changes behavior or adjudicates rules.', '',
  '| Class | Modifiers |', '| --- | ---: |', ...Object.entries(out.summary.byClass).map(([k, v]) => `| ${k} | ${v} |`), '',
  '## Modifiers that would start applying under the ECG-002 consumer extension', '',
  '| Item (pack) | Value / type | Predicates | Current attack delta (real resolver) | Duplication risk | Execution modules naming the item | Decision needed |', '| --- | --- | --- | --- | --- | --- | --- |',
  ...would.map((r) => `| ${r.feat} (${r.pack}) | ${r.value} ${r.type} | ${r.predicates.join(', ') || '—'} | ${r.probes.map((p) => `${p.context}: ${p.delta}`).join('; ')} | ${r.duplicationRisk} | ${r.runtimeHandlers.map((h) => `\`${h.replace('scripts/', '')}\``).join(', ') || '—'} | ${r.decisionNeeded} |`), '',
  'All other modifiers in scope stay skipped under the proposed extension (disabled, zero-valued, or carrying a predicate the roll path does not evaluate); they are listed per row in the JSON.', ''].join('\n');
if (process.argv.includes('--write')) { fs.writeFileSync(OUT_JSON, json); fs.writeFileSync(OUT_MD, md); console.log(JSON.stringify(out.summary, null, 1)); }
else if (process.argv.includes('--check')) { const ok = fs.existsSync(OUT_JSON) && fs.readFileSync(OUT_JSON, 'utf8') === json && fs.readFileSync(OUT_MD, 'utf8') === md; console.log(ok ? 'ecg-002 audit current' : 'ecg-002 audit STALE'); process.exit(ok ? 0 : 1); }
else console.log(JSON.stringify(out.summary, null, 1));
