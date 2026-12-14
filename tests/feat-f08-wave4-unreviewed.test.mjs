// F08 Wave 4: effect-level review of the 9 UNREVIEWED damage-family effects. Evidence/behavior only; no production code changed.
// Each block anchors the certified canonical text and then proves the executing consumer (or the absence of any reader, i.e. no false
// automation / no double application) for the effect classified.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerFoundryPathLoader } from './helpers/foundry-shim/register.mjs';
import { installFoundryShimGlobals } from './helpers/foundry-shim/globals.mjs';
globalThis.window = globalThis.window || {}; registerFoundryPathLoader(); installFoundryShimGlobals();

const canon = JSON.parse(fs.readFileSync('data/canonical/feats.json', 'utf8')).identities;
const byName = (n) => canon.find((i) => i.displayName === n);
const rules = (n) => (byName(n)?.certifiedPublications ?? []).flatMap((p) => p.content?.canonicalRulesShape ?? []).join(' | ');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
const SRC = walk('scripts').map((f) => [f, fs.readFileSync(f, 'utf8')]);
const readers = (needle, exclude = /normalization-hooks/) => SRC.filter(([f, t]) => t.includes(needle) && !exclude.test(f)).map(([f]) => f);

// Canonical anchors (book/page recorded in the report)
const anchors = {
  'Damage Conversion': /take 10 additional damage instead of moving down the condition track.*Each later use in the same encounter increases the additional damage by 5/i,
  'Advantageous Cover': /take no damage from area attacks even if the attack roll exceeds your Reflex Defense/i,
  'Tactical Advantage': /immediately move 1 square in any direction without provoking/i,
  'Sport Hunter': /Slugthrower rifle: damage dice increase from d8 to d12/i,
  'Martial Arts I': /Increase unarmed damage by one die step/i,
  'Devastating Bellow': /Bellow attack deals 4d6 damage on a hit and half damage on a miss/i
};
for (const [n, re] of Object.entries(anchors)) assert.match(rules(n), re, `${n}: certified canonical text`);

// 1. Advantageous Cover (TFU CG p.31): the hook writer feeds the real consumer (DECLARED_CONTEXT: cover is declared/verified by the caller).
{
  const { payloadForFeat } = await import('../scripts/engine/feats/damage-threshold-feat-normalization-hooks.js');
  const { resolveAreaAttackCoverDamageDisposition } = await import('../scripts/engine/combat/damage-packet-builder.js');
  const payload = payloadForFeat('Advantageous Cover');
  const mk = (n = 1) => ({ items: Array.from({ length: n }, (_, i) => ({ type: 'feat', name: 'Advantageous Cover', id: `ac${i}`, system: { abilityMeta: { rules: payload.rules } } })) });
  const hit = resolveAreaAttackCoverDamageDisposition(mk(), { areaAttack: true, cover: 'cover' }, { disposition: { damageAllowed: true, multiplier: 1, hit: true } });
  assert.equal(hit.damageAllowed, false); assert.equal(hit.multiplier, 0, 'area damage fully negated even though the attack hit');
  assert.equal(resolveAreaAttackCoverDamageDisposition(mk(2), { areaAttack: true, cover: 'cover' }).multiplier, 0, 'duplicate carriers cannot double-apply: single negation');
  assert.equal(resolveAreaAttackCoverDamageDisposition(mk(), { areaAttack: true }), null, 'no declared cover: not negated');
  assert.equal(resolveAreaAttackCoverDamageDisposition(mk(), { cover: true }), null, 'non-area attack: not negated');
  // Pack actionRules COVER_BENEFIT_UPGRADE is generic metadata with no reader: it cannot conflict with the real carrier.
  assert.deepEqual(readers('COVER_BENEFIT_UPGRADE'), []);
}

// 2. Tactical Advantage (Scum and Villainy p.25): MANUAL_RESOLUTION candidate; both declarations are unread, the hook is advisory only.
{
  assert.deepEqual(readers('ATTACK_OF_OPPORTUNITY_DAMAGE_RIDER'), []);
  assert.deepEqual(readers('MOVE_AFTER_SUCCESSFUL_AOO_DAMAGE'), []);
  const src = fs.readFileSync('scripts/engine/feats/mobility-positioning-feat-normalization-hooks.js', 'utf8');
  const block = src.slice(src.indexOf("id: 'tacticalAdvantage'"), src.indexOf("id: 'opportunisticRetreat'"));
  assert.match(block, /advisoryOnly: true/); assert.doesNotMatch(block, /advisoryOnly: false/);
}

// 3. Damage Conversion (Scavenger's Guide to Droids p.22): hook and phase10Special are unread duplicates; the executing carrier is
//    resourceRules.conditionTrack (DECLARED_CONTEXT, covered by feat-f08-damage-family.test.mjs block 4).
{
  assert.deepEqual(readers('CONVERT_THRESHOLD_CT_STEP_TO_EXTRA_DAMAGE'), []);
  const calls = SRC.filter(([f, t]) => !/droid-combat-runtime-patches/.test(f) && /getDroidThresholdRiders\(/.test(t.replace(/ruleData: \{ helper: 'CombatOptionResolver\.getDroidThresholdRiders'[^}]*\}/, '')));
  assert.deepEqual(calls.map(([f]) => f), [], 'the hook-carried DAMAGE_THRESHOLD_REPLACEMENT_REACTION is never invoked: cannot double-apply the engine rule');
  const am = byName('Damage Conversion').production.legacySystemCapture.abilityMeta;
  assert.ok(am.resourceRules.conditionTrack.some((r) => r.type === 'DROID_DAMAGE_CONVERSION_THRESHOLD_REPLACEMENT'));
  assert.match(fs.readFileSync('scripts/engine/combat/damage-resolution-engine.js', 'utf8'), /options\.useDamageConversion === true/);
}

// 4. Sport Hunter die-size step / Martial Arts I no-AoO / Devastating Bellow: AUTO, executed (calculation evidence in feat-f08-damage-family.test.mjs
//    blocks 1-3). Here: single-carrier proofs.
{
  const dre = SRC.filter(([f, t]) => /UNARMED_DOES_NOT_PROVOKE_AOO/.test(t) && !/normalization-hooks/.test(f)).map(([f]) => f);
  assert.deepEqual(dre.filter((f) => !/rule-types|rule-definitions|rule-enum/.test(f)), ['scripts/engine/combat/combat-option-resolver.js', 'scripts/engine/combat/unarmed-attack-helper.js'], 'readers: resolver flag + helper predicate (both boolean, no numeric double application)');
  assert.ok(readers('WEAPON_DAMAGE_DIE_SIZE_STEP').length >= 1, 'a reader exists for the die-size step');
  assert.deepEqual(readers('SPECIAL_ATTACK_DAMAGE_OVERRIDE'), [], 'Bellow riderRules is unread; the species engine is the single executor (no double application)');
  assert.match(fs.readFileSync('scripts/engine/species/species-activated-ability-engine.js', 'utf8'), /hasOwnedFeat\(actor, 'Devastating Bellow'\)/);
}
console.log('feat-f08-wave4-unreviewed OK');
