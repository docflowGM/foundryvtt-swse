import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// WP-11 / FC-107, 035, 103, 112, 128: templates read plain values the sheet actually passes.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const cls = read('scripts/sheets/v2/character-like-sheet.js');
assert.match(cls, /flags: \{ 'foundryvtt-swse'/);
assert.match(cls, /actorName: actor\?\.name/); assert.match(cls, /actorType: actor\?\.type/);
assert.match(read('scripts/sheets/v2/character-sheet/concept-context.js'), /hasRegimenDiscard: regimenDiscard\.length > 0/);
assert.doesNotMatch(read('templates/actors/npc/v2/partials/npc-header-dossier.hbs'), /\{\{actor\./);
assert.doesNotMatch(read('templates/actors/shared/v2-concept/partials/panels/abilities-panel.hbs'), /eq actor\.type/);
assert.match(read('templates/actors/character/v2-concept/partials/frame/header-block.hbs'), /\{\{actorName\}\}/);
console.log('shell-wp11-template-variables OK');
