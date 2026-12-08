// A-P1 layer model (adopted by owner ruling D-21). Single authority for the dependency-direction ratchet and the generated dependency matrix.
// Layers: 0 foundational services/registries -> 1 actor core/abilities/rolls -> 2 mechanical domains -> 3 orchestrators -> 4 presentation; 5 = composition/compat edge.
// An edge from a lower layer to a higher one is an UPWARD edge and is ratcheted (limits only go down; see check-architecture.mjs).
export const LAYERS = {
  infrastructure: 0, 'settings-config': 0, 'data-registries': 0, chat: 0, governance: 0,
  'actor-core': 1, 'abilities-effects': 1, rolls: 1,
  classes: 2, species: 2, skills: 2, feats: 2, talents: 2, force: 2, combat: 2, equipment: 2, customization: 2, 'store-economy': 2, vehicles: 2, droids: 2, 'npc-followers': 2, houserules: 2,
  progression: 3, 'mentor-suggestion': 3, 'galactic-profiles': 3, holonet: 3, games: 3,
  'ui-shell': 4, migration: 5, 'compat-patches': 5,
};

/**
 * Declared, justified upward exceptions. Each entry excludes one domain pair from the ratchet count and must carry a reason.
 * Empty on adoption: the measured baseline is the debt, not an exemption.
 */
export const DECLARED_EXCEPTIONS = [
  // { from: 'domain-a', to: 'domain-b', reason: 'why this upward dependency is the composition root / a justified peer' },
];

export function upwardPairs(domainEdges) {
  const exempt = new Set(DECLARED_EXCEPTIONS.map(e => `${e.from} -> ${e.to}`));
  const out = {};
  for (const [k, n] of Object.entries(domainEdges)) {
    const [a, b] = k.split(' -> ');
    const la = LAYERS[a], lb = LAYERS[b];
    if (la === undefined || lb === undefined || exempt.has(k)) continue;
    if (lb > la) out[k] = n;
  }
  return out;
}
