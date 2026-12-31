import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';

// Defect (live, Kira, Athletics Consolidation on): system.derived.skills.athletics.total was 9 (verified, Dex +5, half level +4) but the
// sheet row showed +0. character-like-sheet's display list rebuilt the consolidated Athletics row as max(component totals, 0) and ignored the
// engine's own Athletics entry, so any actor whose component skills sat at or below 0 (e.g. an armor check penalty on Acrobatics/Climb/Jump/
// Swim) displayed 0. The Skill Engine entry is the single authority; the component-max is only a fallback when no engine entry exists.
registerFoundryPathLoader();
installFoundryShimGlobals();
const { resolveConsolidatedAthleticsDerived } = await import('/systems/foundryvtt-swse/scripts/utils/skill-normalization.js');

const components = (t) => ({ acrobatics: { total: t }, climb: { total: t }, jump: { total: t }, swim: { total: t } });

// 1. The engine's Athletics entry wins even when every component is at or below zero.
{
  const derived = { ...components(-1), athletics: { total: 9, abilityMod: 5, halfLevel: 4, math: { verified: true } } };
  const out = resolveConsolidatedAthleticsDerived(derived, {});
  assert.equal(out.total, 9);
  assert.equal(out.abilityMod, 5);
  assert.equal(out.halfLevel, 4);
}
// 2. A genuine negative engine total is shown as is (never clamped to 0).
{
  const out = resolveConsolidatedAthleticsDerived({ ...components(0), athletics: { total: -3 } }, {});
  assert.equal(out.total, -3);
}
// 3. No engine entry: fall back to the best component (previous behaviour), from derived then stored totals.
{
  assert.equal(resolveConsolidatedAthleticsDerived(components(4), {}).total, 4);
  assert.equal(resolveConsolidatedAthleticsDerived({}, { climb: { total: 2 } }).total, 2);
}
console.log('athletics-consolidated-display-total: all assertions passed');
