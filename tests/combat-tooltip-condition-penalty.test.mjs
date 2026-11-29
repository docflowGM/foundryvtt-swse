import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conditionTrackPenaltyForStep } from '../scripts/utils/condition-track-penalty.js';
// F-CMB-006 (partial): the combat stats tooltip no longer carries its own condition-track table. The shared function must give exactly the
// values the tooltip's old local map {1:-1, 2:-2, 3:-5, 4:-10} gave (steps above 4, including Helpless, gave 0 there).
const oldTooltip = (step) => ({ 1: -1, 2: -2, 3: -5, 4: -10 }[step] || 0);
for (let step = 1; step <= 8; step += 1) assert.equal(conditionTrackPenaltyForStep(step), oldTooltip(step), `step ${step}`);
const src = readFileSync('scripts/ui/combat-stats-tooltip.js', 'utf8');
assert.match(src, /conditionTrackPenaltyForStep\(conditionStep\)/); assert.doesNotMatch(src, /\{ 1: -1, 2: -2, 3: -5, 4: -10 \}/, 'no local table remains');
console.log('combat tooltip condition penalty: ok');
