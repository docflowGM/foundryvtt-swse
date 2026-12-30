# WP-23: proposed architecture-ratchet baseline change (PROPOSAL, needs Doc's approval)

**Status: not applied.** The ratchet (`tools/architecture-census/check-architecture.mjs`, baseline `data/audits/architecture-census/implementation/ratchet-baseline.json`) currently fails PR #1314 on P-A02 (direct document writes). No limit has been changed, and no code was renamed to avoid the detector.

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
