import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildFeatNormalizationDiff, renderFeatDiffMarkdown } from './helpers/feat-normalization-diff.mjs';
import { AUTHORIZED_TOTAL, checkPopulation } from './helpers/feat-normalization-population.mjs';
// PKG-E2 / F-FEA-003: the hard-coded-vs-pack feat rule diff REPORT. It pins the measured counts so the divergence cannot grow silently and so the committed report
// stays current (`--write` regenerates docs/audits/feat-normalization-vs-pack-diff-report.md). Differences are rules questions; nothing here chooses a side.
// Ceiling = historical baseline 93 + owner-authorized expansions (tests/helpers/feat-normalization-population.mjs); never raised otherwise.
const CONFLICT_CEILING = AUTHORIZED_TOTAL;
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const rep = await buildFeatNormalizationDiff(root);
const md = renderFeatDiffMarkdown(rep);
const docPath = new URL('../docs/audits/feat-normalization-vs-pack-diff-report.md', import.meta.url);
if (process.argv.includes('--write')) { fs.writeFileSync(docPath, md); console.log('wrote report'); }
assert.equal(rep.failed.length, 0, `hook modules failed to load: ${rep.failed.join('; ')}`);
assert.ok(rep.modules >= 40, `only ${rep.modules} hook modules loaded`);
assert.equal(fs.readFileSync(docPath, 'utf8'), md, 'docs/audits/feat-normalization-vs-pack-diff-report.md is stale: run node tests/feat-normalization-diff-report.test.mjs --write');
// Ceilings measured on the committed tree; they may only go down as feats are reconciled (by owner ruling).
const conflicts = rep.diverge.filter((d) => d.kind === 'conflict').length;
checkPopulation(assert, rep.diverge.map((d) => d.name), 'diff report');
assert.ok(conflicts <= CONFLICT_CEILING, `conflicting feats ${conflicts} exceed ceiling ${CONFLICT_CEILING}`);
console.log(`feat-normalization-diff-report: ${conflicts} conflicting of ${rep.diverge.length} differ, ${rep.identical.length} identical, ${rep.hookOnly.length} hook-only OK`);
