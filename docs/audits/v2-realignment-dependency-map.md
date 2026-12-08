# V2 Realignment — Dependency Map (DRAFT, planning only)

Generated. Edges mean "must precede".

```mermaid
graph LR
  PKG_A1 --> PKG_D1
  PKG_C1 --> PKG_D1
  PKG_D1 --> PKG_D2
  PKG_B1 --> PKG_D2
  PKG_A1 --> PKG_B1
  PKG_B1 --> PKG_B2
  PKG_C1 --> PKG_E1
  PKG_D1 --> PKG_E1
  PKG_E4 --> PKG_E1
  PKG_C2 --> PKG_E2
  PKG_E4 --> PKG_E3
  PKG_C1 --> PKG_F2
  PKG_A1 --> PKG_F4
  PKG_F2 --> PKG_F4
  PKG_A1 --> PKG_A2
  PKG_C2 --> PKG_G1
  PKG_B2 --> PKG_G1
  PKG_A1 --> PKG_H1
  PKG_E1 --> PKG_H1
  PKG_E2 --> PKG_H1
  PKG_F2 --> PKG_H1
  PKG_F4 --> PKG_H1
  PKG_E1 --> PKG_H5
  PKG_E2 --> PKG_H5
  PKG_H3 --> PKG_H5
```

## Independent (no predecessors)
PKG-A1, PKG-C1, PKG-C2, PKG-E4, PKG-F1, PKG-F3, PKG-H2, PKG-H3, PKG-H4

## Longest chain
PKG-A1 -> PKG-B1 -> PKG-B2 -> PKG-G1

## Gates still open
- P-1 (PENDING-DESIGN-REVIEW): Party Fund wallet schema (design review) — unlocks PKG-B1 (wallet part), PKG-B2 (F-VEH-006)
- P-3 (PENDING): Do Holonet invites support credit wagers? — unlocks F-GAM-001
- P-4 (PENDING): Who may trigger atomic species replacement — unlocks F-SPC-002

