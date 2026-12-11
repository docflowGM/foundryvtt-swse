// Amendment 01 (A1 skill.forcePointDie, A2 defense.betterAbility; owner-authorized 2026-12-10). The new validator contracts must accept the
// shipped declarations and reject every shape the real readers would ignore, so valid JSON alone never certifies a feat.
import assert from 'node:assert/strict';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
import * as V from '../tools/phase-5c-ratchet/feat-contract-validator.mjs';

globalThis.window = globalThis.window || {};
registerFoundryPathLoader(); installFoundryShimGlobals();
const C = await V.loadContracts();
const pack = V.loadPack();
// Amendment 01 CERTIFICATION (registry level): the seven A1/A2 feats are certified and routed through the new contracts.
// Registry routing: a defense entry must use the defense contract and its carrier.
const registry = JSON.parse((await import('node:fs')).readFileSync(V.REGISTRY_PATH, 'utf8'));
const e = registry.entries.find((x) => x.feat === 'Predictive Defense');
assert.equal(e.contract, 'defense.betterAbility'); assert.equal(e.carrier, 'defenseAbilityRules');
const wrong = { entries: [{ ...e, carrier: 'rules' }] };
assert.ok(V.checkRegistry(C, wrong, pack, V.loadCanonicalIds()).some((f) => /expected exactly one generated declaration|reads abilityMeta.defenseAbilityRules/.test(f)), 'wrong carrier rejected');
assert.equal(registry.entries.filter((x) => x.certifiedIn?.startsWith('AMEND-01')).length, 7, 'seven A1/A2 feats certified');
console.log('feat-validator-amendment-01-certification OK');
