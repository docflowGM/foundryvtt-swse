/**
 * Census scope classification (shared by build-census.mjs and its regression test).
 *
 * 'test' | 'tool' | 'runtime'. Everything not matched is runtime.
 *
 * Archived audit tooling: the Core 26 gate builders under docs/audits/core26-npc-reconstruction/gate<N>/tools/
 * are immutable reproducibility evidence copied verbatim between gates (gate08/gate09 carry byte-identical
 * stage_core26_canonical_inventory.mjs). They are never imported by production runtime, so they are 'tool'
 * scope. This is a precise predicate, NOT a docs/** exemption; the files stay in the all-scope clone inventory.
 */
export const ARCHIVED_AUDIT_TOOLING = /^docs\/audits\/core26-npc-reconstruction\/gate\d+\/tools\//;

export const scopeOf = (p) =>
  /^(tests)\//.test(p) ? 'test'
    : (/^(tools|scripts\/dev|scripts\/build|build|helpers)\//.test(p) || ARCHIVED_AUDIT_TOOLING.test(p)) ? 'tool'
      : 'runtime';

/** A clone group counts toward the runtime ratchet iff at least one site is runtime scope. */
export const countRuntimeCloneGroups = (clones) => clones.filter((c) => c.sites.some((s) => scopeOf(s.path) === 'runtime')).length;
