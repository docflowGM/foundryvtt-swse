/**
 * Actor Directory Integration
 * Adds the GM NPC creation buttons to the Actor Directory header (character launchers live in actor-sidebar-controls.js)
 * Safe V13 pattern - no sidebar or layout contamination
 */

import { HooksRegistry } from "/systems/foundryvtt-swse/scripts/infrastructure/hooks/hooks-registry.js";
import { launchNewProgression } from "/systems/foundryvtt-swse/scripts/apps/progression-framework/progression-entry.js";

/**
 * Add character creation buttons to Actor Directory header
 * @param {ActorDirectory} app - The directory application
 * @param {HTMLElement} html - The rendered HTML
 * @param {Object} data - Context data
 */
function handleRenderActorDirectory(app, html, data) {
  // Prevent duplicate buttons on re-renders
  if (html.querySelector('.swse-directory-buttons')) {
    return;
  }

  // Find the directory header
  const header = html.querySelector('.directory-header');
  if (!header) {
    return;
  }

  // Create container for buttons
  const container = document.createElement('div');
  container.classList.add('swse-directory-buttons');

  // Chargen and Galactic Profile launchers are NOT drawn here: actor-sidebar-controls.js already provides them
  // (swse-chargen, swse-templates) through the same launchNewProgression entry. This header adds only the GM NPC lanes.

  // GM-only: nonheroic NPCs (the 8 nonheroic profiles). The creation LANE (NPC + nonheroic subtype) is established
  // BEFORE the picker opens, so only nonheroic profiles are offered. Beast profiles stay blocked (GP-RD-010), so no beast lane.
  const nonheroicBtn = game.user?.isGM ? document.createElement('button') : null;
  if (nonheroicBtn) {
    nonheroicBtn.classList.add('swse-template-chargen-btn');
    nonheroicBtn.type = 'button';
    nonheroicBtn.innerHTML = '<i class="fa-solid fa-user-group"></i> Create Nonheroic From Profile';
    nonheroicBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      launchNewProgression({ actorType: 'npc', subtype: 'nonheroic', profilePicker: true }).catch(err => {
        ui?.notifications?.error?.(`Failed to open nonheroic profile creation: ${err.message}`);
      });
    });
  }

  // Append buttons to container
  if (nonheroicBtn) container.appendChild(nonheroicBtn);

  // GM-only NPC creation through the canonical progression shell. The track is
  // chosen explicitly here (no inferred default), so the new NPC's identity is
  // established from creation data.
  if (game.user?.isGM) {
    for (const [track, label, icon] of [['heroic', 'Heroic NPC', 'fa-user-shield'], ['nonheroic', 'Nonheroic NPC', 'fa-user']]) {
      const npcBtn = document.createElement('button');
      npcBtn.classList.add('swse-npc-chargen-btn', `swse-npc-chargen-btn--${track}`);
      npcBtn.type = 'button';
      npcBtn.innerHTML = `<i class="fa-solid ${icon}"></i> ${label}`;
      npcBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await launchNewProgression({ actorType: 'npc', subtype: track, source: `actor-directory.npc-${track}` });
      });
      container.appendChild(npcBtn);
    }
  }

  // Players get no buttons from this header; do not draw an empty container.
  if (!container.children.length) return;
  header.appendChild(container);
}

/**
 * Register directory hooks
 */
export function registerDirectoryHooks() {
  // Registered once by registerUIHooks (init-hooks); HooksRegistry de-duplicates by id.
  HooksRegistry.register('renderActorDirectory', handleRenderActorDirectory, {
    id: 'swse-actor-directory-creation-buttons',
    priority: 0,
    description: 'Add GM NPC creation buttons (Heroic, Nonheroic, Nonheroic from profile) to the Actor Directory header.',
    category: 'ui'
  });
}
