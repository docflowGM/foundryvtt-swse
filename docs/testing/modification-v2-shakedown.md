# Full Modification Shakedown Mode

GM-only testing access to every installable Modification V2 definition. It certifies nothing and is off by default.

**Turn it on:** Game Settings → Configure Settings → System → *Modification V2: Full Shakedown Mode (GM testing)*. Use a disposable or backed-up world.

**Test one modification**
1. Open a weapon, armor or gear item in the Workbench → Modifications. Search by name, effect or book, or filter by status.
2. Choose *Test install…*. Published values are shown. Every value the rules data does not establish is an empty field that you must fill; an empty field is refused, never treated as zero.
3. Confirm the host, enter the check result (or roll) and install. Credits are charged through the TransactionEngine.
4. Close and reopen the item, or reload the world: the instance, its slots and its test rulings remain.
5. Try the effect, then remove it. A failed ordinary removal deactivates it and it keeps its slot.

**Status**
- *Working*: every certified operation is applied by a live consumer.
- *Partially working*: some operations are applied.
- *Not implemented*: installing it records a test instance only.

The status comes from the same table the consumers use (`implementationStatus` in `modification-effects.js`). Per-definition offline results: `data/audits/modification-v2-shakedown-status.json`. Turning the mode off stops the effects of shakedown installs; the instances stay and can still be removed.
