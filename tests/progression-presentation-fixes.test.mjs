// Resource-editor mounting and the in-datapad confirmation. Node only: a minimal DOM double, no Foundry runtime.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
registerFoundryPathLoader();
installFoundryShimGlobals({ game: { user: { isGM: true }, settings: { get: () => false, settings: new Map() } } });

const { bindCharacterResourceEditor } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/character-sheet/resource-editor.js');
const { ShellModalController, findShellModalHost } = await import('/systems/foundryvtt-swse/scripts/apps/progression-framework/shell/shell-modal-controller.js');

class Node_ {
  constructor(doc, tag) { this.ownerDocument = doc; this.tagName = tag; this.children = []; this.parentNode = null; this.attributes = {}; this.dataset = {}; this.listeners = {}; this.className = ''; this.classList = { add() {}, remove() {} }; }
  append(...nodes) { for (const n of nodes) { n.remove(); n.parentNode = this; this.children.push(n); } }
  appendChild(n) { this.append(n); return n; }
  remove() { const p = this.parentNode; if (p) p.children.splice(p.children.indexOf(this), 1); this.parentNode = null; }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); }
  emit(type, event = {}) { for (const fn of [...(this.listeners[type] ?? [])]) fn({ target: this, stopPropagation() {}, preventDefault() {}, ...event }); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  get isConnected() { return this.ownerDocument.documentElement.contains(this); }
  focus() { this.ownerDocument.activeElement = this; }
  closest() { return null; }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  // Supports the selectors the editor uses: `.class`, `[data-attr]`, and a tag name.
  querySelector(sel) {
    return this.all().find((n) => sel.startsWith('.') ? n.className.split(' ').includes(sel.slice(1))
      : sel.startsWith('[') ? n.getAttribute(sel.slice(1, -1)) !== null : n.tagName === sel) ?? null;
  }
}
function fakeDocument() {
  const doc = { activeElement: null, getElementById: () => null };
  doc.createElement = (tag) => new Node_(doc, tag);
  doc.documentElement = doc.createElement('html'); doc.head = doc.createElement('head'); doc.body = doc.createElement('body');
  doc.documentElement.append(doc.head, doc.body);
  const listeners = new Node_(doc, 'document');
  doc.addEventListener = (...a) => listeners.addEventListener(...a); doc.removeEventListener = (...a) => listeners.removeEventListener(...a);
  doc.defaultView = new Node_(doc, 'window');
  return doc;
}
function sheetRoot({ mount }) {
  const doc = fakeDocument();
  const root = doc.createElement('div'); doc.body.append(root);
  for (const tag of ['header', 'div']) { const n = doc.createElement(tag); n.className = tag === 'div' ? 'sheet-header' : ''; root.append(n); }
  if (mount) { const h = doc.createElement('header'); h.setAttribute('data-character-resource-mount', ''); root.append(h); }
  return root;
}
const sheet = (surface) => ({ actor: { isOwner: true, system: { hp: { value: 5, max: 9 }, forcePoints: { value: 1, max: 5 } } }, isEditable: true, shellSurface: surface });
const controls = (root) => root.querySelector('.swse-v2-quick-resources');

test('the resource editor mounts on the sheet surface only, and only on an owned mount', () => {
  const root = sheetRoot({ mount: true });
  assert.equal(bindCharacterResourceEditor(sheet('sheet'), root), true);
  assert.ok(controls(root).parentNode.getAttribute('data-character-resource-mount') !== null);
  assert.equal(bindCharacterResourceEditor(sheet('sheet'), root), true);
  assert.equal(root.all().filter((n) => n.className === 'swse-v2-quick-resources').length, 1, 'repeated renders keep one editor');
  // surface transition: the stale editor is removed and none is added
  for (const surface of ['chargen', 'progression', 'store']) {
    assert.equal(bindCharacterResourceEditor(sheet(surface), root), false, surface);
    assert.equal(controls(root), null, surface);
    bindCharacterResourceEditor(sheet('sheet'), root);
  }
});

test('no generic header fallback: hosted workspaces (Species ... Level-Up) never receive the editor', () => {
  for (const step of ['species', 'attribute', 'class', 'survey', 'background', 'skills', 'galactic-profile', 'levelup']) {
    for (const surface of ['chargen', 'progression', 'sheet']) {
      const root = sheetRoot({ mount: false });
      assert.equal(bindCharacterResourceEditor(sheet(surface), root), false, `${step}/${surface}`);
      assert.equal(controls(root), null);
    }
  }
  const dir = 'templates/apps/progression-framework';
  for (const file of fs.readdirSync(path.join(ROOT, dir), { recursive: true }).filter((f) => f.endsWith('.hbs'))) {
    assert.doesNotMatch(read(`${dir}/${file}`), /data-character-resource-mount/, file);
  }
});

test('the NPC and vehicle sheet headers own the mount', () => {
  for (const file of [
    'templates/actors/npc/v2/partials/npc-header-dossier.hbs',
    'templates/actors/vehicle/v2/partials/vehicle-sheet-content.hbs',
  ]) assert.match(read(file), /<header [^>]*data-character-resource-mount>/, file);
});

