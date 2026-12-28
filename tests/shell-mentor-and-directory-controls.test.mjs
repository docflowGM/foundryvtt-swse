// WP-29 (FC-006, FC-050): Mentor screen controls and the Actor Directory creation buttons are wired.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const { mentorSurfaceRoutePatch: patch } = await import(pathToFileURL(path.join(ROOT, 'scripts/ui/shell/surface-route-patches.js')).href);
const src = read('scripts/ui/shell/MentorSurfaceService.js');

test('FC-006: every Mentor control in the template has a wired action', () => {
  const hbs = read('templates/shell/partials/surface-mentor.hbs');
  const actions = new Set([...hbs.matchAll(/data-mentor-ui-action="([^"]+)"/g)].map(m => m[1]));
  for (const a of actions) assert.ok(patch(a, {}, {}), `ui action ${a} has a patch`);
  assert.deepEqual([...actions].sort(), ['close-topics', 'open-topics', 'roster']);
  const sheet = read('scripts/sheets/v2/actor-sheet-base.js');
  for (const sel of ['[data-mentor-key]', '[data-mentor-topic]', '[data-mentor-ui-action]', '[data-mentor-survey-retake]', '[data-mentor-survey-answer]']) {
    assert.ok(sheet.includes(`bindMentor('${sel}'`), `${sel} is bound`);
  }
});

test('FC-006: roster, mentor selection and topics drive the view-model options', () => {
  assert.equal(patch('roster').showRoster, true);
  assert.equal(patch('roster').selectedMentorKey, null);
  assert.equal(patch('select-mentor', {}, { mentorKey: 'miraj' }).showRoster, false, 'choosing a mentor leaves the roster');
  assert.equal(patch('select-mentor', {}, {}), null);
  assert.equal(patch('topic', {}, { topicKey: 'doing_well' }).topicKey, 'doing_well');
  assert.equal(patch('open-topics').topicsOpen, true);
  assert.equal(patch('close-topics').topicsOpen, false);
});

test('FC-006: survey answers advance one question at a time, ignore repeats and retake resets', () => {
  let opts = {};
  const first = patch('survey-answer', opts, { questionIndex: 0, choiceIndex: 1 });
  assert.equal(first.surveyAnswers.length, 1);
  assert.deepEqual(first.surveyAnswers[0], { questionIndex: 0, choiceIndex: 1 }, 'the click carries no scores');
  opts = { ...opts, ...first };
  assert.equal(patch('survey-answer', opts, { questionIndex: 0, choiceIndex: 1 }), null, 'double click is ignored');
  assert.equal(patch('survey-answer', opts, { questionIndex: 3, choiceIndex: 0 }), null, 'out of order is ignored');
  assert.equal(patch('survey-answer', opts, { questionIndex: 1, choiceIndex: 'x' }), null);
  const second = patch('survey-answer', opts, { questionIndex: 1, choiceIndex: 0 });
  assert.equal(second.surveyAnswers.length, 2);
  assert.equal(second.surveyIndex, 2);
  const retake = patch('survey-retake', { ...opts, ...second });
  assert.deepEqual(retake.surveyAnswers, []);
  assert.equal(retake.resetSurvey, true);
  const afterRetake = patch('survey-answer', { ...opts, ...retake }, { questionIndex: 0, choiceIndex: 0 });
  assert.equal(afterRetake.surveyAnswers.length, 1);
  assert.equal(afterRetake.resetSurvey, null);
});

test('FC-006: no actor write and no false persistence claim in the Mentor screen controls', () => {
  assert.doesNotMatch(read('scripts/ui/shell/surface-route-patches.js'), /ActorEngine|actor\.update|setFlag/);
  assert.match(src, /SURVEY_QUESTIONS\[Number\(answer\.questionIndex\)\]/, 'scores are looked up from the canonical question table');
  assert.doesNotMatch(read('templates/shell/partials/surface-mentor.hbs'), /Suggestion bias saved to this character/);
});

test('FC-050: directory creation buttons are registered once through the UI hook owner', () => {
  const ui = read('scripts/infrastructure/hooks/ui-hooks.js');
  assert.match(ui, /import \{ registerDirectoryHooks \}/);
  assert.equal((ui.match(/registerDirectoryHooks\(\)/g) || []).length, 1);
  const dir = read('scripts/infrastructure/hooks/directory-hooks.js');
  assert.match(dir, /HooksRegistry\.register\('renderActorDirectory'/);
  assert.doesNotMatch(dir, /Hooks\.on\(/);
  assert.match(dir, /id: 'swse-actor-directory-creation-buttons'/);
  assert.doesNotMatch(dir, /actorType: 'character'/, 'Chargen and Galactic Profile launchers stay with actor-sidebar-controls (no second button)');
  assert.match(dir, /actorType: 'npc', subtype: track/);
  assert.ok(JSON.parse(read('system.json')).styles.includes('styles/ui/directory-buttons.css'), 'button styles are loaded');
});

test('FC-007: the droid Systems tab draws the card that holds the stock-statblock conversion controls', () => {
  const panel = read('templates/actors/droid/v2/partials/droid-systems-panel.hbs');
  assert.match(panel, /partials\/droid-build-status-card\.hbs/);
  const card = read('templates/actors/droid/v2/partials/droid-build-status-card.hbs');
  for (const a of ['inspect-droid-conversion', 'convert-droid-to-playable', 'view-original-droid-statblock', 'rollback-droid-conversion']) {
    assert.ok(card.includes(`data-action="${a}"`), a);
    assert.ok(read('scripts/sheets/v2/character-like-sheet.js').includes(`'${a}'`) || read('scripts/sheets/v2/character-like-sheet.js').includes(`"${a}"`), `${a} has a handler`);
  }
});

test('FC-016 (languages): the current Known Languages panel offers add and remove through the existing handlers', () => {
  const panel = read('templates/actors/character/v2-concept/partials/panels/languages-panel.hbs');
  assert.match(panel, /data-action="add-language"/);
  assert.match(panel, /data-action="remove-language"[^>]*data-language="\{\{language\}\}"/);
  const sheet = read('scripts/sheets/v2/character-like-sheet.js');
  assert.match(sheet, /\[data-action="add-language"\]/);
  assert.match(sheet, /\[data-action="remove-language"\]/);
});
