import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Regression coverage for six Category C sites from
// docs/audits/ability-schema-authority-migration-phase3-ledger.md:
// scripts/skills/skill-uses.js read actor.system.abilities?.con/int?.mod
// and .total directly, with no fallback to the canonical
// system.attributes/system.derived.attributes data at all (unlike the
// combat/rolls sites, which at least checked derived data first). Six
// gameplay-affecting skill-use special mechanics were affected: a target's
// Intelligence-based DC, Endurance/Constitution-based hold-breath and
// rounds-held math (twice), and Constitution-based healing math (twice
// more, plus a getConScore() helper).
//
// The fix routes all six through SchemaAdapters.getAbilityMod()/
// getAbilityScore() (already regression-tested directly in
// tests/schema-adapters-ability-authority.test.mjs and
// tests/ability-modifier-authority.test.mjs against Gar'ee's real actor
// data), rather than duplicating that coverage here. This is a source-
// contract check confirming the six call sites were actually changed to
// use the canonical accessor and no longer read the raw legacy path
// directly -- scripts/skills/skill-uses.js pulls in
// CapabilityRegistry/RollEngine/SWSEChat and is too heavy to import live
// under plain Node (same rationale as the source-contract checks in
// tests/skill-roll-dialog-base-authority.test.mjs for similarly heavy
// production files).

// Skill Engine cutover stage 6: scripts/skills/skill-uses.js was never imported at runtime and is retired. Its six call sites left with it;
// every application it implemented is accounted for in docs/audits/skill-engine-skill-data-ledger.md (pack record, virtual use, or gap).
// This guard now holds the retirement: the module must not come back as a second, unreviewed skill-application implementation.
import { existsSync } from 'node:fs';
assert.equal(existsSync(new URL('../scripts/skills/skill-uses.js', import.meta.url)), false, 'skill-uses.js stays retired');
const index = await readFile(new URL('../index.js', import.meta.url), 'utf8');
assert.doesNotMatch(index, /skills\/skill-uses\.js/, 'index.js must not import the retired module');

console.log('skill-uses.js retirement guard passed.');
