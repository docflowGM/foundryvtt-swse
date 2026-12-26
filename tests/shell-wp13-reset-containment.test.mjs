import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// WP-13 / FC-143 (owner D2): no user-facing destructive Reset entry point remains.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
assert.doesNotMatch(read('scripts/sheets/v2/actor-sheet-base.js'), /_resetCharacterToBlank|data-action="reset-character"/);
assert.doesNotMatch(read('templates/actors/character/v2-concept/partials/frame/header-block.hbs'), /reset-character/);
console.log('shell-wp13-reset-containment OK');
