/**
 * Direct production-path behavioral tests for the stable Aurebesh reveal.
 * Run from the repository root:
 *   node --test tests/mentor-aurebesh-stable-reveal.test.mjs
 *
 * This imports the actual implementation, replacing only its Foundry absolute
 * preset import with a small deterministic preset fixture. No Foundry app,
 * CSS DOM simulator, network access, or repo mutation is required.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULE = path.join(ROOT, 'scripts/ui/dialogue/aurebesh-translator.js');
const source = fs.readFileSync(MODULE, 'utf8');
const replacement = 'const TRANSLATION_PRESETS = { mentor: { speed: 2, aurebeshClass: "aurebesh-font aurebesh-mentor", revealedClass: "revealed-text revealed-mentor" }, sith: {speed: 5}, droid: {speed: 1} };';
assert.match(source, /^import \{ TRANSLATION_PRESETS \}/m, 'actual renderer import not found');
const executable = source.replace(/^import \{ TRANSLATION_PRESETS \} from [^;]+;/m, replacement);
const { AurebeshTranslator } = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(executable));

class FakeClassList {
  constructor(element) { this.element = element; this.names = new Set(); }
  add(...names) { names.forEach(name => this.names.add(name)); }
  remove(...names) { names.forEach(name => this.names.delete(name)); }
  contains(name) { return this.names.has(name) || this.element.className.split(/\s+/).includes(name); }
}

class FakeText {
  constructor(text) { this.textContent = text; this.parentElement = null; }
  remove() { this.parentElement?.removeChild(this); }
}

class FakeElement {
  constructor(tag = 'DIV') {
    this.tagName = tag;
    this.children = [];
    this.parentElement = null;
    this.className = '';
    this.classList = new FakeClassList(this);
    this.style = {};
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this._text = '';
    this.innerHTMLWrites = 0;
  }
  setAttribute(key, val) { this.attributes.set(key, String(val)); }
  removeAttribute(key) { this.attributes.delete(key); }
  getAttribute(key) { return this.attributes.get(key) || null; }
  appendChild(node) { node.parentElement = this; this.children.push(node); return node; }
  removeChild(node) { this.children = this.children.filter(x => x !== node); node.parentElement = null; }
  remove() { this.parentElement?.removeChild(this); }
  replaceChildren(...children) { for(const child of this.children) child.parentElement = null; this.children = []; this._text = ''; children.forEach(child=>this.appendChild(child)); }
  set textContent(value) { this.replaceChildren(); this._text = String(value); }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set innerHTML(value) { this.innerHTMLWrites++; this.replaceChildren(); this._text = String(value); }
  get innerHTML() { return this._text; }
  addEventListener(type, callback) { if(!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(callback); }
  removeEventListener(type, callback) { this.listeners.get(type)?.delete(callback); }
  dispatch(type, attrs = {}) { for(const fn of [...(this.listeners.get(type) || [])]) fn({type, ...attrs}); }
}

globalThis.document = {
  createElement: tag => new FakeElement(String(tag).toUpperCase()),
  createTextNode: text => new FakeText(text),
};
globalThis.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()), 3);
globalThis.cancelAnimationFrame = id => clearTimeout(id);

let reduce = false;
const observers = new Set();
globalThis.matchMedia = () => ({
  matches: reduce,
  addEventListener: (kind, fn) => { if (kind === 'change') observers.add(fn); },
  removeEventListener: (kind, fn) => { if (kind === 'change') observers.delete(fn); },
});
const setReduced = next => { reduce=next; for(const fn of [...observers]) fn({matches:next}); };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const mount = () => new FakeElement('P');
const wrappers = container => container.children.filter(child => child.className?.includes('aurebesh-dialogue-wrapper'));
const glyphs = wrapper => wrapper.children[0].children.flatMap(word => word.children || []).filter(cell => cell.className?.includes('aurebesh-reveal-cell'));

await test('initial frame is source glyphs; stable DOM never rebuilds innerHTML', async () => {
  const container = mount();
  let called = 0;
  const run = AurebeshTranslator.render({ text:'Trust the Force.', container, onComplete:() => called++ });
  await pause(25);
  const wrapper = wrappers(container)[0];
  assert.ok(wrapper);
  const items = glyphs(wrapper);
  assert.equal(items.length, 'TrusttheForce.'.length);
  assert.ok(items.every(item => !item.classList.contains('is-revealed')));
  assert.equal(wrapper.children[0].getAttribute('aria-hidden'), 'true');
  assert.equal(wrapper.children[1].textContent, '');
  const firstNode = items[0];
  await run;
  assert.equal(called, 1);
  assert.strictEqual(glyphs(wrapper)[0], firstNode, 'glyph DOM nodes were rebuilt');
  assert.ok(items.every(item => item.classList.contains('is-revealed')));
  assert.equal(wrapper.innerHTMLWrites, 0);
  assert.equal(wrapper.children[0].innerHTMLWrites, 0);
  assert.equal(wrapper.children[1].textContent, 'Trust the Force.');
  assert.equal(wrapper.getAttribute('tabindex'), null);
});

await test('click and keyboard skip reveal immediately and complete exactly once', async () => {
  for (const mode of ['click', 'Enter', ' ']) {
    const container = mount();
    let count = 0;
    const run = AurebeshTranslator.render({ text:'A much longer line that must not make players wait.', container, onComplete:()=>count++ });
    await pause(8);
    const wrapper = wrappers(container)[0];
    assert.equal(wrapper.getAttribute('tabindex'), '0');
    let prevented = false;
    if (mode === 'click') wrapper.dispatch('click');
    else wrapper.dispatch('keydown', { key:mode, preventDefault:()=>{ prevented=true; } });
    await run;
    assert.equal(count,1,`completion count for ${mode}`);
    assert.ok(glyphs(wrapper).every(cell=>cell.classList.contains('is-revealed')));
    assert.equal(wrapper.children[1].textContent, 'A much longer line that must not make players wait.');
    if (mode !== 'click') assert.equal(prevented,true);
  }
});

await test('cancelled and superseded lines never complete or announce', async () => {
  const container = mount();
  let oldCompleted=0,newCompleted=0;
  const one=AurebeshTranslator.render({text:'This obsolete dialogue must never finish being spoken.',container,onComplete:()=>oldCompleted++});
  await pause(12);
  const oldWrapper=wrappers(container)[0];
  const two=AurebeshTranslator.render({text:'New line.',container,onComplete:()=>newCompleted++});
  await Promise.all([one,two]);
  assert.equal(oldCompleted,0);
  assert.equal(newCompleted,1);
  assert.equal(oldWrapper.parentElement,null);
  assert.equal(AurebeshTranslator._stats.supersededFramesAfterAbort,0);

  const aborter=new AbortController();
  let abortedCompleted=0;
  const third=AurebeshTranslator.render({text:'An aborted line should not announce.',container,signal:aborter.signal,onComplete:()=>abortedCompleted++});
  await pause(12);
  aborter.abort();
  await third;
  assert.equal(abortedCompleted,0);
});

await test('cancel() clears the container and rejects a late callback', async () => {
  const container = mount();
  let calls=0;
  const pending=AurebeshTranslator.render({text:'The old long message ends here, not on the next screen.',container,onComplete:()=>calls++});
  await pause(12);
  AurebeshTranslator.cancel(container);
  await pending;
  assert.equal(calls,0);
  assert.equal(container.children.length,0);
});

await test('reduced motion before and during reveal returns immediately readable text', async () => {
  setReduced(true);
  const c=mount();
  let count=0;
  await AurebeshTranslator.render({text:'Visible immediately.',container:c,onComplete:()=>count++});
  assert.equal(count,1);
  assert.ok(glyphs(wrappers(c)[0]).every(g=>g.classList.contains('is-revealed')));
  setReduced(false);
  const d=mount();
  const pending=AurebeshTranslator.render({text:'This line changes preference during its animation.',container:d});
  await pause(10);
  setReduced(true);
  await pending;
  assert.equal(wrappers(d)[0].children[1].textContent,'This line changes preference during its animation.');
  setReduced(false);
});

await test('source text is safely represented by text nodes and grapheme clusters', async () => {
  const c=mount();
  const line='Español: ¡sí! 👩‍🚀 & <x>';
  await AurebeshTranslator.render({text:line,container:c,enableSkip:false});
  const wrapper=wrappers(c)[0];
  assert.equal(wrapper.children[1].textContent,line);
  assert.equal(wrapper.getAttribute('tabindex'),null);
  const cells=glyphs(wrapper);
  const emoji=cells.filter(g=>g.children[0].textContent === '👩‍🚀');
  assert.equal(emoji.length,1,'emoji joined sequence should stay one grapheme');
  assert.ok(cells.some(g=>g.children[0].textContent === '<'));
  assert.equal(wrapper.innerHTMLWrites,0,'user text must never be parsed as HTML');
});

await test('abort-aware compatibility delay resolves without waiting the full interval', async () => {
  const c=new AbortController();
  const t=Date.now();
  const pending=AurebeshTranslator._delay(5000,c.signal);
  c.abort();
  await pending;
  assert.ok(Date.now()-t<300);
});

await test('legacy DOM double contract: minimal Foundry fake elements still support cancellation', async () => {
  const modernDocument = globalThis.document;
  class MinimalElement {
    constructor(tag='DIV') {
      this.tagName=tag;
      this.children=[];
      this.parentElement=null;
      this.classList={add() {}}; // deliberately no classList.remove()
      this.dataset={};
      this.style={};
      this._listeners=new Map();
      this._innerHTML='';
      this.writes=0;
    }
    set textContent(value) { this._innerHTML=value; }
    get textContent() { return this._innerHTML; }
    set innerHTML(value) { this._innerHTML=value; this.writes++; }
    get innerHTML() { return this._innerHTML; }
    appendChild(child) { child.parentElement=this; this.children.push(child); return child; }
    remove() { const p=this.parentElement; if(p) p.children=p.children.filter(x=>x!==this); this.parentElement=null; }
    replaceChildren() { this.children=[]; this._innerHTML=''; }
    addEventListener(type, fn) { this._listeners.set(type, fn); }
    removeEventListener(type) { this._listeners.delete(type); }
    // No setAttribute(), removeAttribute(), createTextNode(), or other DOM APIs.
  }
  globalThis.document = {createElement: tag => new MinimalElement(String(tag).toUpperCase())};
  try {
    const c=new MinimalElement('P');
    let completed=false;
    const first=AurebeshTranslator.render({text:'This long sentence is superseded.',container:c,onComplete:()=>{completed=true;}});
    await pause(12);
    const old=c.children[0];
    const second=AurebeshTranslator.render({text:'Second.',container:c});
    await Promise.all([first,second]);
    assert.equal(completed,false);
    assert.equal(old.parentElement,null);
    assert.equal(AurebeshTranslator._stats.supersededFramesAfterAbort,0);
  } finally {
    globalThis.document = modernDocument;
  }
});
