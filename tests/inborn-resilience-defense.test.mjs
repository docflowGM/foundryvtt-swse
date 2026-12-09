// Inborn Resilience (Rebellion Era Campaign Guide p.34, certified): reduce your species bonus to one Defense to +0 and increase your species bonus to
// another Defense to +2; once changed it cannot be changed back. Zabrak (the only eligible species) have a +1 species bonus to all Defenses
// (species record "Superior Defenses"), so the shipped -1 / +1 modifiers produce exactly +0 / +2.
// Executed through the real path: feat-choice option registry -> selectedChoice -> PassiveAdapter -> ModifierEngine -> DefenseCalculator.
// Limitation: the species +1 is not read here (relative deltas only); live Foundry must confirm the choice prompt stores the option and the sheet totals.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const PROBE = `
const P = await import('${new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { PassiveAdapter } = await import('/systems/foundryvtt-swse/scripts/engine/abilities/passive/passive-adapter.js');
const { ModifierEngine } = await import('/systems/foundryvtt-swse/scripts/engine/effects/modifiers/ModifierEngine.js');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
(await import('/systems/foundryvtt-swse/scripts/engine/feats/defense-feat-runtime-patches.js')).registerDefenseFeatRuntimePatches();
const choice = JSON.parse(process.argv[1]);
const feats = choice === null ? [] : [P.packFeat('Inborn Resilience')];
if (choice) feats[0].system.selectedChoice = choice;
const a = P.makeActor({ feats });
a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
a._passiveModifiers = {}; for (const it of a.items) PassiveAdapter.register(a, it);
const map = await ModifierEngine.aggregateAll(a, {});
const r = await DefenseCalculator.calculate(a, [], { adjustments: { fort: map['defense.fortitude'] || 0, ref: map['defense.reflex'] || 0, will: map['defense.will'] || 0 } }, {});
process.stdout.write('\\n@@' + JSON.stringify({ fort: r.fortitude.total, ref: r.reflex.total, will: r.will.total }));
`;
const probe = (choice) => {
  const res = spawnSync(process.execPath, ['--import', new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(choice)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line);
};

const opts = JSON.parse(fs.readFileSync('data/feat-choice-options.json', 'utf8')).choiceKinds.defense_reallocation.options;
assert.equal(opts.length, 6, 'six ordered (decrease, increase) pairs');
const base = probe(null);
const key = { fortitude: 'fort', reflex: 'ref', will: 'will' };
assert.deepEqual(probe({}), base, 'no choice resolved: no change (fails closed)');
assert.equal(JSON.parse(fs.readFileSync('packs/feats.db', 'utf8').split('\n').filter((l) => l.includes('"Inborn Resilience"')).find((l) => JSON.parse(l).name === 'Inborn Resilience')).system.subType, 'MODIFIER', 'a STATE subtype with only a choice-driven target is rejected by the passive contract validator');
for (const o of opts) {
  assert.notEqual(o.decrease, o.increase);
  const r = probe(o);
  for (const d of ['fortitude', 'reflex', 'will']) {
    const delta = r[key[d]] - base[key[d]];
    assert.equal(delta, d === o.decrease ? -1 : d === o.increase ? 1 : 0, `${o.id}: ${d}`);
  }
}
console.log('Inborn Resilience defense OK');
