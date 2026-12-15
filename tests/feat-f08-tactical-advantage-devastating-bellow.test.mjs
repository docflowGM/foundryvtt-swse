// F08 — two previously UNREVIEWED effects, reviewed against the certified canonical records (no rules decision, no runtime change).
//  * Tactical Advantage (Scum and Villainy p.25): after damaging with an Attack of Opportunity, move 1 square in any direction without
//    provoking. Positioning/timing the table adjudicates => MANUAL_RESOLUTION under the five standards: the hook rider is advisoryOnly and no
//    runtime module reads ATTACK_OF_OPPORTUNITY_DAMAGE_RIDER / selfMovementOnHit, so Foundry never claims to apply the move.
//  * Devastating Bellow (Rebellion Era CG p.31): Bellow deals 4d6 on a hit and half on a miss (normal 3d6). Consumer: the species-ability
//    engine's useBellow (base dice 4 with the feat, 3 without; half damage on a miss).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rec = (n) => pack.find((r) => r.name === n);
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })('scripts');
const src = (f) => fs.readFileSync(f, 'utf8');

// --- Tactical Advantage: printed text, no pack rule, advisory-only writer, no reader
const ta = rec('Tactical Advantage');
assert.ok(ta, 'Tactical Advantage is in the pack');
assert.match(String(ta.system.benefit), /successfully damage an opponent using an Attack of Opportunity.*immediately move 1 square in any direction.*does not provoke/i);
assert.deepEqual(ta.system.abilityMeta?.rules ?? [], [], 'pack carries no executable rule for Tactical Advantage');
// (the starship crew action also named "tacticalAdvantage" is unrelated; the feat's unique field is selfMovementOnHit)
for (const f of files.filter((f) => src(f).includes('selfMovementOnHit'))) {
  assert.match(f, /normalization-hooks\.js$/, `Tactical Advantage: selfMovementOnHit is read outside the advisory writer (${f})`);
}
const hook = src('scripts/engine/feats/mobility-positioning-feat-normalization-hooks.js');
assert.match(hook, /advisoryOnly: true/, 'the Tactical Advantage writer marks the movement advisory-only');
// ATOP damage riders have no reader: only normalizers may mention the type (Demoralizing Strike shares it)
for (const f of files.filter((f) => src(f).includes('ATTACK_OF_OPPORTUNITY_DAMAGE_RIDER'))) assert.match(f, /normalization-hooks\.js$/, `rider type read outside a writer: ${f}`);

// --- Devastating Bellow: printed text and the single consumer
const db = rec('Devastating Bellow');
assert.ok(db, 'Devastating Bellow is in the pack');
assert.match(String(db.system.description), /4d6 points of damage on a hit and half damage on a miss/i);
assert.match(String(db.system.description), /3d6 points of damage on a hit/i);
const bellow = src('scripts/engine/species/species-activated-ability-engine.js');
assert.match(bellow, /hasOwnedFeat\(actor, 'Devastating Bellow'\)/);
assert.match(bellow, /const baseDice = hasDevastating \? 4 : 3;/, 'feat raises the base Bellow dice 3d6 -> 4d6');
assert.match(bellow, /Math\.floor\(damageRoll\.total \/ 2\)/, 'half damage on a miss');
const consumers = files.filter((f) => /Devastating Bellow/.test(src(f)) && /hasDevastating \? 4 : 3/.test(src(f)));
assert.deepEqual(consumers.map((f) => f.replace(/\\/g, '/')), ['scripts/engine/species/species-activated-ability-engine.js'], 'one consumer of Devastating Bellow damage');
console.log('feat-f08-tactical-advantage-devastating-bellow OK');
