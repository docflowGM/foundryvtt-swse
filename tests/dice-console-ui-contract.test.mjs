import assert from 'node:assert/strict';
import fs from 'node:fs';
// Static contract for the Dice Console UI: Dice Challenge checkbox (default off), guided dice, locked visibility, D20 launcher, and no second roller.
const hbs = fs.readFileSync('templates/apps/custom-roll/custom-roll-dialog.hbs', 'utf8');
const js = fs.readFileSync('scripts/apps/custom-roll/custom-roll-dialog.js', 'utf8');
const css = fs.readFileSync('styles/apps/custom-roll-dialog.css', 'utf8');
const launcher = fs.readFileSync('scripts/infrastructure/hooks/custom-roll-sidebar-control.js', 'utf8');
const lang = JSON.parse(fs.readFileSync('lang/en.json', 'utf8')).SWSE.PlayerUI.CustomRoll;
// Dice Challenge checkbox: present, labelled, defaults unchecked
const box = hbs.match(/<input type="checkbox" name="diceChallenge"([^>]*)>/);
assert.ok(box, 'a Dice Challenge checkbox exists');
assert.ok(!/\bchecked\b(?![^{]*\}\})/.test(box[1].replace(/\{\{#if challenge\.active\}\}.*?\{\{\/if\}\}/, '')), 'the checkbox is unchecked unless a challenge is already active');
assert.equal(lang.DiceChallenge, 'Dice Challenge');
assert.match(hbs, /SWSE\.PlayerUI\.CustomRoll\.DiceChallenge/);
// controls required by the contract
for (const a of ['finish-challenge', 'cancel-pending', 'new-challenge', 'build-guided']) { assert.match(hbs, new RegExp(`data-action="${a}"`), `${a} button`); assert.match(js, new RegExp(`data-action="${a}"`), `${a} wired`); }
assert.match(hbs, /RollAndAdd/); assert.match(hbs, /name="rollMode" \{\{#if challenge\.active\}\}disabled/, 'visibility is locked while a challenge is active');
for (const f of ['guidedQuantity', 'guidedDie', 'guidedKeepDrop', 'guidedKeepDropCount', 'guidedExplode', 'guidedRerollOnce', 'guidedRerollRepeat', 'guidedSuccess']) assert.match(hbs, new RegExp(`name="${f}"`), f);
assert.match(hbs, /data-formula-preview/); assert.match(hbs, /aria-live="polite"/);
// every localize key used under CustomRoll has an English string
for (const [, key] of hbs.matchAll(/SWSE\.PlayerUI\.CustomRoll\.([A-Za-z]+)/g)) assert.ok(lang[key], `lang key ${key}`);
// the dialog collects intent only: no Roll construction, no direct chat or actor writes, double-submit guard, session via the engine
const code = js.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
assert.doesNotMatch(code, /new Roll\(|\.evaluate\(|ChatMessage\.create|actor\.update|\.setFlag\(|system\.credits/, 'the dialog has no roller, chat or actor writes');
assert.match(code, /#busy/); assert.match(code, /CustomRollEngine\.execute\(/); assert.match(code, /CustomRollEngine\.finishChallenge\(/);
assert.match(code, /requestId: foundry\.utils\.randomID\(\)/, 'every confirmed submit carries a fresh request id');
// D20 launcher: accessible, themed icon, asset present and referenced
assert.match(launcher, /icon: 'swse-d20-icon'/); assert.match(launcher, /label: 'Dice Console'/);
assert.ok(fs.existsSync('assets/icons/swse-d20.svg')); assert.match(css, /assets\/icons\/swse-d20\.svg/); assert.match(css, /\.swse-d20-icon[\s\S]*?currentColor/);
assert.match(css, /focus-visible/, 'keyboard focus is visible');
assert.doesNotMatch(css.slice(css.indexOf('swse-d20-icon')), /@keyframes|animation:/, 'the launcher adds no motion');
// the documented EXPOSED set equals the launcher code's set
{
  const { MECHANICAL_KINDS } = await import('../scripts/apps/custom-roll/mechanical-launch.js');
  const doc = fs.readFileSync('docs/audits/dice-console-contract.md', 'utf8');
  const exposed = [...doc.matchAll(/^\| (Initiative|Skill|Ability|Attack[^|]*|Force[^|]*|Defense|Vehicle[^|]*) \| (EXPOSED|NOT EXPOSED) \|/gm)].filter((m) => m[2] === 'EXPOSED').map((m) => m[1].toLowerCase());
  assert.deepEqual(exposed.sort(), [...MECHANICAL_KINDS].sort(), 'docs/audits/dice-console-contract.md EXPOSED categories must match MECHANICAL_KINDS');
}
// category launchers: the console only delegates to the canonical runners (no calculation or dice of its own)
{
  const tpl = fs.readFileSync('templates/apps/custom-roll/custom-roll-dialog.hbs', 'utf8');
  for (const kind of ['initiative', 'skill', 'ability']) assert.match(tpl, new RegExp(`data-action="launch-mechanical" data-kind="${kind}"`), `${kind} launcher button`);
  const dlg = fs.readFileSync('scripts/apps/custom-roll/custom-roll-dialog.js', 'utf8');
  assert.match(dlg, /launchMechanicalRoll\(/); assert.match(dlg, /getCommandRollers\(\)/);
  const lang = JSON.parse(fs.readFileSync('lang/en.json', 'utf8')).SWSE.PlayerUI.CustomRoll;
  for (const k of ['MechanicalRolls', 'MechanicalHint', 'Initiative', 'Skill', 'Ability']) assert.ok(lang[k], `CustomRoll.${k} string`);
}
console.log('dice-console-ui-contract OK');
