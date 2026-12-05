/** Controller for GM Datapad Locations surface. */

import { LocationRegistryService } from '/systems/foundryvtt-swse/scripts/locations/location-registry-service.js';
import { LocationIntelBridgeService } from '/systems/foundryvtt-swse/scripts/ui/shell/gm/LocationIntelBridgeService.js';
import { LocationJobBridgeService } from '/systems/foundryvtt-swse/scripts/ui/shell/gm/LocationJobBridgeService.js';
import { LocationSceneBridgeService } from '/systems/foundryvtt-swse/scripts/ui/shell/gm/LocationSceneBridgeService.js';
import { requestShellRender } from '/systems/foundryvtt-swse/scripts/ui/shell/request-shell-render.js';
import { DossierDragDropService } from '/systems/foundryvtt-swse/scripts/ui/dragdrop/dossier-drag-drop-service.js';
import { FactionRegistryService } from '/systems/foundryvtt-swse/scripts/allies/faction-registry-service.js';
import { SWSELogger } from '/systems/foundryvtt-swse/scripts/utils/logger.js';

function text(formData, key, fallback = '') {
  const out = String(formData.get(key) ?? fallback ?? '').trim();
  return out || fallback;
}

function checked(formData, key) {
  return formData.get(key) === 'on' || formData.get(key) === 'true';
}

function split(value = '') {
  return String(value || '').split(/,|\n/g).map(part => part.trim()).filter(Boolean);
}

