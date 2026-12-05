// Phase 5C-M1C — passive defense family (Improved Defenses, Martial Arts I-III; Thick Skin value only).
// Executed through the REAL V2 path (with the production 'defense-feats' ModifierEngine contributor installed): PassiveAdapter -> ModifierEngine.aggregateAll -> DefenseCalculator.calculate (adjustments), plus
// DefenseCalculator's PASSIVE/STATE defense reader. Printed rules (data/canonical/feats.json certified shapes):
//   Improved Defenses (Core p.85): +1 Reflex, +1 Fortitude, +1 Will.
//   Martial Arts I/II/III (Core p.86): +1 dodge bonus to Reflex each, stacking.
//   Thick Skin (Rebellion Era Campaign Guide p.36): +2 species bonus to Fortitude (the "species" bonus TYPE is ECG-003; value/target only here).
// Flat-footed loses dodge bonuses: established project behavior (docs/audits/v2-math-integrity-authority-ledger.md, Flat-Footed Reflex domain;
// tests/flat-footed-dodge-bonus-authority.test.mjs), implemented by DefenseCalculator for PASSIVE/STATE defense modifiers.
// Each scenario runs in a fresh process because ModifierEngine caches aggregation per actor id + source signature.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const PROBE = `
const P = await import('${new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/defense-feat-runtime-patches.js')).registerDefenseFeatRuntimePatches(); // production contributor
const names = JSON.parse(process.argv[1]); const ctx = JSON.parse(process.argv[2] || '{}');
const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) });
a.system.attributes.dex = { base: 20, racial: 0, enhancement: 0, temp: 0 }; a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
a._passiveModifiers = {}; for (const it of a.items) PassiveAdapter.register(a, it);
const map = await ModifierEngine.aggregateAll(a, {});
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: map['defense.fortitude'] || 0, ref: map['defense.reflex'] || 0, will: map['defense.will'] || 0 } }, ctx);
process.stdout.write('\\n@@' + JSON.stringify({ ref: r.reflex.total, ff: r.flatFooted.total, fort: r.fortitude.total, will: r.will.total }));
`;
const probeCtx = (names, ctx) => {
  const res = spawnSync(process.execPath, ['--import', new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(names), JSON.stringify(ctx)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed for ${names.join(', ')}: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line);
};
const probe = (...names) => probeCtx(names, {});

const base = probe();
assert.deepEqual(base, { ref: 15, ff: 10, fort: 10, will: 10 }, 'baseline actor (Dex 20, level 0)');

const imp = probe('Improved Defenses');
assert.deepEqual([imp.ref - base.ref, imp.fort - base.fort, imp.will - base.will], [1, 1, 1], 'Improved Defenses +1/+1/+1');
assert.equal(imp.ff - base.ff, 1, 'untyped Reflex bonus survives flat-footed');

const thick = probe('Thick Skin');
assert.deepEqual([thick.fort - base.fort, thick.ref - base.ref, thick.will - base.will], [2, 0, 0], 'Thick Skin +2 Fortitude');

const ma1 = probe('Martial Arts I');
assert.equal(ma1.ref - base.ref, 1, 'Martial Arts I +1 dodge Reflex');
assert.equal(ma1.ff, base.ff, 'flat-footed loses the Martial Arts I dodge bonus');
const ma = probe('Martial Arts I', 'Martial Arts II', 'Martial Arts III');
assert.equal(ma.ref - base.ref, 3, 'Martial Arts I-III dodge bonuses stack (+3), each applied once');
assert.equal(ma.ff, base.ff, 'flat-footed loses all Martial Arts dodge bonuses');

// Scion of Dorin (Rebellion Era Campaign Guide p.35; owner-confirmed): +5 species Fortitude ONLY against natural hazards (ECG-003 for the type).
assert.equal(probe('Scion of Dorin').fort, base.fort, 'Scion of Dorin: no static Fortitude bonus');
assert.equal(probeCtx(['Scion of Dorin'], { defenseType: 'fortitude' }).fort, base.fort, 'Scion of Dorin: no bonus without a natural hazard');
assert.equal(probeCtx(['Scion of Dorin'], { naturalHazard: true, defenseType: 'fortitude' }).fort, base.fort + 5, 'Scion of Dorin: +5 Fortitude against a natural hazard');
assert.equal(probeCtx(['Thick Skin'], { naturalHazard: true, defenseType: 'fortitude' }).fort, base.fort + 2, 'Thick Skin: +2 regardless of hazard');

// The dormant Martial Arts normalization hook is not registered anywhere (no second dodge modifier can be appended at runtime).
const live = spawnSync('grep', ['-rln', 'registerMartialArtsFeatNormalizationHooks', 'scripts'], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean);
assert.deepEqual(live, ['scripts/engine/feats/martial-arts-feat-normalization-hooks.js'], 'Martial Arts hook is defined but never registered');
// One shipped declaration per feat, with the dodge type.
const pack = fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
for (const n of ['Martial Arts I', 'Martial Arts II', 'Martial Arts III']) {
  const mods = pack.find((r) => r.name === n).system.abilityMeta.modifiers.filter((m) => String(m.target).startsWith('defense'));
  assert.equal(mods.length, 1); assert.equal(mods[0].type, 'dodge'); assert.equal(mods[0].value, 1);
}
console.log('M1C passive defense family OK');
