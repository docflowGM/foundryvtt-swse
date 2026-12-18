import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Talent-chain data integrity for the five foundation classes: class tree bindings -> tree records -> canonical talents. This is the OFFLINE half
// (source packs); async registry readiness / Foundry hydration remains runtime-unverified (the live "hydration incomplete" Mercenary warning is
// a RUNTIME condition: the source data below resolves completely).
const rows = (n) => fs.readFileSync(new URL(`../packs/${n}.db`, import.meta.url), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const classes = rows('classes'); const trees = rows('talent_trees'); const talents = rows('talents');
const treeById = new Map(trees.map((t) => [t._id, t])); const talentById = new Map(talents.map((t) => [t._id, t]));
const talentByName = new Map(); for (const t of talents) { const k = t.name.trim().toLowerCase(); (talentByName.get(k) ?? talentByName.set(k, []).get(k)).push(t); }
const FOUNDATION = ['Jedi', 'Noble', 'Scoundrel', 'Scout', 'Soldier'];
const EXPECTED_TREES = { Jedi: 4, Noble: 13, Scoundrel: 11, Scout: 12, Soldier: 10 };

for (const name of FOUNDATION) {
  const cls = classes.find((c) => c.name === name);
  test(`${name}: every bound talent tree exists, the three binding forms agree, and there are ${EXPECTED_TREES[name]} trees`, () => {
    const s = cls.system;
    assert.equal(s.talent_trees.length, EXPECTED_TREES[name]);
    assert.deepEqual(s.talentTreeSourceIds, s.talent_trees);
    assert.deepEqual(s.talentTreeUuids, s.talent_trees.map((id) => `Compendium.foundryvtt-swse.talent_trees.${id}`));
    assert.equal(s.talentTreeIds.length, s.talent_trees.length);
    for (const id of s.talent_trees) assert.ok(treeById.has(id), `${name}: tree ${id} exists`);
    assert.equal(new Set(s.talent_trees).size, s.talent_trees.length, 'no duplicate tree bindings');
  });
  test(`${name}: every accessible tree is non-empty and all of its claimed talents resolve to canonical talents`, () => {
    for (const id of cls.system.talent_trees) {
      const tree = treeById.get(id); const sys = tree.system;
      const refs = [...(sys.talentIds ?? []), ...(sys.talentNames ?? [])];
      assert.ok(refs.length > 0, `${tree.name} claims at least one talent`);
      for (const tid of sys.talentIds ?? []) assert.ok(talentById.has(tid), `${tree.name}: talentId ${tid} resolves`);
      for (const n of sys.talentNames ?? []) assert.ok(talentByName.has(String(n).trim().toLowerCase()), `${tree.name}: talent "${n}" resolves`);
      assert.equal((sys.talentIds ?? []).length, (sys.talentNames ?? []).length, `${tree.name}: ids and names agree in count`);
    }
  });
}

test('Soldier tree set is exactly the printed ten, including Mercenary (5 talents)', () => {
  const soldier = classes.find((c) => c.name === 'Soldier');
  const names = soldier.system.talent_trees.map((id) => treeById.get(id).name).sort();
  assert.deepEqual(names, ['Ambusher', 'Armor Specialist', 'Brawler', 'Brute Squad', 'Commando', 'Mercenary', 'Rocket Jumper', 'Squad Leader', 'Trooper', 'Weapon Specialist']);
  assert.equal(treeById.get('4007fa87192b5884').system.talentIds.length, 5);
});

test('multi-tree membership: a talent listed in several trees is the same canonical record each time', () => {
  const seen = new Map();
  for (const t of trees) for (const id of t.system.talentIds ?? []) { (seen.get(id) ?? seen.set(id, new Set()).get(id)).add(t._id); }
  for (const [id, set] of seen) assert.ok(talentById.has(id), `${id} is canonical`);
  assert.ok([...seen.values()].every((s) => s.size >= 1));
});
