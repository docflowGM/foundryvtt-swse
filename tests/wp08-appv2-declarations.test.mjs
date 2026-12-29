import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// WP-08 (FC-036, FC-057, FC-061): AppV2 declaration sweep. The static check inspects every class that
// extends an AppV2 base: PARTS declared, template exists under systems/, one root element,
// DialogV2 has buttons, no this.state, size under position.
const run = spawnSync(process.execPath, ['tools/check-appv2-declarations.mjs'], { encoding: 'utf8' });
assert.equal(run.status, 0, run.stdout + run.stderr);

console.log('wp08-appv2-declarations: ok');
