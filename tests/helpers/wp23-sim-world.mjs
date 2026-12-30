// Offline simulation of independent Foundry clients for the WP-23 slot chain (NOT Foundry; it ASSUMES the behavior listed here):
//  1. create-with-explicit-id is arbitrated by the SERVER: exactly one creator wins, later creators are refused (this is PX-1, unproven live);
//  2. an actor update is last-write-wins at the server, with no compare-and-set;
//  3. every client reads from its OWN local copy, which lags the server (stale reads are real);
//  4. a client's own writes are visible to itself immediately.
export function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

export function makeWorld({ seed = 1, maxDelay = 3, actors = { A: { credits: 600, xp: 0 } }, brokenServer = false } = {}) {
  const rnd = mulberry32(seed);
  const delay = () => new Promise((r) => setTimeout(r, Math.floor(rnd() * maxDelay)));
  const server = { docs: new Map(), actors: {} };
  for (const [id, a] of Object.entries(actors)) server.actors[id] = { credits: a.credits ?? 0, xp: a.xp ?? 0, seq: { credits: 0, xp: 0 } };
  const clients = [];
  const broadcastDoc = (id, rec, except) => { for (const c of clients) if (c !== except) delay().then(() => c.docCache.set(id, clone(rec))); };
  const broadcastActor = (actorId, except) => { for (const c of clients) if (c !== except) delay().then(() => { c.actorCache[actorId] = clone(server.actors[actorId]); }); };

  function client(name) {
    const c = { name, docCache: new Map(), actorCache: clone(server.actors), log: [], hooks: {} };
    c.docs = {
      async create(id, rec) {
        await delay();
        if (server.docs.has(id) && !brokenServer) { c.docCache.set(id, clone(server.docs.get(id))); return { created: false }; }
        server.docs.set(id, clone(rec)); c.docCache.set(id, clone(rec)); broadcastDoc(id, rec, c); return { created: true };
      },
      async read(id) { return clone(c.docCache.get(id) ?? null); },
      async update(id, rec) { await delay(); server.docs.set(id, clone(rec)); c.docCache.set(id, clone(rec)); broadcastDoc(id, rec, c); },
      async remove(id) { server.docs.delete(id); c.docCache.delete(id); }
    };
    c.port = (actorId, pool) => ({
      async read() { const a = c.actorCache[actorId]; return { seq: a.seq[pool], balance: a[pool] }; },
      async apply(slot, fence) {
        const a = c.actorCache[actorId];
        if (a.seq[pool] >= slot.n) return false;           // the same guard the Foundry port has: it reads its OWN (possibly stale) copy
        if (c.hooks.beforeApply) await c.hooks.beforeApply(slot);
        await delay();
        if (fence && !(await fence())) return false;         // fence re-checked immediately before the write
        server.actors[actorId][pool] = slot.after; server.actors[actorId].seq[pool] = slot.n; // last write wins at the server
        c.actorCache[actorId] = clone(server.actors[actorId]); broadcastActor(actorId, c);
        return true;
      }
    });
    c.ctx = (extra = {}) => ({ docs: c.docs, port: c.port, fence: async () => true, now: () => Date.now(), sleep: () => delay(), ...extra });
    clients.push(c);
    return c;
  }
  const settle = () => new Promise((r) => setTimeout(r, maxDelay * 4 + 20));
  return { server, client, settle, rnd, delay };
}
