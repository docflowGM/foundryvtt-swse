import { VehiclePackDataLoader } from "/systems/foundryvtt-swse/scripts/core/vehicle-pack-data-loader.js";
import { VehicleImportEngine } from "/systems/foundryvtt-swse/scripts/engine/import/vehicle-import-engine.js";
import { probeControlledVehicleImport } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-cp9c-actor-provenance-probe.js";
import { inspectCP21LegacyPackCandidate } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-evidence-authority.js";
import { recordCP23C4UnverifiedImport } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-cp23c4-gm-observation-ledger.js";
import { observeCP23ImportedVehicle } from "/systems/foundryvtt-swse/scripts/domain/vehicles/vehicle-cp23-pack-provenance-probe.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TEMPLATE = 'systems/foundryvtt-swse/templates/apps/vehicle-import-wizard.hbs';
const STEPS = [
  { key: 'browse', num: 1, label: 'Browse', meta: 'Search vehicle packs' },
  { key: 'preview', num: 2, label: 'Preview', meta: 'Inspect statblock' },
  { key: 'mode', num: 3, label: 'Mode', meta: 'Choose import mode' },
  { key: 'confirm', num: 4, label: 'Confirm', meta: 'Apply vehicle' }
];
const STEP_ORDER = STEPS.map((step) => step.key);

function lower(value) {
  return String(value ?? '').trim().toLowerCase();
}

