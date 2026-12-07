/**
 * Target resolution. Provider functions are injected (the runtime supplies Foundry-backed ones), results are stable document ids.
 * Never expands @party into "every actor in the world": `party()` must return only the provider's explicit party members.
 */
const uniqueById = (list) => [...new Map(list.filter(Boolean).map((a) => [a.id, a])).values()];

// @party is owned by the GM party roster (GMPartyRosterService: player-linked characters plus GM include/exclude flags). That owner
// registers its resolver here; until it does, @party refuses rather than guessing from user characters.
let partyRoster = null;
export function registerPartyRosterProvider(fn) { partyRoster = fn; }

export const defaultProviders = () => ({
  selected: () => (globalThis.canvas?.tokens?.controlled ?? []).map((t) => t.actor).filter(Boolean),
  target: () => [...(globalThis.game?.user?.targets ?? [])].map((t) => t.actor).filter(Boolean),
  party: () => (typeof partyRoster === 'function' ? partyRoster() : null),
  scene: () => (globalThis.canvas?.tokens?.placeables ?? []).map((t) => t.actor).filter(Boolean),
  vehicle: () => (globalThis.canvas?.tokens?.controlled ?? []).map((t) => t.actor).filter((a) => a?.type === 'vehicle'),
  player: () => (globalThis.game?.user?.character ? [globalThis.game.user.character] : []),
  byId: (id) => globalThis.game?.actors?.get(id) ?? null,
  byName: (name) => (globalThis.game?.actors ?? []).filter((a) => a.name === name)
});

/** @returns {{ok:true, actors:Array}|{ok:false, message:string}} */
export function resolveTargets(refs, def, providers = defaultProviders()) {
  const spec = def.targets;
  if (spec.multiplicity === 'none') return refs.length ? { ok: false, message: `${def.example}: this command takes no target.` } : { ok: true, actors: [] };
  let actors = [];
  for (const ref of refs) {
    if (ref.kind === 'actor') {
      const matches = providers.byName(ref.value);
      if (!matches.length) return { ok: false, message: `No actor named "${ref.value}".` };
      if (matches.length > 1) return { ok: false, message: `"${ref.value}" is ambiguous (${matches.length} actors); use @selected or @id:<actorId>.` };
      actors.push(matches[0]);
    } else if (ref.kind === 'id') {
      const a = providers.byId(ref.value);
      if (!a) return { ok: false, message: `No actor with id ${ref.value}.` };
      actors.push(a);
    } else {
      const provider = providers[ref.kind];
      let found; try { found = provider ? provider() : []; } catch { found = []; }
      if (ref.kind === 'party' && found == null) return { ok: false, message: '@party: the GM party roster is not available in this session.' };
      found = found ?? [];
      if (!found.length) return { ok: false, message: `@${ref.kind} resolved to no actors${ref.kind === 'selected' || ref.kind === 'scene' || ref.kind === 'vehicle' ? ' (is a scene active and a token controlled?)' : ''}.` };
      actors.push(...found);
    }
  }
  if (!refs.length) {
    if (def.params.some((p) => p.type === 'actor' && p.required)) return { ok: false, message: `${def.example}: a target actor is required.` };
    const fallback = providers.selected();
    actors = fallback.length ? fallback : providers.player();
    if (!actors.length) return { ok: false, message: 'No actor: select a token, assign a character, or name one with @actor:"Name".' };
  }
  actors = uniqueById(actors);
  if (spec.multiplicity === 'one' && actors.length > 1) return { ok: false, message: `${def.example}: exactly one actor is allowed, but ${actors.length} were resolved.` };
  return { ok: true, actors };
}
