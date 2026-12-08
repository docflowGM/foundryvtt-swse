import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// F-PAT-003: the hotfix layer is composed at the root (index.js), in the same evaluation position it always had (immediately before the talent init modules),
// not as a hidden side-effect import of an unrelated "macro menu" module.
const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const squad = readFileSync(new URL('../scripts/talents/squad-actions-init.js', import.meta.url), 'utf8');
const iHotfix = index.indexOf('import "./scripts/patches/runtime-bugfix-hotfixes-init.js";');
const iSquad = index.indexOf('import "./scripts/talents/squad-actions-init.js";');
assert.ok(iHotfix > 0 && iSquad > iHotfix, 'index.js imports the hotfix layer immediately before squad-actions-init');
assert.equal(index.slice(iHotfix, iSquad).split('\n').filter(l => /^import /.test(l)).length, 1, 'nothing else is imported between them (evaluation order unchanged)');
assert.doesNotMatch(squad, /^import ['"][^'"]*patches\//m, 'squad-actions-init no longer side-effect-imports patches');
console.log('hotfix-layer-composed-in-index OK');
