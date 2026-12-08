import assert from 'node:assert/strict';
import * as P from './helpers/feat-v2-probes.mjs';

// Phase 5C-M1B-1 (S1): Point-Blank Shot has exactly one damage applicator.
// Printed (Core Rulebook): +1 attack and +1 damage on ranged attacks against targets within point-blank range.
// The shipped record declares both bonuses as abilityMeta.modifiers; CombatOptionResolver's typed damage pool owns the
// damage modifier, so ScopedCombatFeatResolver's name-keyed fallback must not add a second +1 for a data-driven item.
const rngd = P.ranged();
const pb = { pointBlankRange: true };

assert.equal(P.attackDelta('Point-Blank Shot', rngd, pb).delta, 1, 'attack +1 within point-blank');
assert.equal(P.damageDelta('Point-Blank Shot', rngd, pb).delta, 1, 'damage +1 within point-blank (single applicator)');
assert.equal(P.attackDelta('Point-Blank Shot', rngd, {}).delta, 0, 'no attack bonus outside point-blank');
assert.equal(P.damageDelta('Point-Blank Shot', rngd, {}).delta, 0, 'no damage bonus outside point-blank');
assert.equal(P.damageDelta('Point-Blank Shot', P.melee(), pb).delta, 0, 'melee attacks never receive the bonus');

const comp = P.math.resolveDamageComposition(P.makeActor({ feats: [P.packFeat('Point-Blank Shot')] }), rngd, pb);
assert.equal(comp.bonus.components['Effect Intent'], 1, 'damage enters through the typed pool');
assert.ok(!comp.bonus.components['Scoped Feat'], 'scoped resolver contributes no damage for a data-driven record');

// Legacy compatibility: an embedded copy that predates the data-driven record (no abilityMeta.modifiers) keeps the
// name-keyed fallback, still exactly once per domain.
const legacy = (feat) => { delete feat.system.abilityMeta; };
assert.equal(P.damageDelta('Point-Blank Shot', rngd, pb, {}, legacy).delta, 1, 'legacy item: fallback damage +1');
assert.equal(P.attackDelta('Point-Blank Shot', rngd, pb, {}, legacy).delta, 1, 'legacy item: fallback attack +1');

// The feat-side mirror equals the protected resolver's literal (drift guard; the resolver is not edited by the feat workstream).
const { POOL_DAMAGE_TARGETS } = await import('/systems/foundryvtt-swse/scripts/engine/feat/scoped-combat-feat-resolver.js');
const src = (await import('node:fs')).readFileSync('scripts/engine/combat/combat-option-resolver.js', 'utf8');
const literal = [...src.match(/const DAMAGE_TARGET_ALIASES = new Set\(\[([^\]]*)\]\)/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual([...POOL_DAMAGE_TARGETS], literal, 'POOL_DAMAGE_TARGETS mirrors CombatOptionResolver DAMAGE_TARGET_ALIASES');

console.log('M1B-1 Point-Blank Shot single damage applicator OK');
