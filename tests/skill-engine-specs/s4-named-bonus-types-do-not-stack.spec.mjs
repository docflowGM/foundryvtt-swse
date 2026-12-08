// Skill Engine — failure-first spec S4 (master audit reconciliation, T-133; Stage A section J).
// ModifierTypes cites SWSE Core Rulebook p.241 "Stacking Bonuses": named bonus types do not stack with themselves; only untyped,
// circumstance and dodge bonuses stack freely. ModifierType declares EQUIPMENT, ARMOR and RESTRICTION, but STACKING_RULES has no entry
// for them, so ModifierUtils.resolveStacking falls back to 'stack' (its own comments say armor/equipment are highest-only and restriction
// lowest-only). Two equipment bonuses of +2 and +5 to one skill therefore add to +7. The fix is a protected-file change (ModifierTypes)
// under OD-1 governance. NOT in the rolling suite: guarded by tests/skill-engine-stage-a-specs-are-failure-first.test.mjs. Non-mutating.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from '../helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from '../helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {};
registerFoundryPathLoader();
installFoundryShimGlobals();
const { ModifierType } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierTypes.js');
const { ModifierUtils } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierUtils.js');
assert.equal(ModifierType.EQUIPMENT, 'equipment', 'precondition: equipment is a declared ModifierTypes type');
const mod = (sourceId, value) => ({ id: sourceId, sourceId, sourceName: sourceId, target: 'skill.perception', type: 'equipment', value, enabled: true });
const total = ModifierUtils.resolveStacking([mod('gear-a', 2), mod('gear-b', 5)]).reduce((sum, m) => sum + m.value, 0);
assert.equal(total, 5, 'equipment +2 and +5 do not stack (named type, Core p.241 as cited in ModifierTypes): total +5, not +7');
console.log('S4 named bonus types OK');
