// Talent detail rail: one mentor dispatch, no unevaluated "0 legal", slot-based access label, scroll reset on a new subject.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { progressionRoot } from '../scripts/apps/progression-framework/shell/shell-root.js';
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const step = read('scripts/apps/progression-framework/steps/talent-step.js');
const tree = read('templates/apps/progression-framework/details-panel/talent-tree-details.hbs');

test('a tree focus dispatches mentor guidance once', () => {
  const body = step.slice(step.indexOf('  _speakTreeMentorCommentary('), step.indexOf('  async _enterTree('));
  assert.equal(body.match(/presentGuidance/g).length, 1);
});

test('unevaluated eligibility is never shown as a number, and hints are not suggestions', () => {
  assert.match(tree, /\{\{#if isEvaluated\}\}[\s\S]*\{\{legalChoiceCount\}\}[\s\S]*\{\{else\}\}<span>Eligibility not yet evaluated/);
  assert.doesNotMatch(tree, />0</);
  assert.match(step, /return Number\.isFinite\(found\?\.legalChoiceCount\) \? found : null;/);
  assert.doesNotMatch(step, /this\._suggestedTrees\.some\(s => s\.id === tree\.id\)/);
});

test('access follows the slot, and the rail keeps one primary action without the duplicate cards', () => {
  assert.doesNotMatch(step, /includes\('class-only'\) \? 'class' : 'heroic'/);
  assert.match(tree, /data-action="enter-tree"/);
  assert.doesNotMatch(tree, /BuildRead|SuggestionEngine|dossier-readouts/);
});

test('the details rail resets only when its subject changes', async () => {
  const start = step.indexOf('  _resetDetailsScrollFor(');
  const source = step.slice(start, step.indexOf('  /** A recommendation counts', start));
  const holder = new Function('progressionRoot', `return ({ ${source.trim()} })`)(progressionRoot);
  const host = { scrollTop: 0, querySelectorAll: () => [] };
  const shell = { element: { querySelector: () => host } };
  holder._resetDetailsScrollFor('tree:a', shell);
  host.scrollTop = 120; holder._resetDetailsScrollFor('tree:a', shell); assert.equal(host.scrollTop, 120);
  holder._resetDetailsScrollFor('tree:b', shell); assert.equal(host.scrollTop, 0);
});
