import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || { location: { hostname: 'localhost' } };
registerFoundryPathLoader(); installFoundryShimGlobals();
// Consolidation (2026-12-31): 13 old keys fold into 4 merged settings. HouseRuleService answers old-key reads from the merged value,
// routes old-key writes into it, and migrates saved legacy values once without touching them.
const M = await import('../scripts/houserules/merged-settings.js');
const { HouseRuleService } = await import('/systems/foundryvtt-swse/scripts/engine/system/HouseRuleService.js');

const reg = new Set(['freeDefaultFeats', 'enhancedStarshipRoles', 'secondWindOptions', 'damageThresholdFormula', 'houseRuleMergeVersion',
  ...M.MERGED_KEYS.keys()]);
let store = {};
let isGM = true;
const writes = [];
globalThis.Hooks = { callAll() {}, once() {} };
globalThis.game = {
  user: { get isGM() { return isGM; } },
  settings: {
    get: (ns, k) => store[k],
    set: async (ns, k, v) => { writes.push(k); store[k] = v; },
    settings: { has: (full) => reg.has(full.split('.')[1]) }
  }
};
const fresh = (legacy = {}) => { store = { ...legacy }; writes.length = 0; isGM = true; };
const get = (k) => HouseRuleService.getBoolean(k, false);

// 1. before migration: old keys read straight from legacy values (no behaviour change for existing worlds)
fresh({ dodgeDefault: true, enableEnhancedPilot: true, secondWindWebEnhancement: true, modifyDamageThresholdFormula: true, damageThresholdFormulaType: 'halfLevel' });
assert.equal(get('dodgeDefault'), true); assert.equal(get('weaponFinesseDefault'), false);
assert.equal(get('enableEnhancedPilot'), true); assert.equal(get('enableEnhancedShields'), false);
assert.equal(get('secondWindWebEnhancement'), true); assert.equal(get('secondWindImproved'), false);
assert.equal(get('modifyDamageThresholdFormula'), true); assert.equal(HouseRuleService.getString('damageThresholdFormulaType', 'fullLevel'), 'halfLevel');

// 2. migration writes merged values, marker, and leaves legacy keys alone
assert.equal(await HouseRuleService.migrateMergedSettings(), true);
assert.deepEqual(store.freeDefaultFeats, ['dodge']);
assert.deepEqual(store.enhancedStarshipRoles, ['pilot']);
assert.deepEqual(store.secondWindOptions, ['webEnhancement']);
assert.equal(store.damageThresholdFormula, 'halfLevel');
assert.equal(store.houseRuleMergeVersion, M.MERGE_VERSION);
assert.equal(store.dodgeDefault, true, 'legacy value preserved');
assert.equal(await HouseRuleService.migrateMergedSettings(), false, 'idempotent');
// same answers after migration
assert.equal(get('dodgeDefault'), true); assert.equal(get('enableEnhancedPilot'), true); assert.equal(get('secondWindWebEnhancement'), true);
assert.equal(get('modifyDamageThresholdFormula'), true); assert.equal(HouseRuleService.getString('damageThresholdFormulaType', 'fullLevel'), 'halfLevel');

// 3. non-GM never writes
fresh({ powerAttackDefault: true }); isGM = false;
assert.equal(await HouseRuleService.migrateMergedSettings(), false); assert.deepEqual(writes, []);
assert.equal(get('powerAttackDefault'), true, 'still answered from legacy until the GM client migrates');

// 4. old-key write routes into the merged value and mirrors the legacy copy
fresh(); await HouseRuleService.set('weaponFinesseDefault', true); await HouseRuleService.set('dodgeDefault', true);
assert.deepEqual(store.freeDefaultFeats, ['weaponFinesse', 'dodge']);
await HouseRuleService.set('weaponFinesseDefault', false);
assert.deepEqual(store.freeDefaultFeats, ['dodge']); assert.equal(get('weaponFinesseDefault'), false);

// 5. merged-target write (GM surface) updates what the old keys read
await HouseRuleService.set('enhancedStarshipRoles', ['commander', 'shields']);
assert.equal(get('enableEnhancedCommander'), true); assert.equal(get('enableEnhancedShields'), true);
assert.equal(get('enableEnhancedEngineer'), false); assert.equal(get('enableEnhancedPilot'), false);
assert.equal(store.enableEnhancedShields, true, 'legacy copy mirrored for rollback');

// 6. Damage Threshold formula: preset order independence and raw
fresh(); await HouseRuleService.set('damageThresholdFormulaType', 'halfLevel'); await HouseRuleService.set('modifyDamageThresholdFormula', true);
assert.equal(store.damageThresholdFormula, 'halfLevel');
fresh(); await HouseRuleService.set('modifyDamageThresholdFormula', true); await HouseRuleService.set('damageThresholdFormulaType', 'halfLevel');
assert.equal(store.damageThresholdFormula, 'halfLevel');
await HouseRuleService.set('modifyDamageThresholdFormula', false);
assert.equal(store.damageThresholdFormula, 'raw'); assert.equal(get('modifyDamageThresholdFormula'), false);
await HouseRuleService.set('damageThresholdFormula', 'fullLevel');
assert.equal(get('modifyDamageThresholdFormula'), true); assert.equal(HouseRuleService.getString('damageThresholdFormulaType', 'x'), 'fullLevel');

// 7. defaults: nothing enabled
fresh();
for (const k of M.MERGED_KEYS.keys()) { const info = M.getMergedInfo(k); if (info.kind === 'set' || info.part === 'enabled') assert.equal(get(k), false, k); }
assert.equal(HouseRuleService.getString('damageThresholdFormulaType', 'fullLevel'), 'fullLevel');

// 8. Set values from Foundry's SetField read as arrays
fresh({ houseRuleMergeVersion: 1, freeDefaultFeats: new Set(['preciseShot']) });
assert.equal(get('preciseShotDefault'), true); assert.equal(get('dodgeDefault'), false);
assert.deepEqual(HouseRuleService.getArray('freeDefaultFeats', []), ['preciseShot']);

// 9. every merged old key is covered by the manifest as hidden + mergedInto, and new keys exist in defaults
const { HOUSERULE_MANIFEST } = await import('../scripts/houserules/houserules-manifest.js');
const byKey = new Map(HOUSERULE_MANIFEST.map((e) => [e.key, e]));
for (const [oldKey, info] of M.MERGED_KEYS) { assert.equal(byKey.get(oldKey)?.mergedInto, info.target, oldKey); assert.equal(byKey.get(oldKey).config, false, oldKey); }
for (const t of M.MERGED_TARGETS) assert.ok(byKey.get(t)?.config === true, `${t} in manifest`);
const { SETTINGS_DEFAULTS } = await import('../scripts/utils/settings-defaults.js');
for (const t of [...M.MERGED_TARGETS, M.MERGE_MARKER_KEY]) assert.ok(t in SETTINGS_DEFAULTS, `${t} default`);
console.log('houserule-merged-settings OK');
