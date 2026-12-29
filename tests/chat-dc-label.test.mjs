import assert from 'node:assert/strict';
import { classifyDc, describeDc, formatDcLabel, formatVsDc, plainChatText } from '../scripts/chat/dc-label.js';
import fs from 'node:fs';

// legitimate numeric DCs, including 0 and numeric strings
assert.equal(formatDcLabel(15), 'DC 15');
assert.equal(formatDcLabel('20'), 'DC 20');
assert.equal(formatDcLabel(0), 'DC 0');
assert.equal(formatVsDc(15), ' vs DC 15');
// absent: no label at all, never "DC null"
for (const v of [null, undefined, '', 'null', 'undefined', 'NaN', true]) {
  assert.equal(classifyDc(v), 'absent', String(v));
  assert.equal(formatVsDc(v), '');
}
// unknown: a DC applies, its value is not known
for (const v of [null, undefined, '?', 'null', 'NaN', 'abc']) {
  assert.equal(describeDc(v, { applies: true }).state, 'unknown', String(v));
  assert.equal(formatVsDc(v, { applies: true }), ' vs DC unknown');
}
assert.equal(describeDc(12, { applies: true }).value, 12);
// markup
assert.equal(plainChatText('A&nbsp;B<br/>C<br>D'), 'A B C D');
// wiring: card builders use the formatter and no longer emit "DC ?" / raw null
for (const f of ['scripts/engine/force/force-power-maintenance.js', 'scripts/engine/customization/tech-specialist-modification-service.js', 'scripts/engine/talent/lightsaber-talent-actions.js']) {
  const src = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(src, /formatVsDc/, f);
  assert.doesNotMatch(src, /vs DC \$\{(out\.dc \?\? '\?'|dc|choice\.dc)\}/, f);
}
console.log('chat-dc-label: ok');
