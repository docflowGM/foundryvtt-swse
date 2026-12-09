// Skill Engine Stage A — failure-first spec S3 (one authoritative skill result; no primary reads of a non-schema field).
// Contract requirement SE-R6: domain consumers obtain skill values and checks from the Skill Engine's result contract. The statically
// checkable part: runtime code must not use system.skills.<key>.total as its PRIMARY source. The actor template skill schema is
// {trained, miscMod, focused, selectedAbility}; no actor-preparation code writes a `total` there (grep 2026-12-07), so such a read sees
// undefined or stale legacy data. Fallback entries that follow a system.derived.skills read (same or previous line) and comments are not
// counted here; they are retired with the cutover (Stage D). Census-unreachable modules are excluded. Met by stage 4b; in the rolling suite.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
// scripts/rolls/skills-reference.js left this set when it was deleted (Skill Engine hard cutover, stage 5b).
const UNREACHABLE = new Set(); // scripts/skills/skill-uses.js retired in cutover stage 6
// Vehicle actors carry no skills block; whether vehicle Reflex should include a pilot value is a rules question recorded in the Stage A
// architecture document (open question), not a skill-result defect, so it is excluded here.
const OUT_OF_SCOPE = new Set(['scripts/engine/combat/vehicles/utils/vehicle-calculations.js']);
const RAW = /system\??\.skills\??\.[A-Za-z]+\??\.total/;
const out = execFileSync('git', ['grep', '-n', '-E', String.raw`system\??\.skills\??\.[A-Za-z]+\??\.total`, '--', 'scripts'], { encoding: 'utf8' });
const primary = [];
for (const line of out.split('\n').filter(Boolean)) {
  const [file, n] = line.split(':'); if (UNREACHABLE.has(file) || OUT_OF_SCOPE.has(file)) continue;
  const src = fs.readFileSync(file, 'utf8').split('\n'); const i = Number(n) - 1; const text = src[i];
  if (/^\s*(\*|\/\/)/.test(text)) continue;
  if (/derived/.test(text.split(RAW)[0]) || /derived/.test(src[i - 1] ?? '')) continue;
  primary.push(`${file}:${n}`);
}
assert.deepEqual(primary, [], `primary runtime readers of system.skills.<key>.total (SE-R6):\n${primary.join('\n')}`);
console.log('S3 no primary raw skill total consumers OK');
