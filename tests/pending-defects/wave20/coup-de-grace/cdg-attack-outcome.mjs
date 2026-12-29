// P5C-RATCHET-AMEND-32 DRAFT failing-first contract: the attack-outcome authority for a valid Coup de Grace. NOT in the rolling suite.
// Run from repo root: node tests/pending-defects/wave20/coup-de-grace/cdg-attack-outcome.mjs
// Owner rulings R-1 / R-2 (Core Rulebook p.154): a valid Coup de Grace needs NO attack roll; it automatically hits and scores a critical, a
// natural 1 or an ordinary miss cannot negate it; damage is the published double (x2), NOT the weapon's ordinary critical multiplier.
// ILLUSTRATIVE API: the input name `coupDeGrace` is a placeholder the amendment will fix; the observable contract is the result shape.
import { resolveAttackOutcome } from '../../../../scripts/engine/combat/attack-outcome-resolver.js';
let failures = 0; const check = (l, ok, d = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${l}${ok ? '' : '  ' + d}`); };
const o1 = resolveAttackOutcome({ naturalD20: 1, total: 3, targetDefense: 40, criticalThreshold: 20, critMultiplier: 2, coupDeGrace: true });
check('O1 natural 1 cannot negate a Coup de Grace (hit, critical)', o1.hit === true && o1.critical === true, JSON.stringify(o1));
const o2 = resolveAttackOutcome({ naturalD20: 5, total: 8, targetDefense: 40, criticalThreshold: 20, critMultiplier: 2, coupDeGrace: true });
check('O2 an ordinary miss cannot negate a Coup de Grace', o2.hit === true && o2.critical === true, JSON.stringify(o2));
const o3 = resolveAttackOutcome({ naturalD20: null, total: 0, targetDefense: 40, criticalThreshold: 20, critMultiplier: 2, coupDeGrace: true });
check('O3 no attack roll at all (naturalD20 absent) still hits and crits', o3.hit === true && o3.critical === true, JSON.stringify(o3));
const o4 = resolveAttackOutcome({ naturalD20: 12, total: 30, targetDefense: 10, criticalThreshold: 20, critMultiplier: 3, coupDeGrace: true });
check('O4 multiplier is the published x2, not the weapon critical multiplier x3', o4.damageMultiplier === 2, JSON.stringify(o4));
const c1 = resolveAttackOutcome({ naturalD20: 1, total: 3, targetDefense: 40, criticalThreshold: 20, critMultiplier: 2 });
check('C1 control: without the declaration a natural 1 still misses', c1.hit === false && c1.automaticMiss === true);
const c2 = resolveAttackOutcome({ naturalD20: 12, total: 30, targetDefense: 10, criticalThreshold: 20, critMultiplier: 3 });
check('C2 control: an ordinary hit keeps the weapon multiplier path (no crit below threshold)', c2.hit === true && c2.critical === false);
console.log(failures ? `\n${failures} contract(s) FAIL` : '\nall contracts pass'); process.exit(failures ? 1 : 0);
