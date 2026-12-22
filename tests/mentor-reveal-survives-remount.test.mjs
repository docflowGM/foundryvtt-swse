// A structural render replaces the mentor rail node. The line on screen must come back through the Aurebesh reveal, never as bare text:
// a line still being decoded starts again, and a line already read returns finished, without typing itself out a second time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

class El {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.style = {}; this.className = ''; this.own = ''; this.attrs = {}; const names = new Set(); this.classList = { add: (...n) => n.forEach((x) => names.add(x)), remove: (...n) => n.forEach((x) => names.delete(x)), contains: (n) => names.has(n) }; }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.children = nodes; this.own = ''; }
  remove() {} addEventListener() {} removeEventListener() {} removeAttribute(k) { delete this.attrs[k]; }
  setAttribute(k, v) { this.attrs[k] = v; }
  set textContent(v) { this.children = []; this.own = String(v); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(''); }
  querySelector(sel) { return this.find?.[sel] ?? null; }
}
globalThis.HTMLElement = El; globalThis.HTMLImageElement ??= class {};
globalThis.document = { createElement: (t) => new El(t.toUpperCase()), createTextNode: (text) => ({ textContent: text }), getElementById: () => ({}), querySelector: () => null, addEventListener() {}, body: new El('BODY'), head: new El('HEAD') };
let frames = [];
globalThis.requestAnimationFrame = (fn) => frames.push(fn); globalThis.cancelAnimationFrame = () => {};
globalThis.window = globalThis.window || {}; window.addEventListener ??= () => {};
registerFoundryPathLoader(); installFoundryShimGlobals();
foundry.applications ??= { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {}, DocumentSheetV2: class {}, DialogV2: class {} } };
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() {} }; globalThis.ui ??= { notifications: { warn() {}, info() {}, error() {} } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const P = '/systems/foundryvtt-swse/scripts/';
const { MentorRail } = await import(`${P}apps/progression-framework/shell/mentor-rail.js`);
const { MentorRecommendationController, PRESENTATION } = await import(`${P}apps/progression-framework/shell/mentor-recommendation-controller.js`);

const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const runFrames = async () => { for (let i = 0; i < 5 && frames.length; i++) { const now = frames; frames = []; now.forEach((fn) => fn(performance.now() + 1e6)); await settle(); } };

function makeShell() {
  const shell = { mentor: { name: 'Miraj', mentorId: 'Jedi' }, steps: [{ stepId: 'class-talent' }], currentStepIndex: 0, element: null, actor: null };
  shell.getRootElement = () => shell.root;
  shell.mount = () => {
    // What the template renders: the current line as plain text.
    const text = new El('P'); text.textContent = shell.mentor.currentDialogue ?? '';
    const dialogue = new El('DIV'); dialogue.find = { '[data-mentor-text]': text };
    const region = new El('DIV'); region.find = { '[data-mentor-text]': text };
    shell.root = new El('DIV'); shell.root.find = { '[data-mentor-dialogue]': dialogue, '[data-region="mentor-rail"]': region };
    return { text, region };
  };
  shell.mentorRail = new MentorRail(shell);
  shell.mentorRail._syncIdentityFromSessionContext = () => null;
  shell.controller = shell.mentorRecommendations = new MentorRecommendationController(shell);
  return shell;
}
const wrapper = (text) => text.children[0];
const LINE = 'Choose what you would defend.';

async function remount(shell) {
  const next = shell.mount();
  shell.mentorRail.afterRender(next.region);
  const outcome = shell.controller.reconnect();
  await settle();
  return { ...next, outcome };
}

test('a remount while decoding starts the reveal again on the new node, even after background work advanced the revision', async () => {
  frames = [];
  const shell = makeShell(); const first = shell.mount();
  shell.controller.present({ source: 'stepGuidance', text: LINE, stepId: 'class-talent' });
  await settle();
  assert.equal(wrapper(first.text).dataset.revealState, 'decoding');
  shell.controller.currentRevision += 1; // a background suggestion evaluation
  const next = await remount(shell);
  assert.equal(next.outcome, PRESENTATION.DISPLAYED);
  assert.equal(wrapper(next.text)?.dataset.revealState, 'decoding', 'bare template text must not be left in place');
  await runFrames();
  assert.equal(wrapper(next.text).dataset.revealState, 'complete');
});

test('a line already read returns finished: same translated markup, no second typing', async () => {
  frames = [];
  const shell = makeShell(); shell.mount();
  shell.controller.present({ source: 'stepGuidance', text: LINE, stepId: 'class-talent' });
  await settle(); await runFrames();
  assert.equal(shell.mentor.animationState, 'complete');
  frames = [];
  const next = await remount(shell);
  assert.equal(wrapper(next.text)?.dataset.revealState, 'complete');
  assert.equal(frames.length, 0, 'no animation frame is requested');
  shell.mentorRail.afterRender(next.region);
  assert.ok(wrapper(next.text), 'afterRender never strips the translated markup');
});

test('a line that belongs to a step the player left is not restored', async () => {
  frames = [];
  const shell = makeShell(); shell.mount();
  shell.controller.present({ source: 'stepGuidance', text: LINE, stepId: 'class-talent' });
  await settle();
  shell.steps[0] = { stepId: 'languages' };
  assert.equal((await remount(shell)).outcome, PRESENTATION.REJECTED_STALE);
});

test('translation turned off still shows the plain line', async () => {
  const shell = makeShell(); const { text } = shell.mount();
  game.system ??= { id: 'foundryvtt-swse' };
  const user = game.user; game.user = { getFlag: (_s, k) => (k === 'mentorTranslationEnabled' ? false : undefined) };
  try { shell.controller.present({ source: 'stepGuidance', text: LINE, stepId: 'class-talent' }); await settle(); } finally { game.user = user; }
  assert.equal(text.textContent, LINE); assert.equal(text.children.length, 0);
});
