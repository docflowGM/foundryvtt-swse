// The committed 353-feat matrix (data + report) must equal what the generator derives from the repository today; regenerate with
// `node tools/architecture-census/feat-mechanical-matrix.mjs --write` after an intentional feat/hook/consumer change.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildMatrix } from '../tools/architecture-census/feat-mechanical-matrix.mjs';
const m = await buildMatrix();
const committed = JSON.parse(fs.readFileSync('data/audits/architecture-census/implementation/feat-mechanical-matrix.json', 'utf8'));
assert.deepEqual(JSON.parse(JSON.stringify(m)), committed, 'feat-mechanical-matrix.json is out of date; run the generator with --write');
assert.equal(m.rows.length, 353);
assert.equal(new Set(m.rows.map((r) => r.canonicalId)).size, 353);

// Coverage: every canonical identity exactly once, every pack record matched by _id (the Staggering Attack same-name pair must not collapse).
const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
assert.deepEqual(m.rows.map((r) => r.canonicalId).sort(), canon.map((i) => i.canonicalId).sort());
const packs = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
assert.equal(packs.length, 353);
const packRuleFeats = packs.filter((p) => Array.isArray(p.system?.abilityMeta?.rules) && p.system.abilityMeta.rules.length).length;
assert.equal(m.summary.withPackRules, packRuleFeats, 'matrix pack-rule population equals the pack (140)');
assert.equal(packRuleFeats, 140); // 140: Skill Engine cutover stage 5b gave Imperceptible Liar its one read SKILL_FORCE_POINT_DIE_UPGRADE rule (its die size sat in an unread resourceRules shape). 127 until Phase 5C batch 2a removed Advantageous Attack's only (invented) rule (ECG-007) -> 126; +13 Team Feats TEAM_FEAT_SKILL_BONUS (AUD-RQ-FEA-003/EXP-1) -> 139
assert.ok(m.rows.every((r) => r.dispositionStatus === 'PROPOSED'), 'every disposition is PROPOSED until execution is verified');
// Not an operational authority: no runtime/generator file may reference the matrix or its tool.
const offenders = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (/\.(js|mjs|hbs)$/.test(e.name) && /feat-mechanical-matrix/.test(fs.readFileSync(p, 'utf8'))) offenders.push(p); } })('scripts');
for (const f of ['tools/build-feat-production.mjs', 'tools/build-canonical-feats.mjs', 'index.js']) if (fs.readFileSync(f, 'utf8').includes('feat-mechanical-matrix')) offenders.push(f);
assert.deepEqual(offenders, []);
console.log('feat mechanical matrix current');
