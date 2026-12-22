// One character sheet: no Play/Edit modes (owner decision 2026-12-22). What is shown follows permission; what is changed is checked where it changes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (p) => fs.readFileSync(ROOT + p, 'utf8');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'scripts', 'templates', 'styles'], { cwd: ROOT }).toString().split('\n').filter((f) => /\.(js|hbs|css)$/.test(f) && fs.existsSync(ROOT + f));
for (const token of ['swse-sheet-mode--', 'swse-sheet-mode-toggle', 'swse-edit-only', 'swse-edit-reveal', 'toggle-sheet-mode', 'SheetInteractionMode', 'sheetInteractionMode', 'StoredSheetMode', 'swse.sheetMode', 'SheetInteractionToggle']) {
  assert.deepEqual(files.filter((f) => read(f).includes(token)), [], `${token} is gone`);
}

// the effective permission: GM, owner or an editable sheet; nothing unknown grants it
const body = read('scripts/sheets/v2/actor-sheet-base.js').match(/export function canUseActorSheetEditControls\(sheet, actor\) \{([\s\S]*?)\n\}/)[1];
const can = new Function('sheet', 'actor', 'game', body);
const nobody = { isOwner: false, testUserPermission: () => false };
assert.equal(can({}, nobody, { user: { isGM: false } }), false, 'an unknown sheet state does not grant editing');
assert.equal(can({ isEditable: false }, nobody, { user: { isGM: false } }), false);
assert.equal(can({ isEditable: false }, { ...nobody, isOwner: true }, { user: { isGM: false } }), true);
assert.equal(can({ isEditable: false }, nobody, { user: { isGM: true } }), true);

// item controls: permission is checked before any case runs; Delete asks first; Sell keeps the one resale entry point
const sheet = read('scripts/sheets/v2/character-like-sheet.js');
const handler = sheet.slice(sheet.indexOf("// Delete/Remove item"), sheet.indexOf('// GEAR TAB HANDLERS'));
assert.ok(handler.indexOf('!canUseActorSheetEditControls(this, this.actor)') > 0 && handler.indexOf('!canUseActorSheetEditControls(this, this.actor)') < handler.indexOf('switch (action)'));
assert.ok(handler.indexOf('SWSEDialogV2.confirm') < handler.indexOf('InventoryEngine.removeItem') && /if \(confirmed === true\) await InventoryEngine\.removeItem/.test(handler));
assert.ok(handler.includes('initiateResale(item, this.actor)'));

// a selected weapon shows its six actions without another tab, each once and through its existing entry point
const ws = read('templates/actors/character/v2-concept/partials/panels/equipment-workspace.hbs');
const quick = ws.slice(ws.indexOf('class="swse-eqw__quick"'), ws.indexOf('class="swse-eqw__itabs"')); const foot = ws.slice(ws.indexOf('class="swse-eqw__detail-foot"'), ws.indexOf('</footer>'));
for (const x of ['data-eqw-draw="{{it.id}}"', 'data-action="toggle-weapon-readiness"', 'data-action="roll-attack"', 'damage-btn']) { assert.ok(quick.includes(x), x); assert.equal(ws.split(x).length, 2, `${x} appears once`); }
for (const x of ['{{#if it.canEdit}}<button type="button" class="swse-eqw__admin" data-action="edit"', '{{#if it.canEdit}}<button type="button" class="swse-eqw__admin" data-action="sell-item"', '{{#if it.canDelete}}<button type="button" class="swse-eqw__admin is-danger" data-action="delete"']) assert.ok(foot.includes(x), x);
const damage = sheet.slice(sheet.indexOf('closest(".damage-btn")'), sheet.indexOf('// Force Card Flip'));
assert.ok(damage.includes('SWSERoll.rollDamage(this.actor, weapon') && !/applyDamage|_applyActionEconomy|ammo/i.test(damage), 'Damage uses the canonical roll and applies, spends and consumes nothing');

// editors on the other tabs are offered to whoever may edit, not to a mode
for (const [f, x] of [['tabs/gear-tab.hbs', 'data-action="add-item"'], ['tabs/gear-tab.hbs', 'name="system.credits"'], ['tabs/skills-tab.hbs', 'data-action="delete-custom-skill"'], ['tabs/skills-tab.hbs', 'swse-concept-custom-skill-row__editor'], ['panels/defenses-panel.hbs', 'data-action="toggle-defenses"'], ['panels/force-powers-known-panel.hbs', 'data-action="add-force-power"']]) {
  const t = read(`templates/actors/character/v2-concept/partials/${f}`); const at = t.indexOf(x); assert.ok(at > 0, x);
  const before = t.slice(0, at); assert.ok(before.lastIndexOf('{{#if @root.editable}}') > before.lastIndexOf('@root.editable}}') - 40 && before.includes('{{#if @root.editable}}'), `${x} is permission-gated`);
}
console.log('PASS unified sheet without modes');
