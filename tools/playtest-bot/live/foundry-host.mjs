/**
 * Foundry host for the live runner — the only file that touches `game` directly.
 *
 * TEST TOOLING ONLY. Runs in the GM's Foundry v13 client. Read-only except for three documented writes, each through
 * the authority that owns it:
 *   - the chargen itself, via the real progression shell (live-shell.mjs -> Confirm -> ProgressionFinalizer -> ActorEngine);
 *   - the provenance tag, via ActorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'playtest', value, { recalc: false })
 *     (owner decision O-2; recalc:false because the tag feeds no derived value);
 *   - cleanup deletion of a proven-owned test actor via Actor#delete. ActorEngine governs mutations of an actor's data
 *     and has no world-document delete; deleting a whole disposable world actor is a Foundry document-lifecycle
 *     operation, used only after canDelete() proves ownership.
 * Settings are only read (HouseRuleService.getAll); the harness never writes a world setting (O-4).
 */

import { createLiveEnvironment } from './live-env.mjs';
import { createLivePort } from './live-shell.mjs';
import { loadCoreSourceAsync } from '../oracle/chargen-oracle.mjs';
import { buildProfile } from '../core/guards.mjs';

const SYS = '/systems/foundryvtt-swse';
export const ALLOWLIST_URL = `${SYS}/tools/playtest-bot/live/test-worlds.local.json`;
export const PROFILE_URL = `${SYS}/tools/playtest-bot/profiles/baseline-fresh-world.profile.json`;
export const BASELINE_PROFILE_ID = 'baseline-fresh-world-v13';