test('dossier gauge inputs: enabled only for editors, committed through ActorEngine, GM FP maximum recorded as an override', async () => {
  const { ActorEngine } = await import('/systems/foundryvtt-swse/scripts/governance/actor-engine/actor-engine.js');
  const writes = []; const real = ActorEngine.updateActor; ActorEngine.updateActor = async (a, patch) => { writes.push(patch); };
  try {
    const gauges = () => {
      const root = sheetRoot({ mount: false });
      const inputs = ['system.hp.value', 'system.forcePoints.value', 'system.forcePoints.max'].map((path) => {
        const input = root.ownerDocument.createElement('input'); input.className = 'swse-gauge__input'; input.dataset.resourcePath = path; input.disabled = true; root.append(input); return input;
      });
      root.querySelectorAll = () => inputs;
      return { root, inputs };
    };
    const locked = gauges();
    bindCharacterResourceEditor({ ...sheet('sheet'), isEditable: false }, locked.root);
    assert.ok(locked.inputs.every((i) => i.disabled));
    const hosted = gauges();
    assert.equal(bindCharacterResourceEditor(sheet('chargen'), hosted.root), false);
    assert.ok(hosted.inputs.every((i) => i.disabled));

    const live = gauges();
    assert.equal(bindCharacterResourceEditor(sheet('sheet'), live.root), true);
    assert.ok(live.inputs.every((i) => !i.disabled));
    live.inputs[0].value = '7'; live.inputs[0].emit('change');
    await new Promise((r) => setImmediate(r));
    live.inputs[2].value = '8'; live.inputs[2].emit('change');
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(writes[0], { 'system.hp.value': 7 });
    assert.equal(writes[1]['system.forcePoints.max'], 8);
    assert.ok(Object.keys(writes[1]).length > 1, 'override provenance travels with the GM maximum edit');
  } finally { ActorEngine.updateActor = real; }
});

function modalFixture() {
  const doc = fakeDocument();
  const next = doc.createElement('button'); const host = doc.createElement('div'); doc.body.append(next, host);
  next.focus();
  const controller = new ShellModalController(() => host);
  const open = () => controller.confirm({ title: 'T', message: 'M', confirmLabel: 'Skip Interview', cancelLabel: 'Stay' });
  const buttons = () => host.all().filter((n) => n.tagName === 'button');
  const key = (k) => doc.defaultView.emit('keydown', { key: k, target: doc.activeElement });
  return { doc, next, host, controller, open, buttons, key };
}

test('confirmation: labelled, cancel focused by default, settles once, restores focus and cleans up', async () => {
  const f = modalFixture();
  let answer = f.open();
  const dialog = f.host.children[0];
  assert.equal(dialog.getAttribute('role'), 'alertdialog');
  assert.equal(dialog.getAttribute('aria-modal'), 'true');
  assert.ok(dialog.getAttribute('aria-labelledby') && dialog.getAttribute('aria-describedby'));
  const [cancel, accept] = f.buttons();
  assert.equal(f.doc.activeElement, cancel, 'defaults to cancellation');
  assert.equal(await f.open(), false, 'a duplicate request is refused');
  assert.equal(f.host.children.length, 1);
  f.key('Tab'); assert.equal(f.doc.activeElement, accept);
  f.key('Tab'); assert.equal(f.doc.activeElement, cancel);
  f.key('Escape');
  accept.emit('click'); // late click after settling changes nothing
  assert.equal(await answer, false);
  assert.equal(f.host.children.length, 0);
  assert.equal(f.doc.activeElement, f.next);
  assert.equal(f.doc.defaultView.listeners.keydown.length, 0);

  answer = f.open(); f.buttons()[1].emit('click'); assert.equal(await answer, true);
  answer = f.open(); f.buttons()[0].emit('click'); assert.equal(await answer, false);
  answer = f.open(); f.controller.dismiss(); assert.equal(await answer, false, 'datapad closed');
  assert.equal(f.controller.isOpen, false);
  assert.equal(await new ShellModalController(() => null).confirm({ message: '' }), false, 'no host: never confirmed');
});

test('the modal host is resolved from the live window or the inline holopad surface', () => {
  const host = {};
  assert.equal(findShellModalHost({ element: { querySelector: () => host } }), host);
  let asked;
  const inline = { _inlineSurfaceAdapter: { mode: 'chargen' }, _inlineShellHost: { shellSurface: 'chargen', element: { querySelector: (s) => { asked = s; return host; } } } };
  assert.equal(findShellModalHost(inline), host);
  assert.match(asked, /surface-chargen/);
  inline._inlineShellHost.shellSurface = 'sheet';
  assert.equal(findShellModalHost(inline), null, 'switched surface: the pending dialog cancels');
});

test('the shell owns the controller and dismisses it on close', () => {
  const shell = read('scripts/apps/progression-framework/shell/progression-shell.js');
  assert.match(shell, /this\.modals = new ShellModalController\(\(\) => findShellModalHost\(this\)\)/);
  assert.match(shell, /async close\(options = \{\}\) \{[\s\S]{0,200}this\.modals\?\.dismiss\(\);/);
});
