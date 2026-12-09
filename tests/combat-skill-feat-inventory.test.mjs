// Combat + Skills feat inventory (owner scope 2026-12-08). The inventory is generated from the 353-feat mechanical matrix; this test keeps it
// current, partitions the registry exactly, pins the derivation of every classification, and keeps the deferred backlog intact in the registry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildInventory, renderMarkdown, classify, DOMAIN_OVERRIDES, SCOPE_REVIEW, benefitSignals } from '../tools/feat-scope/combat-skill-feat-inventory.mjs';

const root = new URL('../', import.meta.url);
const matrix = JSON.parse(fs.readFileSync(new URL('data/audits/architecture-census/implementation/feat-mechanical-matrix.json', root), 'utf8'));
const inv = buildInventory(matrix);
let checks = 0;
const ok = (name) => { checks++; console.log(`ok - ${name}`); };

// 1. Current
assert.equal(fs.readFileSync(new URL('data/audits/feat-scope/combat-skill-feat-inventory.json', root), 'utf8'), JSON.stringify(inv, null, 2) + '\n',
  'run tools/feat-scope/combat-skill-feat-inventory.mjs --write');
assert.equal(fs.readFileSync(new URL('docs/audits/combat-skill-feat-inventory.md', root), 'utf8'), renderMarkdown(inv));
ok('inventory JSON and markdown are current');

// 2. Exact partition of the canonical registry: every feat once, scoped or deferred; nothing invented, nothing dropped
{
  const ids = [...inv.feats, ...inv.deferredBacklog].map((f) => f.canonicalId);
  assert.equal(ids.length, matrix.rows.length);
  assert.equal(new Set(ids).size, matrix.rows.length);
  assert.deepEqual(new Set(ids), new Set(matrix.rows.map((r) => r.canonicalId)));
  assert.equal(inv.totals.scoped + inv.totals.deferred, 353);
  for (const f of inv.feats) assert.ok(f.domains.length >= 1 && f.domains.every((d) => d === 'combat' || d === 'skill'), f.name);
  for (const f of inv.deferredBacklog) {
    if (f.scope.tier === 'OUTSIDE_DOMAINS') assert.deepEqual(f.domains, [], f.name);
    else assert.ok(['INCIDENTAL', 'OTHER_SYSTEM'].includes(f.scope.tier) && SCOPE_REVIEW[f.name]?.[0] === f.scope.tier, `${f.name}: deferral is a recorded scope decision`);
  }
  for (const f of inv.feats) assert.equal(f.scope.tier, 'DIRECT', f.name);
  for (const name of Object.keys(DOMAIN_OVERRIDES)) assert.ok(matrix.rows.some((r) => r.name === name), `override names a real feat: ${name}`);
  ok(`registry partitioned: ${inv.totals.scoped} in scope (combat ${inv.totals.combat}, skill ${inv.totals.skill}, both ${inv.totals.both}) + ${inv.totals.deferred} deferred`);
}

// 2b. Scope validated against the printed benefit (owner direction 2026-12-09), not tags alone: every feat whose benefit names another
// subsystem, or does not show its tagged domain, carries a recorded scope decision; every recorded decision names a real, domain-tagged feat.
{
  for (const f of [...inv.feats, ...inv.deferredBacklog].filter((x) => x.domains.length)) {
    const sig = benefitSignals(f.publishedBehavior.join(' '));
    assert.deepEqual(f.benefitSignals, sig, f.name);
    const flagged = sig.otherSystem || (!sig.combat && !sig.skill) || (f.domains.includes('combat') && !sig.combat) || (f.domains.includes('skill') && !sig.skill);
    if (flagged) assert.ok(SCOPE_REVIEW[f.name], `${f.name}: flagged by its printed benefit; record a scope decision`);
  }
  for (const [name, [tier, reason]] of Object.entries(SCOPE_REVIEW)) {
    const f = [...inv.feats, ...inv.deferredBacklog].find((x) => x.name === name);
    assert.ok(f && f.domains.length, `scope review names a domain-tagged feat: ${name}`);
    assert.ok(['DIRECT', 'INCIDENTAL', 'OTHER_SYSTEM'].includes(tier) && reason.length > 10, name);
    assert.equal(f.scope.tier, tier, name);
  }
  ok(`scope validated: ${inv.totals.scoped} mandatory; deferred ${JSON.stringify(inv.totals.deferredByTier)}`);
}

// 3. Traceability: identity, published behavior and classification on every scoped feat
for (const f of inv.feats) {
  assert.ok(f.canonicalId && f.name, 'identity');
  assert.ok(Array.isArray(f.publishedBehavior) && f.publishedBehavior.length, `${f.name}: published behavior`);
  assert.ok(f.domainBasis.length, `${f.name}: domain basis`);
  assert.ok(['VERIFIED', 'ADVISORY', 'PARTIAL', 'NEEDS_CORRECTION', 'MISSING', 'BLOCKED', 'PENDING_REVIEW'].includes(f.classification), f.name);
}
ok('every scoped feat carries identity, published behavior, domain basis and a classification');

// 4. Classification is derived, never hand-assigned, and never overstates completion
{
  for (const row of matrix.rows) {
    const f = [...inv.feats, ...inv.deferredBacklog].find((x) => x.canonicalId === row.canonicalId);
    assert.equal(f.classification, classify(row).classification, row.name);
    if (f.classification === 'VERIFIED') assert.ok(['COMPLETE_AUTO', 'COMPLETE_HYBRID'].includes(row.convergence.rulesCoverage), `${row.name}: VERIFIED needs complete coverage`);
    if (f.classification === 'ADVISORY') assert.equal(row.convergence.rulesCoverage, 'COMPLETE_MANUAL', row.name);
    if (!row.convergence.reviewed) assert.equal(f.classification, 'PENDING_REVIEW', `${row.name}: unreviewed feats are never classified as done`);
  }
  assert.equal(inv.totals.complete, (inv.totals.byClassification.VERIFIED ?? 0) + (inv.totals.byClassification.ADVISORY ?? 0));
  assert.equal(inv.totals.liveFoundryValidated, 0, 'no live Foundry validation is claimed');
  ok(`classification derived from the matrix; complete ${inv.totals.complete}/${inv.totals.scoped}; pending review ${inv.totals.byClassification.PENDING_REVIEW ?? 0}`);
}

// 5. Deferred backlog stays in the registry and in the shipped pack (nothing deleted or invalidated)
{
  const pack = fs.readFileSync(new URL('packs/feats.db', root), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const names = new Set(pack.map((d) => d.name));
  for (const f of inv.deferredBacklog) assert.ok(names.has(f.name), `${f.name} still ships in packs/feats.db`);
  ok(`deferred backlog: ${inv.deferredBacklog.length} feats retained in packs/feats.db`);
}

console.log(`combat + skills feat inventory: ${checks} checks passed`);
