import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
// WP-13 / FC-143 (owner D2) containment, extended: enumerate EVERY Reset entry point. The old delete-then-update sheet method and
// the old `reset-character` action stay gone. The only way to reset is CharacterResetService, gated by `characterResetEnabled` (default OFF).
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');
function walk(dir, out = []) {
  for (const f of readdirSync(path.join(ROOT, dir))) {
    const rel = `${dir}/${f}`; const st = statSync(path.join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out); else if (/\.(js|mjs|hbs|html|json)$/.test(f)) out.push(rel);
  }
  return out;
}
const files = [...walk('scripts'), ...walk('templates'), ...walk('macros'.replace('macros', 'helpers')), 'index.js', 'system.json', 'template.json'];
const hits = (re) => files.filter((f) => re.test(read(f)));

// 1. legacy entry points: gone everywhere (sheet button, handler, method, globals, macros, templates)
assert.deepEqual(hits(/_resetCharacterToBlank|data-action="reset-character"|['"]reset-character['"]|resetCharacterToBlank|resetCharacter\b/), []);
assert.doesNotMatch(read('templates/actors/character/v2-concept/partials/frame/header-block.hbs'), /reset-character/);
// 2. the only new action names, and where they may appear
assert.deepEqual(hits(/request-character-reset/).sort(), ['scripts/sheets/v2/actor-sheet-base.js', 'templates/actors/character/v2-concept/partials/frame/header-block.hbs']);
assert.deepEqual(hits(/reconcile-character-reset/).sort(), ['scripts/sheets/v2/actor-sheet-base.js', 'templates/actors/character/v2-concept/partials/frame/header-block.hbs']);
// 3. the service is imported only by the sheet base and the sheet context builder; nothing else (no global, no hook, no macro, no shell/Holopad/chat action)
assert.deepEqual(hits(/character-reset-service/).sort(), ['scripts/sheets/v2/actor-sheet-base.js', 'scripts/sheets/v2/character-like-sheet.js']);
for (const f of ['scripts/ui/shell/ShellRouter.js', 'scripts/infrastructure/hooks/actor-hooks.js']) assert.doesNotMatch(read(f), /CharacterReset|requestReset/);
assert.doesNotMatch(read('index.js'), /CharacterReset|requestReset|characterReset/);
// 4. the setting exists and defaults OFF; the service refuses (no engine access) before reading anything when OFF
const settings = read('scripts/core/settings.js');
assert.match(settings, /'characterResetEnabled'[\s\S]{0,400}default: false/);
const svc = read('scripts/sheets/v2/character-sheet/character-reset-service.js');
assert.match(svc, /if \(!isEnabled\(\)\) return \{ status: RESET_STATUS\.DISABLED \}/);
// 5. progression "Start Over" resets only the in-memory session and deletes no actor document
const shell = read('scripts/apps/progression-framework/shell/progression-shell.js');
const startOver = shell.slice(shell.indexOf('async _onStartOver'), shell.indexOf('async _confirmStartOver'));
assert.doesNotMatch(startOver, /deleteEmbeddedDocuments|updateActor|ActorEngine|\.delete\(/);
// 6. other whole-item removals are different features, pinned so a new one cannot appear unnoticed
const WHOLE_ACTOR_ITEM_WIPES = ['scripts/engine/interactions/adoption-engine.js', 'scripts/holonet/subsystems/holonet-messenger-service.js', 'scripts/governance/snapshot/snapshot-service.js'];
for (const f of WHOLE_ACTOR_ITEM_WIPES) assert.ok(read(f).length > 0);
assert.equal(hits(/deleteEmbeddedDocuments\(\s*(this\.)?actor,\s*'Item',\s*(this\.)?actor\.items\.(map|contents)/).length, 0);
console.log('shell-wp13-reset-containment OK');
