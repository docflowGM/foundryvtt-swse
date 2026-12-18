import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

// Owner-authorised ALPHA release of the five foundation-class Level 1 Mentor Surveys. Text/choice flow plays; mechanics stay uncertified:
// answers are recorded as preview-provenance events on the 'alpha' channel and never feed influence weights.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = 'scripts/mentor/mentor-survey-v2';
const u = (rel) => pathToFileURL(path.join(ROOT, rel)).href;
const C = await import(u(`${dir}/l1-controller.js`));
const F = await import(u(`${dir}/finalization.js`));
const I = await import(u(`${dir}/survey-influence.js`));
const json = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const pack = json('data/mentor-survey/l1.json');
const manifest = json('data/mentor-survey/release-manifest.json');
const archetypes = json('data/archetypes.json').archetypes;
const CLASSES = ['jedi', 'noble', 'scoundrel', 'scout', 'soldier'];
const start = (cls) => new C.L1SurveyController({ pack, manifest, archetypeLookup: (id) => archetypes[id] || null, preview: false }).sync({ classId: cls, speciesKeys: ['species-human'] });

test('the manifest releases exactly the five foundation-class L1 scopes as alpha, with an explicit uncertified-mechanics reason', () => {
  for (const c of CLASSES) {
    assert.equal(manifest.surveys.l1[c].releaseState, 'alpha');
    assert.match(manifest.surveys.l1[c].reason, /ALPHA/); assert.match(manifest.surveys.l1[c].reason, /uncertified/);
  }
});

test('all five surveys load (no "Mentor interview unavailable") and walk Q1..Q5 in order', () => {
  for (const c of CLASSES) {
    const ctl = start(c);
    assert.equal(ctl.availability.available, true, c); assert.equal(ctl.availability.reason, 'alpha_release');
    const seen = [];
    for (let i = 0; i < 5; i++) {
      const v = ctl.view();
      assert.equal(v.phase, 'question', `${c} step ${i}`);
      seen.push(v.view.questionId);
      assert.ok(ctl.choose(v.view.questionId, v.view.options[0].optionId, ctl.seq), `${c} ${v.view.questionId} advances`);
    }
    assert.deepEqual(seen, ['q1', 'q2', 'q3', 'q4', 'q5']);
    assert.ok(ctl.finish(ctl.seq), `${c} completes`);
  }
});

test('alpha answers persist with preview + alpha provenance and are NOT counted as influence', () => {
  for (const c of CLASSES) {
    const ctl = start(c);
    for (let i = 0; i < 5; i++) { const v = ctl.view(); ctl.choose(v.view.questionId, v.view.options[0].optionId, ctl.seq); }
    const rec = ctl.finish(ctl.seq);
    assert.equal(rec.preview, true); assert.equal(rec.releaseChannel, 'alpha');
    const patch = F.buildSurveyLedgerPatch({ actor: { flags: { 'foundryvtt-swse': { mentorSurvey: { events: [] } } } }, selection: ctl.serialize(), transactionId: `t-${c}`, level: 1, completedAt: '2026-12-18T00:00:00Z' });
    const events = patch['flags.foundryvtt-swse.mentorSurvey.events'];
    assert.ok(events.length >= 1);
    for (const e of events) { assert.equal(e.provenance.preview, true); assert.equal(e.provenance.releaseChannel, 'alpha'); }
    assert.deepEqual(I.activeSurveyEvents(events), [], 'alpha/preview events never count toward survey influence');
    assert.deepEqual(I.computeSurveyInfluence(events, 1).suggestionTags, {}, 'no tag weight is fabricated from uncertified alpha answers');
  }
});

test('non-alpha scopes (multiclass / prestige) stay withheld; a withheld L1 scope still fails closed', () => {
  for (const [kind, scopes] of Object.entries(manifest.surveys)) if (kind !== 'l1') for (const c of Object.values(scopes)) assert.equal(c.releaseState, 'withheld');
  const withheld = { surveys: { l1: { jedi: { releaseState: 'withheld', reason: 'x' } } } };
  const ctl = new C.L1SurveyController({ pack, manifest: withheld, archetypeLookup: () => null, preview: false }).sync({ classId: 'jedi', speciesKeys: [] });
  assert.equal(ctl.availability.available, false);
});
