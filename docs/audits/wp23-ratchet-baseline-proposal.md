# WP-23: architecture-ratchet baseline change (APPROVED by Doc 2026-12-30: 144 to 150, exactly six journal writes)

**Status: approved and applied in PR #1314 (baseline aggregate 144 to 150; `slot-chain.js` 6). Enforced by `tests/wp23-journal-write-allowlist.test.mjs`, which fails on a seventh site, any other file using the allowance, or any actor-state write in the settlement code.** Original context: the ratchet (`tools/architecture-census/check-architecture.mjs`, baseline `data/audits/architecture-census/implementation/ratchet-baseline.json`) currently fails PR #1314 on P-A02 (direct document writes). No code was renamed to avoid the detector.

## What the detector sees
The P-A02 probe counts `create/update/delete/...` calls whose receiver *name* looks document-like (`docs`, `doc`). In WP-23 these are the settlement chain's writes to its own **world JournalEntry** records (operation claims and immutable slots). They never touch actor or owned-item data; actor changes go through `ActorEngine.applyMutationPlan` (zero direct actor writes in the settlement code).

## Is there a sanctioned route? Partly.
- `scripts/core/document-api-v13.js` `patchDocument()` is the facade for unowned/world documents ("direct update", `A-02` contract exception: world documents not owned by an actor, with an inline comment). **Used now:** the adapter's record update goes through it, which removes one of the seven sites (adapters 1 to 0).
- There is **no** facade for creating a world JournalEntry with a caller-chosen id and refusing duplicates, and no facade is appropriate: create-if-absent with a deterministic id IS the exactly-once primitive (PX-1). Wrapping it in a generic facade would add a second authority without removing the write.
- The remaining six sites are calls on an **injected storage port** inside the pure chain core (`slot-chain.js`): `docs.create` x4 (operation claim, slot, two self-test probe writes), `docs.update` x2 (operation record SETTLED/REJECTED). The Foundry implementation of that port is `foundry-adapters.js`, which is where the actual world-document write happens.

## Exact proposed baseline change
| File | Sites | Lines (current head) | Why a world-document write |
|---|---|---|---|
| `scripts/engine/store/settlement/slot-chain.js` | 6 | operation claim create, slot create, record update (REJECTED), record update (SETTLED), two uniqueness-probe creates | These are the settlement ledger itself: immutable slot documents and one operation record per id, the only cross-client exactly-once mechanism Foundry allows (no compare-and-set). |
| `scripts/engine/store/settlement/foundry-adapters.js` | 0 after this change (was 1) | record update now via `patchDocument` | n/a |

Aggregate `runtimeDirectDocumentWriteSites`: 144 to 150 (+6). Per-file P-A02: slot-chain.js 0 to 6.

## Why the exception cannot cover actor or item writes
- The ledger lives in world JournalEntry documents with ownership NONE; actor and item mutations in WP-23 are only `ActorEngine.applyMutationPlan` (source `TransactionEngine.settlementChain`), which the ratchet does not count.
- A baseline entry is per file, and slot-chain.js is a pure module with no Foundry globals: it cannot reach an actor or item except through the injected `port`, which is the ActorEngine-backed adapter.
- A reviewer can confirm: `grep -nE "actor\.(update|setFlag)|item\.update|createEmbeddedDocuments" scripts/engine/store/settlement/` returns nothing.

## Not proposed
Renaming methods or receivers to dodge the detector (rejected: it hides real world writes from the ratchet). Applying `--adopt-new` or `--lower` without Doc's approval.

## Approved inventory (all six are world JournalEntry records owned by the settlement authority; none touches credits, XP, entitlements or any ActorEngine-owned state)
| # | Site (`slot-chain.js`) | Call | Document | Purpose |
|---|---|---|---|---|
| 1 | operation claim | create | settlement operation record | durable operation identity; one per operation id |
| 2 | slot create | create | immutable slot | the exactly-once claim of chain position n (duplicate id refused by the server, PX-1) |
| 3 | operation REJECTED | update | operation record | records a refused SET or overdraw |
| 4 | operation SETTLED | update | operation record | written only after a fresh read shows the actor cache reached the slot |
| 5 | probe create #1 | create | permanent self-test probe record (fixed id, never deleted) | gate self-test |
| 6 | probe create #2 | create | self-test probe | the duplicate that must be refused |

**No delete exists.** The self-test uses ONE permanent probe record with a fixed id (`docId('selftest-probe')`) and never deletes it; deleting would be a seventh write. The first create of a run may succeed (first ever run) or be refused (record present); the second create must be explicitly refused, otherwise the gate fails closed. `tests/wp23-journal-write-allowlist.test.mjs` fails on any delete operation anywhere in the settlement code. Actor credits and XP change only through `ActorEngine.applyMutationPlan`.