export class VehicleImportWizard extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = foundry.utils.mergeObject(foundry.utils.deepClone(ApplicationV2.DEFAULT_OPTIONS ?? {}), {
    classes: ['swse', 'swse-vehicle-import-wizard', 'swse-app'],
    width: 920,
    height: 780,
    title: 'Import Vehicle',
    window: { resizable: true }
  });

  static PARTS = {
    content: { template: TEMPLATE }
  };

  constructor(options = {}) {
    super(options);
    this.actor = options.actor || null;
    this.callback = options.callback || null;
    this.state = {
      step: 'browse',
      query: '',
      type: '',
      pack: '',
      sort: 'name',
      selectedId: null,
      selectedEntry: null,
      selectedDocument: null,
      mode: 'replace',
      preserve: { name: false, image: false },
      results: [],
      error: null,
      busy: false
    };
  }

  get title() {
    return `Import Vehicle - ${this.state.step.charAt(0).toUpperCase()}${this.state.step.slice(1)}`;
  }

  static create(options = {}) {
    const app = new VehicleImportWizard(options);
    const renderResult = app.render({ force: true });
    if (renderResult && typeof renderResult.catch === 'function') {
      renderResult.catch((err) => {
        console.error('[VehicleImportWizard] Failed to render import wizard:', err);
        ui?.notifications?.error?.(`Failed to open vehicle import wizard: ${err.message}`);
      });
    }
    return app;
  }

  async _prepareContext(options) {
    await this.#ensureResults();
    const selected = this.state.selectedEntry || this.#findSelectedEntry();
    if (selected && !this.state.selectedDocument && this.state.step !== 'browse') {
      this.state.selectedDocument = await VehiclePackDataLoader.loadVehicleDocument(selected);
    }

    return {
      actor: this.actor,
      step: this.state.step,
      currentStep: STEP_ORDER.indexOf(this.state.step) + 1,
      steps: this.#buildSteps(),
      query: this.state.query,
      selectedType: this.state.type,
      selectedPack: this.state.pack,
      selectedSort: this.state.sort,
      mode: this.state.mode,
      preserve: this.state.preserve,
      results: this.#filteredResults(),
      selected: selected || null,
      preview: this.#buildPreview(selected, this.state.selectedDocument),
      filters: this.#buildFilters(),
      canBack: this.#canBack(),
      canNext: this.#canNext(),
      canApply: this.#canApply(),
      error: this.state.error,
      busy: this.state.busy
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const root = this.element;
    if (!root) return;

    root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', (event) => this.#handleAction(event));
    });

    root.querySelectorAll('[data-vehicle-entry-id]').forEach((el) => {
      el.addEventListener('click', async (event) => {
        event.preventDefault();
        await this.#selectEntry(el.dataset.vehicleEntryId);
      });
    });

    const search = root.querySelector('[data-field="search"]');
    search?.addEventListener('input', (event) => {
      this.state.query = event.currentTarget.value || '';
      this.render();
    });

    root.querySelectorAll('select[data-field]').forEach((select) => {
      select.addEventListener('change', (event) => {
        const field = event.currentTarget.dataset.field;
        if (!field) return;
        this.state[field] = event.currentTarget.value || '';
        this.render();
      });
    });

    root.querySelectorAll('[data-mode]').forEach((el) => {
      el.addEventListener('click', (event) => {
        event.preventDefault();
        this.state.mode = 'replace'; // universal sources are replace-only
        this.render();
      });
    });

    root.querySelectorAll('input[name^="preserve."]').forEach((input) => {
      input.addEventListener('change', (event) => {
        const key = event.currentTarget.name.split('.')[1];
        if (key) this.state.preserve[key] = !!event.currentTarget.checked;
        this.render();
      });
    });
  }

  async #ensureResults() {
    if (this.state.results.length) return;
    try {
      this.state.results = await VehiclePackDataLoader.loadVehicleIndex();
      this.state.error = null;
    } catch(error) {
      this.state.error = error.message || String(error);
      this.state.results = [];
    }
  }

  #buildSteps() {
    const current = STEP_ORDER.indexOf(this.state.step);
    return STEPS.map((step, index) => ({ ...step, active: step.key === this.state.step, complete: index < current }));
  }

  #buildFilters() {
    const types = new Set();
    const packs = new Map();
    for (const entry of this.state.results) {
      if (entry.type) types.add(entry.type);
      if (entry.packName) packs.set(entry.packName, entry.packLabel || entry.packName);
    }
    return {
      types: [...types].sort().map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) })),
      packs: [...packs.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label))
    };
  }

  #filteredResults() {
    const query = lower(this.state.query);
    const rows = this.state.results.filter((entry) => {
      if (query && !entry.searchText.includes(query)) return false;
      if (this.state.type && entry.type !== this.state.type) return false;
      if (this.state.pack && entry.packName !== this.state.pack) return false;
      return true;
    });
    const sort = this.state.sort || 'name';
    rows.sort((a, b) => {
      if (sort === 'type') return `${a.type} ${a.name}`.localeCompare(`${b.type} ${b.name}`);
      if (sort === 'pack') return `${a.packLabel} ${a.name}`.localeCompare(`${b.packLabel} ${b.name}`);
      return a.name.localeCompare(b.name);
    });
    return rows; // all 429 claims, not a silent 250-result truncation
  }

  #findSelectedEntry() {
    return this.state.results.find((entry) => entry.id === this.state.selectedId) || null;
  }

  async #selectEntry(id) {
    this.state.selectedId = id;
    this.state.selectedEntry = this.#findSelectedEntry();
    this.state.selectedDocument = this.state.selectedEntry ? await VehiclePackDataLoader.loadVehicleDocument(this.state.selectedEntry) : null;
    this.render();
  }

  #buildPreview(entry, document) {
    if (!entry) return null;
    const system = document?.system || entry.raw?.system || {};
    // Advisory only: exact observed legacy pack ID/name is not certified
    // source provenance and MUST NOT alter the imported Actor.
    const universal = document?.flags?.['foundryvtt-swse']?.universalVehicleSource?.source ?? null;
    const cp21Advisory = universal ? null : inspectCP21LegacyPackCandidate({
      packName: entry.packName,
      documentId: entry.documentId,
      name: document?.name || entry.name
    });
    return {
      cp21Advisory,
      name: document?.name || entry.name,
      model: system.model || entry.model || document?.name || entry.name,
      img: document?.img || entry.img,
      pack: entry.packLabel,
      type: entry.type,
      category: system.category || entry.category || 'Vehicle',
      size: system.size || entry.size || '—',
      crew: universal ? (universal.crew?.raw ?? universal.crew?.crewCount ?? '—') : (system.crew || entry.crew || '—'),
      cargo: universal ? (universal.capacity?.cargo?.raw ?? entry.cargo ?? '—') : (system.cargo || entry.cargo || '—'),
      hyperdrive: system.hyperdrive_class || system.hyperdrive || entry.hyperdrive || '—',
      sr: universal ? (typeof universal.defenses?.shieldRating === 'number' ? universal.defenses.shieldRating : 'Unknown') : (entry.sr ?? 'Unknown'),
      cl: system.challengeLevel ?? entry.cl ?? '—',
      cost: universal ? (universal.economics?.priceNew?.raw ?? entry.cost ?? '—') : (system.cost || entry.cost || '—'),
      speed: universal ? (universal.movement?.raw ?? entry.speed ?? '—') : (system.speed || '—')
    };
  }

  #canBack() {
    return STEP_ORDER.indexOf(this.state.step) > 0;
  }

  #canNext() {
    if (this.state.step === 'browse') return !!this.state.selectedId;
    if (this.state.step === 'confirm') return false;
    return true;
  }

  #canApply() {
    return this.state.step === 'confirm' && !!this.state.selectedDocument && this.state.mode === 'replace' && !this.state.busy;
  }

  async #handleAction(event) {
    event.preventDefault();
    const action = event.currentTarget.dataset.action;
    if (action === 'close') return this.close();
    if (action === 'back') return this.#go(-1);
    if (action === 'next') return this.#go(1);
    if (action === 'apply') return this.#apply();
  }

  async #go(delta) {
    const index = STEP_ORDER.indexOf(this.state.step);
    const target = STEP_ORDER[Math.max(0, Math.min(STEP_ORDER.length - 1, index + delta))];
    this.state.step = target;
    if (this.state.selectedEntry && !this.state.selectedDocument) {
      this.state.selectedDocument = await VehiclePackDataLoader.loadVehicleDocument(this.state.selectedEntry);
    }
    this.render();
  }

  async #apply() {
    if (!this.actor || !this.state.selectedDocument) return;
    try {
      this.state.busy = true;
      this.state.error = null;
      if (Number(this.actor.items?.size ?? 0) > 0) {
        throw new Error('This vehicle already has embedded items. Use a new empty vehicle Actor for a clean canonical import.');
      }

      if (this.state.mode === 'replace' && VehicleImportEngine.requiresReplaceConfirmation(this.actor)) {
        const confirmed = await Dialog.confirm({
          title: 'Replace Vehicle Data?',
          content: `<p><strong>${this.actor.name}</strong> already has items, crew assignments, or shipyard/customization data.</p><p>Replace mode may overwrite vehicle system data. Continue?</p>`,
          yes: () => true,
          no: () => false,
          defaultYes: false
        });
        if (!confirmed) {
          this.state.busy = false;
          this.render();
          return;
        }
      }

      await VehicleImportEngine.apply(this.actor, this.state.selectedDocument, {
        mode: this.state.mode,
        preserve: this.state.preserve
      });
      // Legacy-only diagnostic probes are inapplicable to the new canonical
      // publication actors. They cannot issue weapon authority or receipts.
      if (!this.state.selectedDocument.flags?.['foundryvtt-swse']?.universalVehicleSource) {
        // CP9C: inspect the RESULT of a real controlled import. This is
        // diagnostics only and MUST NOT create an editable actor stock flag
        // or register a trusted weapon group. Other import paths remain unbound.
        try {
          const proof = await probeControlledVehicleImport({
            actor: this.actor, sourceDocument: this.state.selectedDocument,
            mode: this.state.mode
          });
          if (!proof.verified) console.info('[SWSE][CP9C] Vehicle stock provenance remains unbound:', proof.reason);
          else console.info('[SWSE][CP9C] Vehicle source snapshot matched; attack authorization remains blocked:', proof);
        } catch (proofError) {
          console.warn('[SWSE][CP9C] Import provenance diagnostic could not complete; stock unbound:', proofError);
        }
        // CP23: an authentic native PACK READ is observable, but these legacy
        // records do not have canonical SotG source binding or mount authority.
        // Diagnostics never write trust flags or change Actor import plans.
        try {
          const observed = await observeCP23ImportedVehicle({
            actor: this.actor, sourceDocument: this.state.selectedDocument,
            packName: this.state.selectedEntry?.packName, mode: this.state.mode
          });
          if (observed.observedLegacyPack) {
            console.info('[SWSE][CP23] Native legacy pack snapshot observed; stock attacks remain blocked:', observed);
          } else if (observed.reason !== 'UNKNOWN_LEGACY_PACK_DOCUMENT') {
            console.info('[SWSE][CP23] No authenticated canonical SotG source binding:', observed.reason);
          }
        } catch (error) {
          console.warn('[SWSE][CP23] Diagnostic failed closed:', error);
        }
        // CP23-C4: optional GM WORLD log of a genuinely-read legacy document.
        // Never an authenticated stock receipt; failure must not grant trust
        // or roll back an otherwise completed legacy import.
        try {
          const observation = await recordCP23C4UnverifiedImport({
            actor: this.actor,
            sourceDocument: this.state.selectedDocument,
            packName: this.state.selectedEntry?.packName,
            mode: this.state.mode
          });
          if (observation.status === 'UNVERIFIED_OBSERVATION_RECORDED') {
            console.info('[SWSE][CP23-C4] Logged unverified legacy import; stock attacks remain blocked:', observation);
          }
        } catch (error) {
          console.warn('[SWSE][CP23-C4] GM audit logging unavailable; no source authority granted:', error);
        }
      }
      ui.notifications.info(`Imported ${this.state.selectedDocument.name} into ${this.actor.name}.`);
      this.callback?.();
      await this.close();
    } catch (err) {
      console.error('Vehicle import failed:', err);
      this.state.error = err.message || String(err);
      this.state.busy = false;
      this.render();
    }
  }
}

export default VehicleImportWizard;
