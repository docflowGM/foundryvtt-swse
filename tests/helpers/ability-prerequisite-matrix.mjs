export const CASES = [];
const acts = {
  canon: { system: { attributes: { str: { total: 14 }, dex: { base: 10, racial: 2, misc: 1 }, con: { score: 8 } }, abilities: { str: { total: 9 }, wis: { value: 13 }, cha: 12 } } },
  legacyOnly: { system: { abilities: { str: { base: 10, racial: 2 }, int: 15, wis: { total: 11 } } } },
  droid: { type: 'droid', system: { attributes: { con: { total: 12 } }, abilities: {} } },
  droidNoCon: { type: 'droid', system: { abilities: { str: { total: 12 } } } },
  empty: { system: {} },
};
const prereqs = [
  { ability: 'str', minimum: 13 }, { attribute: 'Dexterity', min: 14 }, { abilityKey: 'wis', value: 12 }, { key: 'int', score: 15 }, { name: 'charisma', required: 12 },
  { ability: 'con', minimum: 10 }, { ability: 'cha' }, { ability: 'bogus', minimum: 5 }, {}, { ability: 'str', minimum: 'x' },
];
const pendings = [{}, { attributes: { increases: { str: 2 } } }, { abilityIncreases: { dex: 1 } }, { selectedAttributes: { increases: { wis: 1 } } }];
for (const [an, a] of Object.entries(acts)) for (const [pi, p] of prereqs.entries()) for (const [pn, pe] of pendings.entries()) for (const fb of [10, 13]) CASES.push({ an, a, pi, p, pn, pe, fb });
