import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';

registerFoundryPathLoader();
globalThis.window ??= globalThis;
const { ActionFooter } = await import('../scripts/apps/progression-framework/shell/action-footer.js');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = name => readFileSync(path.join(root, name), 'utf8');
const footer = read('templates/apps/progression-framework/action-footer.hbs');
const mentor = read('templates/apps/progression-framework/mentor-rail.hbs');
const mentorCss = read('styles/progression-framework/mentor-rail.css');
const footerCss = read('styles/progression-framework/shell/footer.css');
const shellSource = read('scripts/apps/progression-framework/shell/progression-shell.js');

const shell = {
  currentStepIndex: 1,
  steps: [{stepId:'intro'}, {stepId:'skills'}, {stepId:'summary'}],
  isProcessing: false,
  mode: 'chargen'
};
const plugin = {
  getRemainingPicks: () => [],
  getBlockingIssues: () => [],
  getWarnings: () => []
};
function build(stepId, p=plugin) {
  return ActionFooter.build({
    shell, currentPlugin:p, currentDescriptor:{stepId,label:stepId},
    mode:'chargen',isLastStep:stepId==='summary'
  });
}

for (const stepId of ['species','attribute','class','l1-survey','skills','general-feat','class-talent','summary']) {
  const f=build(stepId);
  assert.equal(f.askMentorVisible,true,stepId+' Ask Mentor hidden');
  assert.equal(f.askMentorEnabled,true,stepId+' Ask Mentor wrongly disabled');
}
assert.equal(build('intro').askMentorVisible,false,'intro has no Ask Mentor action');
assert.equal(build('skills',null).askMentorVisible,false,'no active plugin cannot launch mentor');
shell.isProcessing=true;
assert.equal(build('skills').askMentorVisible,true);
assert.equal(build('skills').askMentorEnabled,false,'processing should disable Ask Mentor');
shell.isProcessing=false;

assert.doesNotMatch(mentor,/data-action="ask-mentor"/, 'header must be dialogue-only');
assert.match(mentor,/data-mentor-dialogue/, 'mentor dialogue still renders');
assert.match(footer,/footer\.askMentorVisible/, 'ordinary steps must have Ask Mentor in footer');
assert.match(footer,/data-action="ask-mentor"/, 'footer must use existing action name');
assert.equal((footer.match(/data-action="ask-mentor"/g) || []).length,2,
  'one Ask Mentor template path for Attribute, one for other steps');
assert.match(footer,/prog-footer-standard-state/, 'generic footer counter must remain visible');
assert.match(footer,/prog-footer-explain-popover/, 'footer explanation must survive');
assert.match(footer,/footer\.attributeControls\.remaining/, 'attribute budget must survive');
assert.match(shellSource, /'ask-mentor'\(e, t\)\s+\{ return this\._onAskMentor/,
  'footer action must use existing shell mentor handler');
assert.doesNotMatch(mentorCss,/grid-template-columns:\s*86px\s+minmax\(0, 1fr\)\s+auto/,
  'obsolete third header button column returned');
assert.match(mentorCss,/grid-template-columns:\s*86px\s+minmax\(0, 1fr\)/,
  'mentor dialogue must fill available header width');
assert.match(footerCss,/\.swse-footer--mentor \.prog-footer-standard-row/,
  'regular footer cannot lay out status and Ask Mentor side-by-side');

console.log('PASS: Ask Mentor appears in action footer on every non-intro step, header dialogue expanded');
