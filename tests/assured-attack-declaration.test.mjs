// Assured Attack (Rebellion Era Campaign Guide p.28): reroll the lowest damage die and "must keep the second result, even if worse".
// The shipped declaration said outcome "keepBetter" (the opposite). The outcome must be the vocabulary value for "accept the reroll".
// Data correction only: no damage-die reroll executor exists yet (damage roll authority is protected; review nextAction is unchanged).
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rec = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((d) => d.name === 'Assured Attack');
const [rule, ...rest] = rec.system.abilityMeta.damageRerolls;
assert.equal(rest.length, 0);
assert.equal(rule.target, 'lowestDie');
assert.equal(rule.outcome, 'keepSecond', 'printed rule: keep the second result even if worse');
assert.match(rec.system.description, /must keep the second result, even if it is worse/);
console.log('assured-attack-declaration OK');
