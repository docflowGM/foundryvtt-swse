import assert from 'node:assert/strict';
import fs from 'node:fs';
// Owner decision 2026-12-26: the GM Datapad faction chip shows the registry record's baseline score, not a character's standing (jobs change per-character relationship scores only).
const hbs = fs.readFileSync('templates/apps/gm-datapad/surfaces/factions.hbs', 'utf8');
const chip = hbs.split('\n').find((l) => l.includes('gm-faction-score-chip'));
assert.ok(chip, 'chip present');
assert.match(chip, /<span[^>]*>Baseline<\/span>/, 'chip is labelled Baseline');
assert.doesNotMatch(chip, />Standing</, 'chip is not labelled Standing');
assert.ok(chip.includes('{{this.scoreLabel}}'), 'value binding unchanged');
console.log('gm-faction-baseline-label: ok');
