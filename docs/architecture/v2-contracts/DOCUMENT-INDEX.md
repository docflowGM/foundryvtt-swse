# Document index and status (V2 realignment, PKG-H2)

Documentation consolidation findings (F-ACT-014, F-FEA-014, F-FRC-012, F-GAL-009, F-GOV-007, F-MEN-014, F-TAL-013, F-X-003) are resolved by **status notes and links, never deletion**:
certification, acceptance and review-log documents hold verdicts and deferred tasks. Each indexed document carries a status banner pointing at its authoritative contract;
where a document disagrees with a v2 contract or a `DECISIONS.md` ruling, the contract/ruling governs. Constitutional documents (`ARCHITECTURE.md`, `ENGINE-ARCHITECTURE.md`,
`progression-architecture.md`) remain readable but should reference Level-A invariant IDs rather than restate rules (A-P2); the corrected statements live in `A-global-invariants.md`.

| Document | Status | Authoritative contract |
|---|---|---|
| `docs/audits/actor-engine-extraction-plan.md` | LIVE PLAN (unfinished tasks; do not delete) | B-ACT-actor-core.md + docs/audits/architecture-census/actor-engine-classification.md |
| `docs/audits/actor-engine-responsibility-audit.md` | HISTORICAL EVIDENCE | B-ACT-actor-core.md |
| `docs/audits/v2-phase-3-derived-performance.md` | HISTORICAL EVIDENCE | B-ACT-actor-core.md |
| `docs/audits/v2-derived-panel-cache-coherency.md` | HISTORICAL EVIDENCE | B-ACT-actor-core.md |
| `docs/audits/combat-feat-runtime-architecture.md` | HISTORICAL EVIDENCE (runtime homes may be unregistered) | B-FEA-feats.md, B-CMB-combat.md |
| `docs/audits/feat-pack-registration-audit.md` | HISTORICAL EVIDENCE | B-FEA-feats.md |
| `docs/audits/class-force-v2-integration-matrix-2026-11-22.md` | CERTIFICATION EVIDENCE (never delete) | B-FRC-force.md |
| `docs/audits/class-force-v2-foundry-v13-acceptance-matrix.md` | ACCEPTANCE EVIDENCE (never delete) | B-FRC-force.md and docs/audits/post-merge-foundry-acceptance-register.md |
| `docs/audits/class-force-v2-live-run-setup-and-evidence.md` | ACCEPTANCE EVIDENCE (never delete) | B-FRC-force.md and docs/audits/post-merge-foundry-acceptance-register.md |
| `docs/architecture/force-power-resolution-v1.md` | DESIGN NOTE | B-FRC-force.md |
| `docs/audits/gm-datapad-ecosystem-redesign.md` | REVIEW LOG (holds verdicts and deferred tasks; never delete) | B-GAL-galactic-profiles.md |
| `docs/governance/PARTIAL_SUBPARTIAL_CONTRACT.md` | UI STANDARD (belongs to ui-shell) | B-UIS-ui-shell.md |
| `docs/governance/ROW_TRANSFORMER_STANDARD.md` | UI STANDARD (belongs to ui-shell) | B-UIS-ui-shell.md |
| `docs/audits/v2-math-integrity-authority-ledger.md` | HISTORICAL EVIDENCE | B-ROL-rolls.md, B-ABL-abilities-effects.md |
| `scripts/governance/PHASE-5A-SUGGESTION-MENTOR-AUDIT.md` | HISTORICAL EVIDENCE | B-MEN-mentor-suggestion.md |
| `docs/audits/talent-phase-3f-identity-contract.md` | CERTIFICATION EVIDENCE (never delete) | B-TAL-talents.md |
| `docs/custom-talent-tree-workbench-phase-0.md` | DESIGN NOTE (A-09 status: workbench is a pending integration; see B-TAL) | B-TAL-talents.md |
| `docs/architecture/ARCHITECTURE.md` | ARCHITECTURAL ENTRY POINT (reconciled 2026-12-09, PR #1193; stale paths CR-01..CR-05 corrected) | docs/architecture/v2-contracts/A-global-invariants.md (Level-A IDs), Level B contracts and DECISIONS.md AD-001..AD-017 |
| `docs/architecture/ENGINE-ARCHITECTURE.md` | CONSTITUTIONAL DOCUMENT - partly stale | docs/architecture/v2-contracts/A-global-invariants.md (Level-A IDs) and DECISIONS.md AD-001..AD-016 |
| `docs/architecture/progression-architecture.md` | CONSTITUTIONAL DOCUMENT - partly stale | B-PRG-progression.md and DECISIONS.md AD-005 |
| `docs/audits/chat-feat-implementation-addendum-2026-07-06.json` | HISTORICAL EVIDENCE (JSON; not annotated in place) | B-FEA-feats.md |
| `docs/architecture/v2-contracts/B-SKL-skills.md` | LEVEL B CONTRACT (section 0 reconciled with the Skill Engine cutover 2026-12-09; rest historical) | itself; cutover record docs/audits/skill-engine-hard-cutover.md |
| `docs/architecture/v2-contracts/B-FEA-feats.md` | LEVEL B CONTRACT (section 0 reconciled 2026-12-09; rest historical) | itself; feat convergence evidence under data/audits/phase-5c-ratchet/ |
| `docs/handoffs/SWSE-V2-COMBAT-FEATS-TALENTS-HANDOFF.md` | WORKSTREAM HANDOFF (remaining Combat + Skills feats; talents if approved) | ARCHITECTURE.md, B-FEA-feats.md, B-TAL-talents.md |
