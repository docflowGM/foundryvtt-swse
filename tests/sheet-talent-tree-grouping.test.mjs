// Sheet talent grouping (live shakedown: Knack appeared without its tree). Owned talents are grouped by CANONICAL tree membership,
// resolved from the certified source identity through TalentTreeDB (multi-tree aware). The embedded tree name is used only for custom
// content; a talent with neither is reported unresolved, never guessed into "General". Real TalentTreeDB built from the shipped packs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { loadRuntime, sourceLinked } from '../tools/census-talent-prerequisite-identity.mjs';

const nd = (p) => fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const talents = nd('packs/talents.db'); const trees = nd('packs/talent_trees.db'); const classes = nd('packs/classes.db');
const { restore } = await loadRuntime(talents, trees);
const { TalentTreeDB } = await import('/systems/foundryvtt-swse/scripts/data/talent-tree-db.js');
await TalentTreeDB.build();
restore();
const { resolveTalentTreeMembership, talentTreeClassOwners } = await import('/systems/foundryvtt-swse/scripts/sheets/v2/context/PanelContextBuilder.js');
const talent = (name) => { const d = talents.find((t) => t.name === name); assert.ok(d, name); return d; };

test('Knack (source-linked) resolves to its canonical tree Fortune; Fortune is a Scoundrel talent tree', () => {
  assert.equal(TalentTreeDB.isBuilt, true);
  const m = resolveTalentTreeMembership(sourceLinked(talent('Knack')));
  assert.equal(m.tree, 'Fortune'); assert.equal(m.treeResolution, 'canonical');
  const scoundrel = classes.find((c) => c.name === 'Scoundrel');
  const owners = talentTreeClassOwners([{ type: 'class', name: 'Scoundrel', system: scoundrel.system }]);
  assert.deepEqual(owners.get(m.treeSourceId), ['Scoundrel']);
  // Yarek's exported Knack: an embedded item with a fresh id, flags.core.sourceId, and an empty system.tree.
  const yarekKnack = { _id: 'NsbuEmbedded01ab', name: 'Knack', type: 'talent', flags: { core: { sourceId: 'Compendium.foundryvtt-swse.talents.Item.ac6baadb9d65ff7f' } }, system: { tree: '' } };
  assert.equal(resolveTalentTreeMembership(yarekKnack).tree, 'Fortune');
});

test('several canonical talents from different trees resolve to their own trees', () => {
  for (const name of ['Gambler', 'Fool\'s Luck', 'Lucky Shot']) assert.equal(resolveTalentTreeMembership(sourceLinked(talent(name))).tree, 'Fortune', name);
  const sample = trees.filter((t) => (t.system?.talentIds ?? []).length).slice(0, 25);
  let checked = 0;
  for (const tree of sample) {
    const id = tree.system.talentIds[0];
    const doc = talents.find((t) => t._id === id);
    if (!doc) continue;
    const m = resolveTalentTreeMembership(sourceLinked(doc));
    assert.equal(m.treeResolution, 'canonical', doc.name);
    assert.ok([m.tree, ...m.alsoInTrees].includes(tree.name), `${doc.name} lists ${tree.name}`);
    checked += 1;
  }
  assert.ok(checked >= 20);
});

test('multi-tree membership is respected: the embedded tree picks the container and the others are listed', () => {
  // No shipped talent is certified in two trees today; exercise the contract with a controlled membership answer.
  const knack = talent('Knack');
  const fortune = trees.find((t) => t.name === 'Fortune'); const other = trees.find((t) => t.name !== 'Fortune' && TalentTreeDB.bySourceId?.(t._id));
  const ids = [TalentTreeDB.bySourceId(fortune._id).id, TalentTreeDB.bySourceId(other._id).id];
  const orig = TalentTreeDB.getTreeIdsForTalentId;
  TalentTreeDB.getTreeIdsForTalentId = (id) => (id === knack._id ? ids : orig.call(TalentTreeDB, id));
  try {
    const linked = sourceLinked(knack); linked.system = { ...linked.system, tree: other.name };
    const m = resolveTalentTreeMembership(linked);
    assert.equal(m.tree, other.name); assert.deepEqual(m.alsoInTrees, ['Fortune']);
    const plain = resolveTalentTreeMembership(sourceLinked(knack));
    assert.equal(plain.alsoInTrees.length, 1, 'without an embedded preference one tree is the container and the other is listed');
  } finally { TalentTreeDB.getTreeIdsForTalentId = orig; }
});

test('custom talents keep their embedded tree; an unidentifiable talent is reported, not filed under General', () => {
  assert.deepEqual(resolveTalentTreeMembership({ name: 'Homebrew Trick', type: 'talent', system: { tree: 'Smuggler Lore' } }).tree, 'Smuggler Lore');
  const none = resolveTalentTreeMembership({ name: 'Mystery', type: 'talent', system: {} });
  assert.equal(none.treeResolution, 'unresolved'); assert.notEqual(none.tree, 'General');
  assert.equal(resolveTalentTreeMembership({ name: 'Old', type: 'talent', system: { tree: 'General' } }).treeResolution, 'unresolved');
});
