import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import * as P from './helpers/feat-v2-probes.mjs';

// Phase 5C-M1A characterization probes. These pin CURRENT behavior of the real resolvers against the shipped pack records; they do not
// certify mechanics. A pin that changes means M1B corrected (or regressed) the behavior and this file must be updated deliberately.
const rngd = P.ranged();
const pb = { pointBlankRange: true };

// Point-Blank Shot: printed +1 attack/+1 damage within point-blank (ranged). Attack applied once; damage applied once since M1B-1 (S1;
// was +2 from two applicators). Full lifecycle in tests/feat-m1b-point-blank-shot.test.mjs.
assert.deepEqual(P.attackDelta('Point-Blank Shot', rngd, pb).delta, 1, 'PBS attack applied once');
assert.deepEqual(P.attackDelta('Point-Blank Shot', rngd, {}).delta, 0, 'PBS attack requires point-blank context');
assert.deepEqual(P.damageDelta('Point-Blank Shot', rngd, {}).delta, 0, 'PBS damage requires point-blank context');
assert.equal(P.damageDelta('Point-Blank Shot', rngd, pb).delta, 1, 'single applicator (typed pool); M1B-1 corrected the former +2');
const comp = P.math.resolveDamageComposition(P.makeActor({ feats: [P.packFeat('Point-Blank Shot')] }), rngd, pb);
assert.equal(comp.bonus.components['Effect Intent'], 1);
assert.ok(!comp.bonus.components['Scoped Feat'], 'scoped fallback silent for the data-driven record');

// PASSIVE/MODIFIER defense feats register through PassiveAdapter -> ModifierEngine (NOT ModifierEngine._getBaseFeatModifiers).
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const reg = (name) => { const a = P.makeActor({ feats: [P.packFeat(name)] }); a._passiveModifiers = {}; PassiveAdapter.register(a, a.items[0]); return ModifierEngine._getPassiveModifiers(a).map((m) => `${m.target}:${m.type}:${m.value}`); };
assert.deepEqual(reg('Dodge'), ['defense.reflex:untyped:1']);
// M1C: Martial Arts I-III ship as PASSIVE/STATE so DefenseCalculator's dodge-aware state reader owns the bonus (flat-footed strips it);
// nothing is registered into the generic ModifierEngine passive pool, so the dodge is applied exactly once.
for (const n of ['Martial Arts I', 'Martial Arts II', 'Martial Arts III']) assert.deepEqual(reg(n), []);

// Dormant legacy readers: computePassiveStateDamageBonus is void-referenced; STATE attack path needs allowLegacyStateAttackBonus (no pack record sets it).
assert.match(fs.readFileSync(new URL('../scripts/combat/utils/combat-utils.js', import.meta.url), 'utf8'), /void computePassiveStateDamageBonus;/);
const feats = fs.readFileSync(new URL('../packs/feats.db', import.meta.url), 'utf8');
assert.ok(!feats.includes('allowLegacyStateAttackBonus'), 'no shipped feat opts into the legacy STATE attack path');

// Crosswalk artifacts are current.
for (const t of ['feat-mechanical-matrix', 'feat-v2-contract-crosswalk']) execFileSync('node', [new URL(`../tools/architecture-census/${t}.mjs`, import.meta.url).pathname, '--check'], { stdio: 'pipe' });
console.log('feat v2 contract probes OK');
