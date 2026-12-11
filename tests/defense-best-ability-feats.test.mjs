// Feat workstream 1 (defense): Force of Personality (Will: Wis or Cha), Predictive Defense (Reflex: Dex or Int), Resilient Strength (Fortitude: Str or Con)
// (Galaxy at War pp.23-25; certified shape "use either X modifier or Y modifier to determine <defense>"). Real pack records through the real
// DefenseCalculator. The better modifier is used once, never summed, only for that defense, and only with the feat.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const PROBE = `
const P = await import('${new URL('./helpers/feat-v2-probes.mjs', import.meta.url).pathname}');
const { DefenseCalculator } = await import('/systems/foundryvtt-swse/scripts/actors/derived/defense-calculator.js');
globalThis.Hooks ??= { on() {}, once() {}, callAll() {}, call() { return true; } };
const names = JSON.parse(process.argv[1]); const abil = JSON.parse(process.argv[2]);
const a = P.makeActor({ feats: names.map((n) => P.packFeat(n)) });
for (const [k, v] of Object.entries(abil)) a.system.attributes[k] = { base: v, racial: 0, enhancement: 0, temp: 0 };
a.system.defenses = {}; a.system.conditionTrack = { current: 0 };
const r = await DefenseCalculator.calculate(a, [], { adjustments: {} }, {});
process.stdout.write('\\n@@' + JSON.stringify({ ref: r.reflex.total, fort: r.fortitude.total, will: r.will.total }));
`;
const probe = (names, abil) => {
  const res = spawnSync(process.execPath, ['--import', new URL('./helpers/foundry-shim/preload.mjs', import.meta.url).pathname, '--input-type=module', '-e', PROBE, JSON.stringify(names), JSON.stringify(abil)], { encoding: 'utf8' });
  const line = (res.stdout || '').split('@@')[1];
  assert.ok(line, `probe failed: ${res.stderr.slice(0, 800)}`);
  return JSON.parse(line);
};
const flat = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
const base = probe([], flat);
const cases = [
  ['Force of Personality', 'will', 'wis', 'cha'],
  ['Predictive Defense', 'ref', 'dex', 'int'],
  ['Resilient Strength', 'fort', 'con', 'str']
];
for (const [feat, def, defaultAbil, altAbil] of cases) {
  const other = ['will', 'ref', 'fort'].filter((d) => d !== def);
  // Alternate ability is better (+4 vs +0): the defense rises by +4, others unchanged, and nothing without the feat.
  const better = { ...flat, [altAbil]: 18 };
  assert.equal(probe([], better)[def], base[def], `${feat}: baseline ignores ${altAbil}`);
  const w = probe([feat], better);
  assert.equal(w[def] - base[def], 4, `${feat}: ${def} uses ${altAbil} (+4)`);
  for (const o of other) assert.equal(w[o], base[o], `${feat}: ${o} unchanged`);
  // Default ability is better: no loss, no double count.
  const worse = { ...flat, [defaultAbil]: 16, [altAbil]: 8 };
  assert.equal(probe([feat], worse)[def], probe([], worse)[def], `${feat}: keeps the better (default) ability`);
  // Both high: the better one only, never summed.
  const both = { ...flat, [defaultAbil]: 14, [altAbil]: 18 };
  assert.equal(probe([feat], both)[def] - probe([], both)[def], 2, `${feat}: better of the two (+4 over +2), not both`);
}
console.log('defense-best-ability-feats: ok');
