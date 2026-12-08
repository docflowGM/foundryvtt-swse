// The gear-tab "Upgrade Workshop" button (data-action="open-upgrade-workshop") must be bound by the live unified
// sheet. Before this fix only the unreachable modular character-sheet/inventory-ui.js bound it, so the button did nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const tpl = fs.readFileSync('templates/actors/character/v2/partials/inventory-panel.hbs', 'utf8');
assert.match(tpl, /data-action="open-upgrade-workshop"/, 'template still offers the launcher');

const sheet = fs.readFileSync('scripts/sheets/v2/character-like-sheet.js', 'utf8');
const m = sheet.match(/\[data-action="open-upgrade-workshop"\][\s\S]{0,400}?openItemCustomization\(this\.actor, null, \{([^}]*)\}\)/);
assert.ok(m, 'live sheet binds open-upgrade-workshop to the item customization router');
assert.match(m[1], /initialCategory: 'weapons'/);
assert.match(m[1], /mode: 'owned'/);
assert.equal((sheet.match(/\[data-action="open-upgrade-workshop"\]/g) || []).length, 1, 'bound exactly once (no double launch)');

// Launches through the current authority, not the legacy actor-wide upgrade app.
assert.doesNotMatch(sheet.slice(sheet.indexOf('open-upgrade-workshop') - 200, sheet.indexOf('open-upgrade-workshop') + 600), /UpgradeApp|upgrade-app/);
console.log('inventory-upgrade-workshop-launcher-bound: ok');
