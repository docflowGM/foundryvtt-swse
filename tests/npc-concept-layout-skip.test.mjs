import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// NPC / follower frame contract (supersedes the Phase 3B "skip conceptLayout for NPCs" guard).
//
// History: NPCs used to render a separate NPC layout, so the ~2,000-line conceptLayout builder was skipped for them (a provably unused
// output). Owner direction 2026-12-30: NPC and follower sheets look like the character sheet and differ only in behaviour and in what
// they show. They now render through the SAME frame (header, tab bar, sidebar, tabs) as characters and droids, so conceptLayout is
// built for them like every other actor and the skip must not come back. What stays NPC-specific is asserted below.

const rd = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const characterSheet = await rd('scripts/sheets/v2/character-like-sheet.js');
const npcActorSheet = await rd('scripts/sheets/v2/npc-actor-sheet.js');
const rootTemplate = await rd('templates/actors/character/v2-concept/character-sheet.hbs');
const headerBlock = await rd('templates/actors/character/v2-concept/partials/frame/header-block.hbs');
const resourceStrip = await rd('templates/actors/character/v2-concept/partials/frame/resource-strip.hbs');
const extraTabs = await rd('templates/actors/npc/v2/partials/npc-extra-tabs.hbs');

// 1. conceptLayout is built for every actor, NPCs included (no skip).
assert.doesNotMatch(characterSheet, /const conceptLayout = useNpcConceptSheet \? null/, 'conceptLayout must be built for NPC actors: they render the shared frame');
assert.match(characterSheet, /const conceptLayout = ActorPerfDiagnostics\.time\(/);

// 2. The root template has no separate NPC branch; NPCs reach the shared frame and get the NPC-only tabs appended.
assert.doesNotMatch(rootTemplate, /else if actorSheetMode\.useNpcConceptSheet/, 'no separate NPC root branch');
assert.match(rootTemplate, /\{\{#if actorSheetMode\.useNpcConceptSheet\}\}\s*\{\{> "[^"]*npc-extra-tabs\.hbs"\}\}\s*\{\{\/if\}\}/, 'NPC-only tabs are included only for NPC actors');
assert.doesNotMatch(rootTemplate, /npc-concept-content\.hbs/, 'the old NPC layout is no longer rendered');

// 3. The NPC sheet supplies only display flags and extra tabs (no rules): owner, which gauges apply, Return to Owner.
assert.match(npcActorSheet, /context\.npcFrame = this\._buildNpcFrameContext\(context\)/);
assert.match(npcActorSheet, /hideForcePoints: follower \|\| forcePointsMax <= 0/, 'followers never show Force Points; other NPCs only when they have any (real data is never hidden)');
assert.match(npcActorSheet, /hideDestiny: follower \|\| destinyMax <= 0/);

// 4. Header: owner replaces player; progression/mentor/settings/review/help/reset controls and the XP card are not rendered for NPCs; Store, Refresh, Return to Owner are.
assert.match(headerBlock, /\{\{#if npcFrame\}\}[\s\S]*?<span>Owner<\/span>/);
assert.match(headerBlock, /\{\{#if npcFrame\}\}\s*<button[^>]*data-action="cmd-store"[\s\S]*?data-action="refresh-sheet"[\s\S]*?data-action="open-related-actor" data-actor-id="\{\{npcFrame\.ownerId\}\}"[\s\S]*?Return to Owner[\s\S]*?\{\{else\}\}/);
const npcHeaderBranch = headerBlock.slice(headerBlock.indexOf('{{#if npcFrame}}\n      <button'), headerBlock.indexOf('{{else}}', headerBlock.indexOf('{{#if npcFrame}}\n      <button')));
for (const gone of ['cmd-levelup', 'open-mentor', 'open-settings-app', 'open-progress-review', 'toggle-help-mode', 'request-character-reset']) assert.ok(!npcHeaderBranch.includes(gone), `${gone} is not in the NPC header branch`);
assert.match(resourceStrip, /\{\{#unless npcFrame\}\}\s*<div class="swse-concept-resource-card swse-concept-resource-card--xp">/, 'no XP card for NPCs');
assert.match(resourceStrip, /\{\{#unless npcFrame\.hideForcePoints\}\}/);
assert.match(resourceStrip, /\{\{#unless npcFrame\.hideDestiny\}\}/);

// 5. Everything the old NPC tabs carried that the character tabs lack is preserved in the extra tabs.
for (const marker of ['data-tab="npc-statblock"', 'roll-npc-statblock-attack', 'add-npc-weapon', 'data-npc-statblock-authority', 'npc-owner-panel.hbs', 'npc-play-statblock-panel.hbs', 'data-tab="relationships"', 'data-tab="beast"', 'data-tab="gm"', 'npc-legal-review-panel.hbs']) {
  assert.ok(extraTabs.includes(marker), `npc-extra-tabs.hbs keeps ${marker}`);
}

console.log('npc-concept-layout-skip: all assertions passed');
