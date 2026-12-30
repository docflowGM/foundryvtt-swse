// In-memory actor + fake ActorEngine for Character Reset tests. Failure injection counts every mutation call.
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const setDeep = (obj, path, value) => {
  const parts = path.split('.'); const leaf = parts.pop();
  let o = obj;
  for (const p of parts) { if (o[p] == null || typeof o[p] !== 'object') o[p] = {}; o = o[p]; }
  if (leaf.startsWith('-=')) delete o[leaf.slice(2)]; else o[leaf] = clone(value);
};

export const MODEL = { system: { skills: { acr: { trained: false, misc: 0 }, ste: { trained: false, misc: 0 } }, attributes: { str: { base: 10 } }, abilities: { str: { base: 10 } }, progression: { done: false } } };

export function makeActor() {
  const actor = {
    id: 'A1', type: 'character', name: 'Keeper', img: 'portrait.png', folder: 'F1',
    ownership: { default: 0, u1: 3 }, prototypeToken: { name: 'Keeper' },
    _source: {
      system: {
        level: 3, race: 'human', class: 'Jedi', classes: [{ name: 'Jedi', level: 3 }], credits: 777, xp: { value: 900 },
        hp: { value: 20, max: 30 }, forcePoints: { value: 2, max: 5 }, languages: ['Basic'], languageIds: ['l1'],
        progression: { done: true, picks: ['a', 'b'] },
        skills: { acr: { trained: true, misc: 2 }, ste: { trained: false, misc: 0 } },
        attributes: { str: { base: 14 } }, abilities: { str: { base: 14 } }, biography: 'unrelated'
      },
      flags: { 'foundryvtt-swse': { chargenComplete: true, grants: { a: 1 } }, other: { x: 1 } }
    },
    _items: new Map(),
    get system() { return this._source.system; },
    get flags() { return this._source.flags; },
    get items() { return [...this._items.values()]; }
  };
  const mk = (id, type, name, extra = {}) => { const data = { _id: id, type, name, system: { qty: 1, ...extra } }; actor._items.set(id, { id, type, name, toObject: () => clone(data), data }); };
  mk('i1', 'feat', 'Force Sensitivity'); mk('i2', 'force-power', 'Surge', { locked: true }); mk('i3', 'weapon', 'Blaster'); mk('i4', 'talent', 'Block');
  return actor;
}

/** engine with a mutation counter. failAt: 1-based call index to fail; failFrom: fail that call and all later ones. */
export function makeEngine(actor, { failAt = null, failFrom = null, veto = null, onCall = null } = {}) {
  const log = []; let n = 0;
  const tick = async (name) => {
    n += 1; log.push(name);
    if (onCall) await onCall(n, name);
    if ((failAt && n === failAt) || (failFrom && n >= failFrom)) throw new Error(`injected failure at call ${n} (${name})`);
  };
  const engine = {
    log, get calls() { return n; },
    async updateActorFlags(a, scope, key, value) { await tick('flag-set'); a._source.flags[scope] ??= {}; a._source.flags[scope][key] = clone(value); },
    async unsetActorFlag(a, scope, key) { await tick('flag-unset'); delete a._source.flags[scope]?.[key]; },
    async deleteEmbeddedDocuments(a, kind, ids) {
      await tick(`delete:${ids.join(',')}`);
      for (const id of ids) { if (veto && veto(a, a._items.get(id))) continue; a._items.delete(id); }
    },
    async createEmbeddedDocuments(a, kind, data) {
      await tick(`create:${data.map((d) => d._id).join(',')}`);
      for (const d of data) { if (a._items.has(d._id)) throw new Error('duplicate id'); a._items.set(d._id, { id: d._id, type: d.type, name: d.name, toObject: () => clone(d), data: clone(d) }); }
    },
    async updateActor(a, flat) { await tick('update'); for (const [k, v] of Object.entries(flat)) setDeep(a._source, k, v); },
    async recomputeHP(a) { await tick('hp'); a._source.system.hp.max = a._source.system.hp.max ?? 1; }
  };
  return engine;
}

export const OWNER = { id: 'u1', isGM: false };
export const GM = { id: 'gm', isGM: true };
export const STRANGER = { id: 'u9', isGM: false };
export const deps = (engine, extra = {}) => ({
  engine, isEnabled: () => true, getModel: () => MODEL, newId: (() => { let i = 0; return () => `op${++i}`; })(), now: () => 1,
  canManage: (actor, user) => !!(user?.isGM || user?.id === 'u1'), canRecover: (actor, user) => user?.isGM === true, ...extra
});
export const snapshotAll = (actor) => clone({ src: actor._source, items: actor.items.map((i) => i.toObject()), name: actor.name, img: actor.img, ownership: actor.ownership, folder: actor.folder, proto: actor.prototypeToken });
