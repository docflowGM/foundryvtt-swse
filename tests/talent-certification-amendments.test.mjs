// Talent Certification Amendment 01 (owner decision 2026-12-08, Option A: forward recertification of packs/talents.db).
// 1. The live production pack equals the archived Phase 12 certified pack plus exactly the declared amendments.
// 2. An undeclared change, or a declared change that is missing, fails the verifier.
// 3. Historical verifiers (the certified view) read the archived evidence, never the live production file; scratch fixtures are not bound.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { verifyTalentCertificationAmendments } from '../tools/verify-talent-certification-amendments.mjs';
import { readCertifiedTalentSnapshot, LIVE_TALENTS_PATH, ROOT } from '../tools/lib/talent-certification-evidence.mjs';

let n = 0;
const ok = (name) => { n++; console.log(`ok - ${name}`); };
const chain = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/audits/talent-certification/amendments.json'), 'utf8'));

// 1
{
  const r = verifyTalentCertificationAmendments();
  assert.equal(r.amendedRecords, 7, 'four TCA-01 records plus the TCA-02 Resilience note, the TCA-03 Tested in Battle declaration and the TCA-04 Make a Break for It action type');
  assert.deepEqual(chain.amendments[2].records.map((x) => x.name), ['Tested in Battle'], 'TCA-03 amends only Tested in Battle');
  assert.deepEqual(chain.amendments[1].records.map((x) => x.name), ['Resilience'], 'TCA-02 amends only Resilience');
  assert.deepEqual(Object.keys(chain.amendments[1].records[0].current), ['notes'], 'TCA-02 changes the note text only');
  const names = chain.amendments[0].records.map((x) => x.name).sort();
  assert.deepEqual(names, ['Acute Senses', 'Expert Rider', 'Hyperspace Savant', 'Jury-Rigger']);
  for (const record of chain.amendments[0].records) {
    assert.deepEqual(Object.keys(record.previous), ['skillRules'], `${record.name}: the dormant skillRules declaration is what changed`);
    assert.ok(record.source.text && record.source.evidence, `${record.name}: source text and evidence recorded`);
  }
  ok('live talent pack = certified Phase 12 pack + TCA-01 (four source-cited records)');
}

// 2
{
  const dropped = structuredClone(chain); dropped.amendments[0].records.pop();
  assert.throws(() => verifyTalentCertificationAmendments({ amendments: dropped }), /undeclared production changes|live pack sha256/);
  const wrongPrevious = structuredClone(chain); wrongPrevious.amendments[0].records[0].previous.skillRules = [];
  assert.throws(() => verifyTalentCertificationAmendments({ amendments: wrongPrevious }), /previous skillRules matches the certified state/);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-tca-'));
  try {
    const live = fs.readFileSync(LIVE_TALENTS_PATH, 'utf8').split('\n');
    live[10] = live[10].replace('"name":"', '"name":"X');
    fs.writeFileSync(path.join(tmp, 'talents.db'), live.join('\n'));
    assert.throws(() => verifyTalentCertificationAmendments({ livePath: path.join(tmp, 'talents.db') }), /undeclared production changes to packs\/talents.db at lines: 11/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  ok('undeclared or missing production changes fail certification');
}

// 3
{
  const probe = `
    import '${new URL('../tools/lib/certified-talent-pack-view.mjs', import.meta.url).href}';
    import fs from 'node:fs';
    const bound = fs.readFileSync(${JSON.stringify(LIVE_TALENTS_PATH)}, 'utf8');
    const live = fs.__swseOriginalReadFileSync(${JSON.stringify(LIVE_TALENTS_PATH)}, 'utf8');
    process.stdout.write(JSON.stringify({ boundHasFlagsSwse: bound.includes('"flags":{"swse"'), boundHasSkillRerolls: bound.includes('"skillRerolls":[{"id":"expert-rider"'), liveHasSkillRerolls: live.includes('"skillRerolls":[{"id":"expert-rider"') }));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { encoding: 'utf8', cwd: ROOT });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.boundHasSkillRerolls, false, 'historical verifiers see the certified (pre-amendment) record');
  assert.equal(out.liveHasSkillRerolls, true, 'live-file checks see the production pack');
  assert.ok(readCertifiedTalentSnapshot().toString('utf8').includes('"skillRules":[{"type":"SKILL_REROLL","id":"expert-rider"'));
  // a scratch copy of the pack (test fixture) is read as written, never replaced by the archive
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'swse-tca-'));
  try {
    fs.mkdirSync(path.join(tmp, 'packs'));
    fs.writeFileSync(path.join(tmp, 'packs/talents.db'), 'fixture\n');
    const s = spawnSync(process.execPath, ['--import', new URL('../tools/lib/certified-talent-pack-view.mjs', import.meta.url).href, '--input-type=module', '-e',
      `import fs from 'node:fs'; process.stdout.write(fs.readFileSync('packs/talents.db', 'utf8'));`], { encoding: 'utf8', cwd: tmp });
    assert.equal(s.stdout, 'fixture\n');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  ok('historical verifiers read the archived certified evidence; live checks and scratch fixtures read real files');
}

console.log(`talent certification amendments: ${n} checks passed`);
