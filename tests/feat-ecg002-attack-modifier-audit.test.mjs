// ECG-002 effect-level audit pins (evidence only). Owner ruling 2026-12-04: the typed Point-Blank Shot attack contribution should become
// authoritative, but only after every previously unread roll-path attack modifier is classified. A change in these pins means the corpus
// changed and the ECG-002 consumer proposal must be re-evaluated before implementation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

execFileSync('node', ['tools/architecture-census/feat-ecg002-attack-modifier-audit.mjs', '--check'], { stdio: 'pipe' });
const audit = JSON.parse(fs.readFileSync('data/audits/architecture-census/implementation/feat-ecg002-attack-modifier-audit.json', 'utf8'));
assert.equal(audit.summary.modifiers, 131, 'all packs: 102 feat + 29 talent modifiers on attack/attack.bonus without the selected-choice predicate');
assert.deepEqual(audit.summary.byClass, { SKIPPED_DISABLED: 128, WOULD_APPLY: 1, SKIPPED_UNEVALUATED_PREDICATE: 2 });
const would = audit.rows.filter((r) => r.class === 'WOULD_APPLY');
assert.deepEqual(would.map((r) => [r.feat, r.pack, r.duplicationRisk]), [['Point-Blank Shot', 'feats.db', 'DUPLICATE_IF_ENABLED']],
  'only PBS would start applying, and it would double with the name-keyed branch unless that branch is gated in the same change');
assert.ok(would[0].runtimeHandlers.includes('scripts/engine/feat/scoped-combat-feat-resolver.js'));
for (const r of audit.rows.filter((x) => x.class !== 'WOULD_APPLY')) assert.ok(!r.enabled || r.predicates.some((p) => !audit.rollPredicates.includes(p)) || r.value === 0, `${r.feat} stays skipped`);
console.log('ECG-002 audit pins OK');
