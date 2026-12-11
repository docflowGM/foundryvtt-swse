// Bad Feeling, Duck and Cover, Opportunistic Retreat, Disturbing Presence, Rapid Reaction, Stand Tall, Mounted Defense and Demoralizing Strike
// are certified MANUAL_RESOLUTION (owner policy 2026-12-05/12-07): the printed rule is table-resolved and Foundry never claims to apply it.
// This test guards "no false automation / no conflicting code": no runtime module may read their declared rule types.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = (n) => pack.find((r) => r.name === n);
const expectText = {
  'Bad Feeling': /Move Action during a Surprise Round/i,
  'Duck and Cover': /Area Attack that misses.*Move 2 squares as a Reaction/i,
  'Opportunistic Retreat': /sacrifice the attack to move.*one-half your Speed/i,
  'Disturbing Presence': /DC 15 Deception/i,
  'Rapid Reaction': /two different Reactions in response to the same trigger/i,
  'Stand Tall': /Once per encounter when you take damage/i,
  'Mounted Defense': /redirect any attack made against you/i,
  'Demoralizing Strike': /Persuasion check to Intimidate/i,
};
const types = {
  'Bad Feeling': ['SURPRISE_ROUND_MOVE_ACTION'],
  'Duck and Cover': ['DIVE_FOR_COVER_AFTER_AVOIDING_AREA_ATTACK'],
  'Opportunistic Retreat': ['TRADE_AOO_FOR_MOVEMENT', 'ATTACK_OF_OPPORTUNITY_REPLACEMENT_RIDER'],
  'Disturbing Presence': ['MOVEMENT_THROUGH_THREATENED_WITH_DECEPTION'],
  'Rapid Reaction': ['ALLOW_SECOND_REACTION_SAME_TRIGGER', 'REACTION_TIMING_ADVISORY'],
  'Stand Tall': ['NEARBY_ALLIES_REACTION_ATTACK_ON_DAMAGE', 'ALLY_REACTION_RIDER'],
  'Mounted Defense': ['REDIRECT_ATTACK_TO_MOUNT_OR_SPEEDER'],
  'Demoralizing Strike': ['FREE_SKILL_CHECK_AFTER_AOO_DAMAGE', 'ATTACK_OF_OPPORTUNITY_DAMAGE_RIDER'],
};
for (const [name, re] of Object.entries(expectText)) {
  const r = rec(name);
  assert.ok(r, `${name} is in the pack`);
  assert.match(String(r.system.benefit || r.system.description || ''), re, `${name} pack text matches the certified rule`);
}
// Only *.normalization-hooks.js writers may mention these types; nothing may read them.
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })('scripts');
for (const [name, ts] of Object.entries(types)) {
  for (const t of ts) {
    const hits = files.filter((f) => fs.readFileSync(f, 'utf8').includes(t));
    for (const f of hits) assert.match(f, /normalization-hooks\.js$/, `${name}: ${t} is read outside a normalizer writer (${f})`);
  }
}
console.log('table-resolved-combat-feats: ok');