/** Commit of the served system checkout, when Foundry serves .git (development checkouts only); otherwise 'unknown'. */
async function servedGitSha() {
  const text = async (path) => fetch(`${SYS}/.git/${path}`, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  const head = (await text('HEAD'))?.trim() ?? null;
  if (!head) return 'unknown (not served)';
  if (!head.startsWith('ref: ')) return head;
  const ref = head.slice(5);
  return (await text(ref))?.trim() ?? `unknown (${ref})`;
}

async function fetchJson(url) {
  const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  try { return await res.json(); } catch { return null; }
}

export function createFoundryHost({ game = globalThis.game, storage = globalThis.localStorage } = {}) {
  let actorEngine = null;
  let houseRuleService = null;
  let featChoiceResolver = null;

  const host = {
    storage,
    isGM: () => game?.user?.isGM === true,
    pageLoadId: () => String(globalThis.performance?.timeOrigin ?? 'unknown'),

    async environment() {
      return {
        worldId: game?.world?.id ?? null,
        worldTitle: game?.world?.title ?? null,
        foundryVersion: game?.version ?? null,
        foundryGeneration: game?.release?.generation ?? null,
        foundryBuild: game?.release?.build ?? null,
        systemId: game?.system?.id ?? null,
        swseVersion: game?.system?.version ?? null,
        gitSha: await servedGitSha(),
        activeModules: [...(game?.modules ?? [])].filter((m) => m.active).map((m) => `${m.id}@${m.version}`).sort(),
        userAgent: globalThis.navigator?.userAgent ?? null
      };
    },

    /**
     * Optional allowlist. No file (404) -> null: any world may be used with the typed confirmation. A file that exists
     * restricts runs to its worlds; a file without a valid `worlds` array allows none (fails closed).
     */
    async loadAllowlist() {
      const res = await fetch(`${ALLOWLIST_URL}?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
      if (!res || res.status === 404) return null;
      if (!res.ok) return [];
      const data = await res.json().catch(() => null);
      return Array.isArray(data?.worlds) ? data.worlds.map(String) : [];
    },
    async loadProfile() { return fetchJson(PROFILE_URL); },
    async houseRules() {
      houseRuleService ??= (await import(`${SYS}/scripts/engine/system/HouseRuleService.js`)).HouseRuleService;
      return JSON.parse(JSON.stringify(houseRuleService.getAll()));
    },
    /** The system defaults HouseRuleService.getAll() iterates (read-only), to list settings a world has changed. */
    async houseRuleDefaults() {
      const { SETTINGS_DEFAULTS } = await import(`${SYS}/scripts/utils/settings-defaults.js`);
      return JSON.parse(JSON.stringify(SETTINGS_DEFAULTS));
    },
    /** Build (not save) the baseline profile from this world's current values; the owner commits the downloaded file. */
    async captureProfile() {
      const env = await host.environment();
      return buildProfile({
        profileId: BASELINE_PROFILE_ID,
        values: await host.houseRules(),
        capturedFrom: { worldId: env.worldId, foundryVersion: env.foundryVersion, foundryBuild: env.foundryBuild, swseVersion: env.swseVersion, capturedAt: new Date().toISOString(), source: 'HouseRuleService.getAll()' }
      });
    },
    loadOracleSource: () => loadCoreSourceAsync(),

    featChoiceRegistryState() {
      // Read-only observation for defect D-9 (lazy registry). Never reset or preloaded live.
      return featChoiceResolver?._registry ? 'loaded' : (featChoiceResolver ? 'cold' : 'unknown-until-first-import');
    },
    async prime() {
      featChoiceResolver ??= (await import(`${SYS}/scripts/engine/progression/feats/feat-choice-resolver.js`)).FeatChoiceResolver;
      actorEngine ??= (await import(`${SYS}/scripts/governance/actor-engine/actor-engine.js`)).ActorEngine;
    },

    /**
     * Owner direction (D-10): live finalization is refused while ProgressionShell hands the finalizer the DOM-derived
     * placeholder (`this.element?.dataset.sessionId || 'unknown'`). Read-only inspection of the shipped handler source;
     * fails closed if the source cannot be read. The runtime check after each finalization (stamped completedSessionId)
     * remains the authority: a placeholder stamp fails the scenario and halts the run.
     */
    async sessionIdContract() {
      try {
        const { ProgressionShell } = await import(`${SYS}/scripts/apps/progression-framework/shell/progression-shell.js`);
        const src = ProgressionShell?.prototype?._onFinalizeProgression?.toString?.() ?? '';
        if (!src) return { ok: false, evidence: 'ProgressionShell._onFinalizeProgression source unavailable' };
        if (src.includes('dataset.sessionId')) return { ok: false, evidence: "ProgressionShell passes `this.element?.dataset.sessionId || 'unknown'` to the finalizer (unresolved)" };
        return { ok: true, evidence: 'shell no longer derives the finalization session id from the DOM' };
      } catch (err) {
        return { ok: false, evidence: `could not inspect ProgressionShell: ${err?.message ?? err}` };
      }
    },

    createEnvironment: () => createLiveEnvironment(),
    createPort: (env, launch = { kind: 'chargen' }) => createLivePort({ env, launch }),

    getActor: (id) => game?.actors?.get(id) ?? null,
    listActors: () => [...(game?.actors ?? [])],

    async tagActor(actor, value) {
      await host.prime();
      await actorEngine.updateActorFlags(actor, 'foundryvtt-swse', 'playtest', value, { recalc: false, meta: { source: 'playtest-bot' } });
    },
    async deleteActor(actor) {
      // Documented exception (see header): world-document lifecycle, only after canDelete() proved ownership.
      await actor.delete();
    },
    async reopenSheet(actor) {
      const started = Date.now();
      try {
        const sheet = actor?.sheet;
        if (!sheet) return { ok: false, error: 'actor has no sheet' };
        if (sheet.rendered) await sheet.close();
        await sheet.render({ force: true });
        while (!sheet.rendered && Date.now() - started < 10000) await new Promise((r) => setTimeout(r, 50));
        const ok = sheet.rendered === true;
        const sheetClass = sheet.constructor?.name ?? null;
        await sheet.close();
        return { ok, sheetClass, ms: Date.now() - started, error: ok ? null : 'sheet did not render within 10 s' };
      } catch (err) {
        return { ok: false, error: `${err?.name ?? 'Error'}: ${err?.message ?? err}`, ms: Date.now() - started };
      }
    },
    download(filename, data) {
      const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
      globalThis.foundry.utils.saveDataToFile(text, 'application/json', filename);
    }
  };
  return host;
}