function number(value, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function locationPayload(formData) {
  return {
    id: text(formData, 'id'),
    name: text(formData, 'name', 'Unnamed Location'),
    category: text(formData, 'category', 'planetary'),
    type: text(formData, 'type', 'poi'),
    scale: text(formData, 'scale', 'site'),
    parentLocationId: text(formData, 'parentLocationId'),
    currentLocationId: text(formData, 'currentLocationId'),
    region: text(formData, 'region'),
    sector: text(formData, 'sector'),
    system: text(formData, 'system'),
    coordinates: text(formData, 'coordinates'),
    image: text(formData, 'image'),
    tags: split(text(formData, 'tags')),
    revealState: text(formData, 'revealState', 'hidden'),
    knownToPlayers: checked(formData, 'knownToPlayers'),
    activeForParty: checked(formData, 'activeForParty'),
    controllingFactionId: text(formData, 'controllingFactionId'),
    factionIds: split(text(formData, 'factionIds')),
    contactIds: split(text(formData, 'contactIds')),
    npcActorUuids: split(text(formData, 'npcActorUuids')),
    linkedIntelIds: split(text(formData, 'linkedIntelIds')),
    linkedJobIds: split(text(formData, 'linkedJobIds')),
    linkedSceneUuids: split(text(formData, 'linkedSceneUuids')),
    linkedJournalUuid: text(formData, 'linkedJournalUuid'),
    map: {
      sceneUuid: text(formData, 'mapSceneUuid'),
      imagePath: text(formData, 'mapImagePath'),
      defaultGrid: Math.max(0, Math.floor(number(text(formData, 'mapDefaultGrid'), 100))),
      defaultWidth: Math.max(0, Math.floor(number(text(formData, 'mapDefaultWidth'), 0))),
      defaultHeight: Math.max(0, Math.floor(number(text(formData, 'mapDefaultHeight'), 0))),
      defaultPadding: Math.max(0, Math.min(1, number(text(formData, 'mapDefaultPadding'), 0.25))),
      notes: text(formData, 'mapNotes')
    },
    publicSummary: text(formData, 'publicSummary'),
    gmNotes: text(formData, 'gmNotes'),
    hazards: text(formData, 'hazards'),
    rumors: text(formData, 'rumors'),
    commerceNotes: text(formData, 'commerceNotes'),
    travelNotes: text(formData, 'travelNotes')
  };
}

function factPayload(formData) {
  const multiChecks = LocationRegistryService.parseAtlasCheckLines(text(formData, 'factChecksText'));
  const quickCheck = {
    skill: text(formData, 'factSkill', 'knowledgeGalacticLore'),
    dc: Math.max(0, Math.floor(number(text(formData, 'factDc'), 10))),
    label: text(formData, 'factCheckLabel')
  };
  const checks = multiChecks.length ? multiChecks : [quickCheck];
  return {
    // The Add Atlas Fact form never renders a factId field — every
    // interactive submission used to fall through to normalizeFact()'s
    // id: text(record.id || record.factId) || slugify(title) fallback.
    // slugify(title) alone has no per-call disambiguation (unlike
    // normalizeEncounterSeed(), whose fallback is slugify(`${name}-
    // ${index+1}`)), so two different facts named the same thing
    // ("Local Rumor" twice) generated the SAME id and the second save
    // silently overwrote the first as an "edit". Generating a real
    // unique id here for every interactive (no-explicit-id) submission
    // fixes create-vs-edit identity without touching normalizeFact()'s
    // shared fallback — which stays exactly as-is for the static Library
    // seed facts that always supply their own deterministic id anyway
    // (see seedFactToAtlasFact in location-library-seeds.js).
    id: text(formData, 'factId') || foundry.utils.randomID(),
    title: text(formData, 'factTitle', 'New Atlas Fact'),
    teaser: text(formData, 'factTeaser'),
    body: text(formData, 'factBody'),
    category: text(formData, 'factCategory', 'general'),
    revealState: text(formData, 'factRevealState', 'hidden'),
    // No factKnownToPlayers checkbox is rendered on this form. Do NOT
    // supply an explicit boolean here — normalizeFact()'s own bool()
    // helper returns an explicit boolean as-is (bypassing its designed
    // revealState-based fallback: known/active/compromised implies
    // knownToPlayers=true), so a form-created fact with revealState=
    // 'known' used to always be saved with knownToPlayers=false. Omitting
    // the key entirely lets that intended fallback actually apply.
    revealMode: text(formData, 'factRevealMode', 'any'),
    checks,
    onReveal: {
      output: text(formData, 'leadOutput', 'none'),
      createJob: checked(formData, 'leadCreateJob'),
      createIntel: checked(formData, 'leadCreateIntel'),
      jobTitle: text(formData, 'leadJobTitle'),
      jobObjective: text(formData, 'leadJobObjective'),
      jobRewardCredits: Math.max(0, Math.floor(number(text(formData, 'leadRewardCredits'), 0))),
      intelTitle: text(formData, 'leadIntelTitle'),
      revealLocationIds: split(text(formData, 'leadRevealLocationIds')),
      revealFactionIds: split(text(formData, 'leadRevealFactionIds')),
      revealContactIds: split(text(formData, 'leadRevealContactIds'))
    },
    tags: split(text(formData, 'factTags'))
  };
}

function seedPayload(formData) {
  return {
    uuid: text(formData, 'seedUuid'),
    name: text(formData, 'seedName', 'Encounter Seed'),
    category: text(formData, 'seedCategory', 'random'),
    role: text(formData, 'seedRole'),
    quantity: text(formData, 'seedQuantity', '1'),
    notes: text(formData, 'seedNotes'),
    img: text(formData, 'seedImg')
  };
}

function seedIdsFromForm(formData) {
  return Array.from(new Set(formData.getAll('seedIds').map(value => String(value || '').trim()).filter(Boolean)));
}

function importOptionsFromForm(formData) {
  return {
    includeChildren: formData.has('includeChildren'),
    includeAtlasFacts: formData.has('includeAtlasFacts'),
    revealState: text(formData, 'revealState', 'hidden'),
    knownToPlayers: checked(formData, 'knownToPlayers')
  };
}

export class GMLocationsSurfaceController {
  constructor(host) {
    this.host = host;
    this._abort = null;
    this._searchTimer = null;
    this._importInFlight = false;
    this._sceneOperationInFlight = false;
    this._pageElement = null;
  }

  async attach(root) {
    this.destroy();
    this._abort = new AbortController();
    const signal = this._abort.signal;
    const pageElement = root.querySelector('.gm-datapad-locations');
    if (!pageElement) return false;
    if (!this._assertGM('manage Locations')) return false;
    this._pageElement = pageElement;
    this._wireFilters(pageElement, signal);
    this._wireActions(pageElement, signal);
    this._wireForms(pageElement, signal);
    this._wireWizardControls(pageElement, signal);
    DossierDragDropService.bindDragSources(pageElement, { signal });
    this._wireDrops(pageElement, signal);
    return true;
  }

  destroy() {
    this._abort?.abort?.();
    this._abort = null;
    if (this._searchTimer) window.clearTimeout(this._searchTimer);
    this._searchTimer = null;
    this._pageElement = null;
  }

  _wireFilters(pageElement, signal) {
    pageElement.querySelectorAll('[data-location-filter]').forEach((input) => {
      const eventName = input.tagName === 'INPUT' && input.type === 'search' ? 'input' : 'change';
      input.addEventListener(eventName, async (event) => {
        const target = event.currentTarget;
        const key = target.dataset.locationFilter;
        if (!key) return;
        const value = target.type === 'checkbox' ? target.checked : target.value;
        const patch = { [key]: value };
        if (eventName === 'input') {
          if (this._searchTimer) window.clearTimeout(this._searchTimer);
          this._searchTimer = window.setTimeout(async () => {
            this.host?.patchSurfaceState?.('locations', patch, { render: false });
            await this._refresh('gm-locations-filter');
          }, 180);
          return;
        }
        this.host?.patchSurfaceState?.('locations', patch, { render: false });
        await this._refresh('gm-locations-filter');
      }, { signal });
    });

    pageElement.addEventListener('click', async (event) => {
      const button = event.target?.closest?.('[data-location-filter-button]');
      if (!button || !pageElement.contains(button)) return;
      event.preventDefault();
      const key = button.dataset.filterKey || '';
      if (!key) return;
      const value = button.dataset.filterValue || '';
      this.host?.patchSurfaceState?.('locations', { [key]: value }, { render: false });
      await this._refresh('gm-locations-filter-chip');
    }, { signal });

  }

  _wireActions(pageElement, signal) {
    pageElement.addEventListener('click', async (event) => {
        const target = event.target?.closest?.('[data-location-action]');
        if (!target || !pageElement.contains(target)) return;
        event.preventDefault();
        event.stopPropagation();
        const action = target.dataset.locationAction;
        const locationId = target.dataset.locationId || this.host?.getSurfaceState?.('locations')?.selectedLocationId || '';
        if (!action) return;

        if (action === 'select') {
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: locationId }, { render: false });
          await this._refresh('gm-location-select');
          return;
        }

        if (action === 'new') {
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: '', modal: { type: 'create' } }, { render: false });
          await this._refresh('gm-location-new-wizard');
          return;
        }

        if (action === 'edit') {
          if (!locationId) {
            ui.notifications?.warn?.('Select a location before editing.');
            return;
          }
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: locationId, modal: { type: 'create' } }, { render: false });
          await this._refresh('gm-location-edit-wizard');
          return;
        }

        // PHASE 8C — hands off to the shared Bulletin draft authority
        // (GMBulletinSurfaceService.prepareDraftFromSource() via the
        // host); this controller supplies only the stable locationId.
        if (action === 'prepare-bulletin-draft') {
          if (!locationId) {
            ui.notifications?.warn?.('Select a location before preparing a Bulletin draft.');
            return;
          }
          await this.host?._prepareBulletinDraftFromSource?.('location', locationId);
          return;
        }

        if (action === 'wizard-next' || action === 'wizard-back') {
          this._shiftWizardPage(target.closest('[data-location-wizard]'), action === 'wizard-next' ? 1 : -1);
          return;
        }

        if (action === 'clear-library-filters') {
          this.host?.patchSurfaceState?.('locations', { librarySearch: '', libraryBiome: '', libraryCategory: '' }, { render: false });
          await this._refresh('gm-location-library-clear-filters');
          return;
        }

        if (action === 'clear-location-filters') {
          this.host?.patchSurfaceState?.('locations', { search: '', category: '', type: '', revealState: '', special: '' }, { render: false });
          await this._refresh('gm-location-clear-filters');
          return;
        }

        if (action === 'open-import-modal' || action === 'import-library-visible') {
          this.host?.patchSurfaceState?.('locations', { modal: { type: 'import' } }, { render: false });
          await this._refresh('gm-location-open-import-modal');
          return;
        }

        if (action === 'close-modal') {
          this.host?.patchSurfaceState?.('locations', { modal: null, librarySelectedSeedIds: [] }, { render: false });
          await this._refresh('gm-location-close-modal');
          return;
        }

        if (action === 'import-library-seed') {
          const seedId = target.dataset.seedId || '';
          const result = await LocationRegistryService.importLibrarySeed(seedId, { includeChildren: true, includeAtlasFacts: true, revealState: 'hidden', knownToPlayers: false });
          if (!result?.seed) {
            ui.notifications?.warn?.('Could not find that Location Library seed.');
            return;
          }
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: result.seed.id, modal: null }, { render: false });
          const importedCount = result.imported?.length || 0;
          const skippedCount = result.skipped?.length || 0;
          const repairedCount = result.repaired?.length || 0;
          ui.notifications?.info?.(`Imported ${result.seed.name}: ${importedCount} records added${skippedCount ? `, ${skippedCount} already existed` : ''}${repairedCount ? `, ${repairedCount} hierarchy link(s) repaired` : ''}.`);
          await this._refresh('gm-location-library-import');
          return;
        }

        if (action === 'import-library-visible-now') {
          const state = this.host?.getSurfaceState?.('locations') || {};
          const seeds = LocationRegistryService.getLibrarySeeds({ search: state.librarySearch || '', biome: state.libraryBiome || '', category: state.libraryCategory || '' });
          if (!seeds.length) {
            ui.notifications?.warn?.('No library seeds match the current filters.');
            return;
          }
          const form = target.closest('form');
          const options = form ? importOptionsFromForm(new FormData(form)) : {};
          await this._importLibrarySeedIds(seeds.map(seed => seed.id), 'gm-location-library-import-visible', options);
          return;
        }

        if (action === 'delete' && locationId) {
          const location = LocationRegistryService.findLocation(locationId);
          this.host?.patchSurfaceState?.('locations', { modal: { type: 'delete', locationId, locationName: location?.name || locationId } }, { render: false });
          await this._refresh('gm-location-open-delete-modal');
          return;
        }

        if (action === 'confirm-delete' && locationId) {
          await LocationRegistryService.deleteLocation(locationId);
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: '', modal: null }, { render: false });
          ui.notifications?.info?.('Location deleted.');
          await this._refresh('gm-location-delete');
          return;
        }

        if (action === 'reveal' && locationId) {
          await LocationRegistryService.revealLocation(locationId);
          ui.notifications?.info?.('Location revealed to Atlas.');
          await this._refresh('gm-location-reveal');
          return;
        }

        if (action === 'hide' && locationId) {
          const location = LocationRegistryService.findLocation(locationId);
          if (location) await LocationRegistryService.upsertLocation({ ...location, revealState: 'hidden', knownToPlayers: false, activeForParty: false });
          ui.notifications?.info?.('Location returned to GM-only.');
          await this._refresh('gm-location-hide');
          return;
        }

        if (action === 'set-party-location' && locationId) {
          await LocationRegistryService.setPartyLocation(locationId);
          await LocationRegistryService.revealLocation(locationId, { revealState: 'active', activeForParty: true });
          ui.notifications?.info?.('Party location set.');
          await this._refresh('gm-location-party');
          return;
        }

        if (action === 'create-intel' && locationId) {
          const record = await LocationIntelBridgeService.createIntelDraftFromLocation(locationId);
          if (record?.id) {
            this.host?.patchSurfaceState?.('intel', { selectedRecordId: record.id }, { render: false });
            await this.host?._navigateTo?.('intel');
          } else {
            ui.notifications?.warn?.('Could not create Intel draft from this location.');
          }
          return;
        }

        if (action === 'create-job' && locationId) {
          const draft = LocationJobBridgeService.buildDraftFromLocation(locationId);
          await this._openJobDraft(draft);
          return;
        }

        if (action === 'open-scene' && locationId) {
          const scene = await LocationSceneBridgeService.openLinkedScene(locationId);
          if (!scene) ui.notifications?.warn?.('No linked Foundry Scene found for this location.');
          return;
        }

        if (action === 'create-scene' && locationId) {
          // A location's primary Scene is meant to be single: re-checking
          // here (not just hiding the button once one exists) closes the
          // window where a rapid double-click could otherwise queue two
          // Scene.create() calls before either has saved and hidden the
          // button via rerender. Shares _sceneOperationInFlight with
          // stage-encounter-seeds below — both can independently trigger
          // Scene.create() when the location has no linked Scene yet, so
          // a Create Scene click racing a Stage Encounter Seeds click (or
          // either racing itself) must be serialized through one guard.
          if (this._sceneOperationInFlight) {
            ui.notifications?.warn?.('A Scene operation is already in progress for this location.');
            return;
          }
          const existing = LocationRegistryService.findLocation(locationId);
          if (existing?.map?.sceneUuid) {
            ui.notifications?.info?.('This location already has a linked Scene. Use Open Scene to view it.');
            return;
          }
          this._sceneOperationInFlight = true;
          try {
            const scene = await LocationSceneBridgeService.createSceneFromLocation(locationId);
            if (scene) ui.notifications?.info?.('Foundry Scene created and linked to this location.');
            await this._refresh('gm-location-create-scene');
          } catch (err) {
            ui.notifications?.warn?.(err?.message || 'Could not create Scene from location.');
          } finally {
            this._sceneOperationInFlight = false;
          }
          return;
        }

        if (action === 'create-encounter-scene' && locationId) {
          try {
            const scene = await LocationSceneBridgeService.createEncounterScene(locationId);
            if (scene) ui.notifications?.info?.('Encounter Scene created and linked to this location.');
            await this._refresh('gm-location-create-encounter-scene');
          } catch (err) {
            ui.notifications?.warn?.(err?.message || 'Could not create encounter Scene from location.');
          }
          return;
        }

        if (action === 'activate-scene' && locationId) {
          const scene = await LocationSceneBridgeService.activateLinkedScene(locationId);
          if (scene) ui.notifications?.info?.(`Activated Scene: ${scene.name}`);
          else ui.notifications?.warn?.('No linked Foundry Scene found for this location.');
          return;
        }

        if (action === 'stage-encounter-seeds' && locationId) {
          // Shares _sceneOperationInFlight with create-scene above:
          // stageEncounterSeeds({ createIfMissing: true }) also calls
          // Scene.create() when the location has no resolvable linked
          // Scene yet, so this must not run concurrently with itself or
          // with create-scene.
          if (this._sceneOperationInFlight) {
            ui.notifications?.warn?.('A Scene operation is already in progress for this location.');
            return;
          }
          this._sceneOperationInFlight = true;
          try {
            const result = await LocationSceneBridgeService.stageEncounterSeeds(locationId, { createIfMissing: true });
            const skipped = result.skipped?.length || 0;
            ui.notifications?.info?.(`Staged ${result.created?.length || 0} encounter token(s)${skipped ? `; ${skipped} seed(s) skipped` : ''}.`);
            await this._refresh('gm-location-stage-encounter-seeds');
          } catch (err) {
            ui.notifications?.warn?.(err?.message || 'Could not stage encounter seeds.');
          } finally {
            this._sceneOperationInFlight = false;
          }
          return;
        }

        if (action === 'remove-link' && locationId) {
          const linkKind = target.dataset.linkKind || '';
          const linkValue = target.dataset.linkValue || '';
          const updated = await LocationRegistryService.unlinkLocationLink(locationId, linkKind, linkValue);
          if (!updated) ui.notifications?.warn?.('Could not remove that link.');
          else ui.notifications?.info?.('Location link removed.');
          await this._refresh('gm-location-remove-link');
          return;
        }

        if (action === 'remove-seed' && locationId) {
          await LocationRegistryService.removeEncounterSeed(locationId, target.dataset.seedId || '');
          ui.notifications?.info?.('Encounter seed removed.');
          await this._refresh('gm-location-remove-seed');
          return;
        }

        if (action === 'remove-fact' && locationId) {
          await LocationRegistryService.removeAtlasFact(locationId, target.dataset.factId || '');
          ui.notifications?.info?.('Atlas fact removed.');
          await this._refresh('gm-location-remove-fact');
          return;
        }

        if (action === 'fact-intel' && locationId) {
          const record = await LocationIntelBridgeService.createIntelDraftFromFact(locationId, target.dataset.factId || '');
          if (record?.id) {
            this.host?.patchSurfaceState?.('intel', { selectedRecordId: record.id }, { render: false });
            await this.host?._navigateTo?.('intel');
          }
          return;
        }

        if (action === 'fact-job' && locationId) {
          const draft = LocationJobBridgeService.buildDraftFromAtlasFact(locationId, target.dataset.factId || '');
          await this._openJobDraft(draft);
          return;
        }

        // --- Ecosystem Redesign Phase 2: context-preserving cross-surface
        // navigation. Each branch below carries the RELATED record's own
        // stable id (never its display name) and routes through the shell's
        // existing navigateToSurface()/_navigateTo() contract, so the GM
        // lands on the correct destination with the correct record already
        // selected on first render. See templates/apps/gm-datapad/surfaces/
        // locations.hbs for the data-location-action="open-*" markup.

        if (action === 'open-faction') {
          const factionId = target.dataset.factionId || '';
          if (!factionId) return;
          await this.host?.navigateToSurface?.('factions', { statePatch: { focusedFactionId: factionId } });
          return;
        }

        if (action === 'open-contact') {
          if (target.dataset.missing === 'true') return;
          const contactKind = target.dataset.contactKind || '';
          const contactId = target.dataset.contactId || '';
          const contactActorUuid = target.dataset.actorUuid || '';
          const contactFactionId = target.dataset.factionId || '';

          if (contactKind === 'contact') {
            if (!contactFactionId) {
              ui.notifications?.warn?.('This contact has no owning Faction to open.');
              return;
            }
            await this.host?.navigateToSurface?.('factions', {
              statePatch: { focusedFactionId: contactFactionId, focusedContactId: contactId }
            });
            return;
          }

          if (contactKind === 'actor') {
            const actor = await this._resolveActorByUuid(contactActorUuid);
            if (!actor) {
              ui.notifications?.warn?.('That linked Actor could not be found.');
              return;
            }
            if (!actor.sheet?.render) {
              ui.notifications?.warn?.(`${actor.name} does not have an openable sheet.`);
              return;
            }
            actor.sheet.render(true);
            return;
          }
          return;
        }

        if (action === 'open-job') {
          if (target.dataset.missing === 'true') return;
          const jobId = target.dataset.jobId || '';
          if (!jobId) return;
          await this.host?.navigateToSurface?.('jobs', { hostPatch: { selectedJobThreadId: jobId } });
          return;
        }

        if (action === 'open-intel') {
          if (target.dataset.missing === 'true') return;
          const intelId = target.dataset.intelId || '';
          if (!intelId) return;
          await this.host?.navigateToSurface?.('intel', { statePatch: { selectedRecordId: intelId } });
          return;
        }

        if (action === 'lead-select-location') {
          const leadLocationId = target.dataset.locationId || '';
          if (leadLocationId) this.host?.patchSurfaceState?.('locations', { selectedLocationId: leadLocationId }, { render: false });
          await this._refresh('gm-location-lead-select');
          return;
        }

        if (action === 'lead-create-job') {
          await this._createJobFromLead(target.dataset.actorId || '', target.dataset.discoveryId || '');
          return;
        }

        if (action === 'lead-create-intel') {
          await this._createIntelFromLead(target.dataset.actorId || '', target.dataset.discoveryId || '');
          return;
        }

        if (action === 'lead-reveal-links') {
          await this._revealLeadLinks(target.dataset.actorId || '', target.dataset.discoveryId || '');
          return;
        }

        if (action === 'lead-resolve') {
          await LocationRegistryService.resolveAtlasLeadDiscovery(target.dataset.actorId || '', target.dataset.discoveryId || '', { status: 'resolved', note: 'Resolved by GM from Locations.' });
          ui.notifications?.info?.('Atlas lead resolved.');
          await this._refresh('gm-location-lead-resolve');
          return;
        }

    }, { signal });
  }

  _wireForms(pageElement, signal) {
    pageElement.querySelectorAll('form[data-location-form]').forEach((form) => {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
          const payload = locationPayload(new FormData(form));
          const location = await LocationRegistryService.upsertLocation(payload);
          if (!location?.id) {
            ui.notifications?.error?.('Location could not be saved.');
            return;
          }
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: location.id, modal: null }, { render: false });
          ui.notifications?.info?.('Location saved.');
          await this._refresh('gm-location-save');
        } catch (err) {
          // upsertLocation() rejects the WHOLE save (no registry write at
          // all) for an invalid parentLocationId (self, nonexistent, or a
          // cycle) rather than silently clearing the field and saving the
          // rest of the edit — that used to be able to detach an existing
          // Location from a valid parent it already had on a GM's typo.
          // The modal intentionally stays open here (no patchSurfaceState
          // above ran) so the GM can correct the field and resubmit.
          SWSELogger.error('[GM Locations] Location save failed.', err);
          ui.notifications?.error?.(err?.message || 'Location could not be saved.');
        }
      }, { signal });
    });

    pageElement.querySelectorAll('form[data-location-import-form]').forEach((form) => {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const formData = new FormData(form);
        // librarySelectedSeedIds in surface state is the authoritative
        // selection, not the currently-rendered (and possibly
        // filter-narrowed) form — a seed checked earlier under a different
        // library filter has no <input> in the DOM right now at all, so
        // reading only this form's FormData would silently drop it from
        // the import. seedIdsFromForm(formData) is still unioned in as a
        // defensive fallback in case a change event was ever missed.
        const state = this.host?.getSurfaceState?.('locations') || {};
        const authoritativeIds = Array.from(new Set([
          ...(Array.isArray(state.librarySelectedSeedIds) ? state.librarySelectedSeedIds : []),
          ...seedIdsFromForm(formData)
        ].map(value => String(value || '').trim()).filter(Boolean)));
        await this._importLibrarySeedIds(authoritativeIds, 'gm-location-library-import-selected', importOptionsFromForm(formData));
      }, { signal });

      // Persist each checkbox's OWN membership in the authoritative
      // selection set as it changes — not a reconstruction of the whole
      // set from this form's current FormData. A library search/biome/
      // category filter rebuilds this list (and every <input> it renders)
      // from the view-model, so a seed checked before the filter changed
      // has no <input> here any more; reading the whole set from FormData
      // would silently overwrite it out of the selection. No rerender is
      // needed here: the checkbox already reflects its own state; this
      // only needs to be correct the NEXT time the VM rebuilds.
      form.addEventListener('change', (event) => {
        const input = event.target;
        if (!input || input.name !== 'seedIds') return;
        const seedId = String(input.value || '').trim();
        if (!seedId) return;
        const state = this.host?.getSurfaceState?.('locations') || {};
        const current = new Set((Array.isArray(state.librarySelectedSeedIds) ? state.librarySelectedSeedIds : []).map(value => String(value)));
        if (input.checked) current.add(seedId); else current.delete(seedId);
        this.host?.patchSurfaceState?.('locations', { librarySelectedSeedIds: Array.from(current) }, { render: false });
      }, { signal });
    });

    pageElement.querySelectorAll('form[data-atlas-fact-form]').forEach((form) => {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
          const formData = new FormData(form);
          const locationId = text(formData, 'locationId') || this.host?.getSurfaceState?.('locations')?.selectedLocationId || '';
          const location = await LocationRegistryService.upsertAtlasFact(locationId, factPayload(formData));
          if (!location?.id) {
            ui.notifications?.warn?.('Could not save that Atlas fact — select a location first.');
            return;
          }
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: location.id }, { render: false });
          ui.notifications?.info?.('Atlas fact saved.');
          await this._refresh('gm-location-fact-save');
        } catch (err) {
          SWSELogger.error('[GM Locations] Atlas fact save failed.', err);
          ui.notifications?.error?.(err?.message || 'Atlas fact could not be saved.');
        }
      }, { signal });
    });

    pageElement.querySelectorAll('form[data-encounter-seed-form]').forEach((form) => {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
          const formData = new FormData(form);
          const locationId = text(formData, 'locationId') || this.host?.getSurfaceState?.('locations')?.selectedLocationId || '';
          const location = await LocationRegistryService.addEncounterSeed(locationId, seedPayload(formData));
          if (!location?.id) {
            ui.notifications?.warn?.('Could not add that encounter seed — select a location first.');
            return;
          }
          this.host?.patchSurfaceState?.('locations', { selectedLocationId: location.id }, { render: false });
          ui.notifications?.info?.('Encounter seed added.');
          await this._refresh('gm-location-seed-save');
        } catch (err) {
          SWSELogger.error('[GM Locations] Encounter seed save failed.', err);
          ui.notifications?.error?.(err?.message || 'Encounter seed could not be added.');
        }
      }, { signal });
    });
  }

  _wireWizardControls(pageElement, signal) {
    pageElement.querySelectorAll('[data-location-wizard]').forEach((wizard) => {
      wizard.addEventListener('change', (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement)) return;
        const choice = input.closest('.gm-location-choice, .gm-location-import-card, .gm-location-toggle-card');
        if (!choice) return;
        const groupName = input.name;
        if (input.type === 'radio' && groupName) {
          wizard.querySelectorAll('input[type=\"radio\"]').forEach((peer) => {
            if (peer.name !== groupName) return;
            peer.closest('.gm-location-choice')?.classList?.toggle?.('is-selected', peer.checked);
          });
        } else {
          choice.classList.toggle('is-selected', input.checked);
        }
      }, { signal });

      wizard.querySelectorAll('input[type=\"radio\"]:checked').forEach((input) => {
        input.closest('.gm-location-choice')?.classList?.add?.('is-selected');
      });
      wizard.querySelectorAll('input[type=\"checkbox\"]:checked').forEach((input) => {
        input.closest('.gm-location-choice, .gm-location-import-card, .gm-location-toggle-card')?.classList?.add?.('is-selected');
      });
      this._setWizardPage(wizard, 1);
    });
  }

  _shiftWizardPage(wizard, delta = 1) {
    if (!wizard) return;
    const maxPage = Math.max(1, ...Array.from(wizard.querySelectorAll('[data-wizard-page]')).map(page => Number(page.dataset.wizardPage || 1)).filter(Number.isFinite));
    const current = Number(wizard.dataset.currentPage || 1);
    this._setWizardPage(wizard, Math.max(1, Math.min(maxPage, current + delta)));
  }

  _setWizardPage(wizard, pageNumber = 1) {
    if (!wizard) return;
    const page = Math.max(1, Number(pageNumber) || 1);
    wizard.dataset.currentPage = String(page);
    wizard.querySelectorAll('[data-wizard-page]').forEach(panel => panel.classList.toggle('is-active', Number(panel.dataset.wizardPage || 1) === page));
    wizard.querySelectorAll('[data-wizard-step-indicator]').forEach(indicator => {
      const index = Number(indicator.dataset.wizardStepIndicator || 1);
      indicator.classList.toggle('is-active', index === page);
      indicator.classList.toggle('is-complete', index < page);
    });
    const maxPage = Math.max(1, ...Array.from(wizard.querySelectorAll('[data-wizard-page]')).map(panel => Number(panel.dataset.wizardPage || 1)).filter(Number.isFinite));
    wizard.querySelectorAll('[data-location-action=\"wizard-back\"]').forEach(button => {
      button.disabled = page <= 1;
    });
    wizard.querySelectorAll('[data-location-action=\"wizard-next\"]').forEach(button => {
      button.disabled = page >= maxPage;
      button.textContent = page >= maxPage ? 'Review Complete' : 'Next';
    });
  }

  _wireDrops(pageElement, signal) {
    pageElement.querySelectorAll('[data-location-library-drop-zone]').forEach((zone) => {
      zone.addEventListener('dragover', (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        zone.classList.add('is-drag-over');
      }, { signal });
      zone.addEventListener('dragleave', () => zone.classList.remove('is-drag-over'), { signal });
      zone.addEventListener('drop', async (event) => {
        event.preventDefault();
        zone.classList.remove('is-drag-over');
        await this._importLibraryDrop(event);
      }, { signal });
    });

    pageElement.querySelectorAll('[data-location-drop-zone]').forEach((zone) => {
      zone.addEventListener('dragover', event => event.preventDefault(), { signal });
      zone.addEventListener('drop', async (event) => {
        event.preventDefault();
        const locationId = zone.dataset.locationId || this.host?.getSurfaceState?.('locations')?.selectedLocationId || '';
        if (!locationId) return;
        const data = DossierDragDropService.readPayload(event);
        if (!data) {
          ui.notifications?.warn?.('Drop a Location, Faction, NPC dossier, Actor, Scene, Journal, Intel record, or Job Board post to link it here.');
          return;
        }

        let payload = data;
        if ((payload.kind === 'actor' || payload.type === 'Actor') && payload.uuid) {
          const document = await fromUuid(payload.uuid).catch(() => null);
          payload = {
            ...payload,
            kind: 'actor',
            name: document?.name || payload.name || 'Dropped Actor',
            img: document?.img || payload.img || payload.image || '',
            type: payload.type || 'Actor'
          };
        }

        try {
          const linked = await LocationRegistryService.linkDossierPayload(locationId, payload);
          if (!linked) {
            ui.notifications?.warn?.('That drop payload is not linkable to a Location yet.');
            return;
          }
          ui.notifications?.info?.(`Linked ${payload.name || payload.kind || 'dossier payload'} to location.`);
          await this._refresh('gm-location-drop-link');
        } catch (err) {
          // linkDossierPayload() nesting a Location under another Location
          // routes through upsertLocation()'s hierarchy validation (self,
          // nonexistent, or cyclic parent), which now rejects instead of
          // silently clearing — this must surface as an explicit warning
          // rather than an unhandled rejection from a dropped location that
          // would create a cycle.
          SWSELogger.error('[GM Locations] Drop link failed.', err);
          ui.notifications?.warn?.(err?.message || 'That drop could not be linked.');
        }
      }, { signal });
    });
  }


  async _importLibraryDrop(event) {
    const payload = DossierDragDropService.readPayload(event);
    const seedId = await this._seedIdFromDropPayload(payload);
    if (!seedId) {
      ui.notifications?.warn?.('Drop a JournalEntry from the Locations - Quick Library compendium here, or use the Import Location wizard.');
      return;
    }
    await this._importLibrarySeedIds([seedId], 'gm-location-compendium-drop-import', {
      includeChildren: true,
      includeAtlasFacts: true,
      revealState: 'hidden',
      knownToPlayers: false
    });
  }

  async _seedIdFromDropPayload(payload = {}) {
    if (!payload) return '';
    const direct = String(payload.locationSeedId || payload.seedId || payload.id || '').trim();
    if (direct && LocationRegistryService.getLibrarySeed(direct)) return direct;

    let document = null;
    const uuid = String(payload.uuid || '').trim();
    if (uuid) {
      try { document = await fromUuid(uuid); } catch (_err) { document = null; }
    }

    const pack = String(payload.pack || '').trim();
    const id = String(payload.id || '').trim();
    const type = String(payload.type || '').toLowerCase();
    if (!document && pack && id && (type === 'journalentry' || type === 'journal')) {
      try { document = await fromUuid(`Compendium.${pack}.${id}`); } catch (_err) { document = null; }
    }

    const flagSeedId = String(document?.getFlag?.('foundryvtt-swse', 'locationSeedId') || document?.flags?.['foundryvtt-swse']?.locationSeedId || document?.flags?.['foundryvtt-swse']?.locationSeed?.id || '').trim();
    if (flagSeedId && LocationRegistryService.getLibrarySeed(flagSeedId)) return flagSeedId;

    const name = String(document?.name || payload.name || '').trim().toLowerCase();
    if (!name) return '';
    const match = LocationRegistryService.getLibrarySeeds().find(seed => String(seed.name || '').trim().toLowerCase() === name || String(seed.id || '').trim().toLowerCase() === name);
    return match?.id || '';
  }

  /**
   * Resolve a world or compendium Actor from a stable Actor UUID/id — the
   * same "id, never a name-text lookup" resolution the Faction dossier
   * controller already uses for its own contact-actor links (see
   * resolveActorForContact() in GMFactionRelationshipSurfaceController.js).
   */
  async _resolveActorByUuid(uuid = '') {
    const ref = String(uuid || '').trim();
    if (!ref) return null;
    const directId = ref.replace(/^Actor\./, '');
    const byId = game.actors?.get?.(directId);
    if (byId) return byId;
    if (typeof fromUuid === 'function') {
      try {
        const doc = await fromUuid(ref);
        if (doc?.documentName === 'Actor' || doc?.constructor?.documentName === 'Actor') return doc;
        if (doc?.actor) return doc.actor;
      } catch (_err) { /* unresolvable uuid — treated as missing below */ }
    }
    return null;
  }

  _assertGM(action = 'use Locations controls') {
    if (game.user?.isGM) return true;
    ui?.notifications?.warn?.(`Only a GM can ${action}.`);
    return false;
  }

  _findLead(actorId = '', discoveryId = '') {
    return LocationRegistryService.getAtlasLeadDiscoveries({ unresolvedOnly: false, actorId }).find(entry => entry.id === discoveryId) || null;
  }

  async _createJobFromLead(actorId = '', discoveryId = '') {
    const lead = this._findLead(actorId, discoveryId);
    if (!lead) {
      ui.notifications?.warn?.('Could not find that Atlas lead.');
      return;
    }
    const draft = LocationJobBridgeService.buildDraftFromAtlasFact(lead.locationId, lead.factId, {
      actorId: lead.actorId,
      actorName: lead.actorName,
      metadata: { atlasLeadDiscoveryId: lead.id, atlasActorId: lead.actorId }
    });
    await LocationRegistryService.resolveAtlasLeadDiscovery(lead.actorId, lead.id, { status: 'resolved', note: 'Job draft prepared by GM.' });
    await this._openJobDraft(draft);
  }

  async _createIntelFromLead(actorId = '', discoveryId = '') {
    const lead = this._findLead(actorId, discoveryId);
    if (!lead) {
      ui.notifications?.warn?.('Could not find that Atlas lead.');
      return;
    }
    const record = await LocationIntelBridgeService.createIntelDraftFromFact(lead.locationId, lead.factId, {
      metadata: { atlasLeadDiscoveryId: lead.id, atlasActorId: lead.actorId, discoveredByActorName: lead.actorName }
    });
    if (!record?.id) {
      ui.notifications?.warn?.('Could not create Intel draft from that Atlas lead.');
      return;
    }
    await LocationRegistryService.resolveAtlasLeadDiscovery(lead.actorId, lead.id, { status: 'resolved', note: `Intel draft prepared: ${record.id}` });
    this.host?.patchSurfaceState?.('intel', { selectedRecordId: record.id }, { render: false });
    await this.host?._navigateTo?.('intel');
    ui.notifications?.info?.('Intel draft prepared from Atlas lead.');
  }

  async _revealLeadLinks(actorId = '', discoveryId = '') {
    const lead = this._findLead(actorId, discoveryId);
    if (!lead) {
      ui.notifications?.warn?.('Could not find that Atlas lead.');
      return;
    }
    let locationCount = 0;
    for (const locationId of lead.revealLocationIds || []) {
      const revealed = await LocationRegistryService.revealLocation(locationId);
      if (revealed) locationCount += 1;
    }

    // Identity hardening (PRE-8D-4, correction pass): revealFactionIds/
    // revealContactIds are explicitly canonical ids by contract (the field
    // names say so, and the UI label reads "Reveal Contact ids on
    // success") -- resolve by exact id ONLY, never a display-name fallback,
    // now that duplicate Faction/Contact names are explicitly legal.
    let factionCount = 0;
    const registryForReveal = FactionRegistryService.getRegistry();
    for (const factionId of lead.revealFactionIds || []) {
      const faction = registryForReveal.find(entry => entry.id === factionId);
      if (!faction) continue;
      await FactionRegistryService.upsertFaction({ ...faction, status: faction.status || 'active', historyNote: `Revealed by Atlas lead ${lead.factTitle}.` });
      factionCount += 1;
    }

    let contactCount = 0;
    const allContacts = FactionRegistryService.getAllFactionContacts?.() || [];
    for (const contactId of lead.revealContactIds || []) {
      const found = allContacts.find(contact => contact.id === contactId);
      if (!found) continue;
      await FactionRegistryService.upsertFactionContact(found.factionId, { ...found, revealState: 'known', knownToPlayers: true });
      contactCount += 1;
    }

    await LocationRegistryService.resolveAtlasLeadDiscovery(lead.actorId, lead.id, {
      status: 'resolved',
      note: `Reveal links applied. Locations: ${locationCount}; factions: ${factionCount}; contacts: ${contactCount}.`
    });
    ui.notifications?.info?.(`Atlas lead reveal links applied (${locationCount} locations, ${factionCount} factions, ${contactCount} contacts).`);
    await this._refresh('gm-location-lead-reveal-links');
  }

  /** Buttons that trigger a library import — disabled while one is running (see _importLibrarySeedIds). */
  _importTriggerElements() {
    if (!this._pageElement) return [];
    return Array.from(this._pageElement.querySelectorAll(
      '[data-location-action="import-library-visible-now"], form[data-location-import-form] button[type="submit"]'
    ));
  }

  _setImportControlsBusy(busy) {
    for (const el of this._importTriggerElements()) el.disabled = busy;
  }

  async _importLibrarySeedIds(seedIds = [], reason = 'gm-location-library-import', options = {}) {
    const ids = Array.from(new Set((seedIds || []).map(value => String(value || '').trim()).filter(Boolean)));
    if (!ids.length) {
      ui.notifications?.warn?.('Select at least one quick location to import.');
      return;
    }
    if (this._importInFlight) {
      ui.notifications?.warn?.('An import is already in progress; please wait for it to finish.');
      return;
    }
    this._importInFlight = true;
    this._setImportControlsBusy(true);
    try {
      const result = await LocationRegistryService.importLibrarySeeds(ids, {
        includeChildren: options.includeChildren !== false,
        includeAtlasFacts: options.includeAtlasFacts !== false,
        revealState: String(options.revealState || 'hidden').trim() || 'hidden',
        knownToPlayers: options.knownToPlayers === true
      });
      const invalidCount = result.invalid?.length || 0;
      if (!result.seeds.length) {
        // Every requested id was unresolvable: nothing was imported and
        // there is no real location to select, so leave the importer
        // modal open and the surface state untouched rather than reporting
        // a false success or selecting the invalid input as if it were a
        // location id.
        ui.notifications?.warn?.(`Could not resolve ${invalidCount} selected location(s). No locations were imported.`);
        return;
      }
      const firstSeedId = result.seeds[0]?.id || '';
      const repairedCount = result.repaired?.length || 0;
      this.host?.patchSurfaceState?.('locations', { selectedLocationId: firstSeedId, modal: null, librarySelectedSeedIds: [] }, { render: false });
      ui.notifications?.info?.(
        `Imported ${result.imported.length} location record(s) from ${result.seeds.length} quick location(s)` +
        `${result.skipped.length ? `; ${result.skipped.length} record(s) already existed` : ''}` +
        `${repairedCount ? `; ${repairedCount} hierarchy link(s) repaired` : ''}` +
        `${invalidCount ? `; ${invalidCount} selection(s) could not be resolved` : ''}.`
      );
      await this._refresh(reason);
    } catch (err) {
      SWSELogger.error('[GM Locations] Library import failed before it could complete; no registry changes from this batch were saved.', err);
      ui.notifications?.error?.('Location import failed before it could complete. No locations were changed by this attempt.');
    } finally {
      this._importInFlight = false;
      this._setImportControlsBusy(false);
    }
  }

  async _openJobDraft(draft) {
    if (!draft) {
      ui.notifications?.warn?.('Could not build a job draft from that location/lead.');
      return;
    }
    this.host?.patchSurfaceState?.('jobs', { pendingJobDraft: draft, openWizard: true }, { render: false });
    await this.host?._navigateTo?.('jobs');
    ui.notifications?.info?.('Job draft prepared from location lead.');
  }

  async _refresh(reason = 'gm-locations-refresh') {
    await requestShellRender(this.host, { reason, surfaceId: 'locations' });
  }
}
