/**
 * SWSE Playtest Bot — GM-only QA Console (test world only).
 *
 * TEST TOOLING ONLY. Not registered anywhere in production: no sidebar button, sheet control, setting or hook. It is
 * opened from a GM macro in the owner's development checkout (tools/ never ships in a release package):
 *
 *   const { openPlaytestConsole } = await import('/systems/foundryvtt-swse/tools/playtest-bot/live/qa-console.mjs');
 *   openPlaytestConsole();
 *
 * Every mutation path is refused by the runner unless the user is a GM, the operator typed this world's id, the
 * house-rule profile matches, and (only if an allowlist file exists) the world is listed in it. Suites that are not
 * built are shown as such, never as passing.
 */

import { createFoundryHost } from './foundry-host.mjs';
import { createLiveRunner, RUN_MODE } from './live-runner.mjs';
import { SUPPORTED_COUNTS, STATUS, SUITE } from '../core/scenario.mjs';
import { checkWorldGuard, scanHouseRules } from '../core/guards.mjs';

const ApplicationV2 = globalThis.foundry?.applications?.api?.ApplicationV2;

/** What each suite can do in each mode today (Addendum 01 §6). Never shown green unless implemented. */
export const SUITE_AVAILABILITY = Object.freeze([
  { suite: 'Randomized Character Creation', fast: 'AVAILABLE', ui: 'NOT_IMPLEMENTED (Phase C, external Playwright runner)' },
  { suite: 'Level-Up Progression', fast: 'AVAILABLE (base L1->5 and deep L5->10->15; continues a finalize-mode chargen run; needs the D-10 fix served)', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Character Sheet Validation', fast: 'PARTIAL (sheet reopen after finalize only)', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Application Testing', fast: 'NOT_IMPLEMENTED', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Combat Mechanics', fast: 'NOT_IMPLEMENTED', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Skills, Feats, Talents, and Force', fast: 'NOT_IMPLEMENTED', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Equipment and Economy', fast: 'NOT_IMPLEMENTED', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Vehicles and Crew', fast: 'NOT_IMPLEMENTED', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Multiplayer and Permissions', fast: 'NOT_IMPLEMENTED', ui: 'NOT_IMPLEMENTED' },
  { suite: 'Performance and Endurance', fast: 'PARTIAL (per-scenario durations recorded)', ui: 'NOT_IMPLEMENTED' }
]);

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function summarizeRun(run) {
  const chargen = (run?.results ?? []).filter((r) => r.suite === SUITE.CHARGEN);
  const by = (s) => chargen.filter((r) => r.status === s).length;
  return { total: run?.catalog?.denominators?.[SUITE.CHARGEN] ?? chargen.length, pass: by(STATUS.PASS), fail: by(STATUS.FAIL), blocked: by(STATUS.BLOCKED), skipped: by(STATUS.SKIPPED) };
}

class PlaytestQaConsole extends (ApplicationV2 ?? class {}) {
  static DEFAULT_OPTIONS = {
    id: 'swse-playtest-qa-console',
    classes: ['swse-playtest-qa-console'],
    window: { title: 'SWSE Playtest Bot — QA Console (test world only)', resizable: true },
    position: { width: 760, height: 720 },
    actions: {
      check: function () { return this.onCheck(); },
      capture: function () { return this.onCapture(); },
      rescan: function () { return this.onRescan(); },
      run: function () { return this.onRun(); },
      stop: function () { this.stopRequested = true; this.log('Stop requested: the current scenario finishes, the rest are listed as OPERATOR_STOPPED.'); },
      replay: function () { return this.onRun({ replay: true }); },
      rerunFailures: function () { return this.onRun({ rerunFailures: true }); },
      levelupBase: function () { return this.onLevelup([SUITE.LEVELUP_BASE]); },
      levelupDeep: function () { return this.onLevelup([SUITE.LEVELUP_DEEP]); },
      verifyReload: function () { return this.onVerifyReload(); },
      recovery: function () { return this.onRecovery(); },
      cleanup: function () { return this.onCleanup(); },
      exportRun: function () { return this.onExport(); }
    }
  };

  constructor(options = {}) {
    super(options);
    this.host = createFoundryHost();
    this.runner = createLiveRunner(this.host);
    this.busy = false;
    this.stopRequested = false;
    this.lines = [];
  }

  field(name) { return this.element?.querySelector(`[name="${name}"]`)?.value?.trim() ?? ''; }
  log(text) {
    this.lines.push(`${new Date().toLocaleTimeString()}  ${text}`);
    const pre = this.element?.querySelector('.qa-log');
    if (pre) { pre.textContent = this.lines.slice(-400).join('\n'); pre.scrollTop = pre.scrollHeight; }
  }

  async _renderHTML() {
    const runs = this.runner.store.listRuns().slice().reverse();
    const rows = SUITE_AVAILABILITY.map((s) => `<tr><td>${esc(s.suite)}</td><td>${esc(s.fast)}</td><td>${esc(s.ui)}</td></tr>`).join('');
    const runOptions = runs.map((id) => { const r = this.runner.store.loadRun(id); const s = summarizeRun(r); return `<option value="${esc(id)}">${esc(id)} — ${s.pass}/${s.total} PASS${r?.partial ? ' (partial)' : ''}</option>`; }).join('');
    const counts = SUPPORTED_COUNTS.map((c) => `<option value="${c}">${c}</option>`).join('');
    const div = document.createElement('div');
    div.className = 'qa-console-body';
    div.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:8px;height:100%;overflow:auto;font-size:13px;';
    div.innerHTML = `
      <p><strong>Fast Mode</strong> drives the real rendered progression shell and earns FOUNDRY_TESTED. It is not a UI test.
      Use a disposable test world only. Results never count as passing unless Confirm finalized, persisted and verified.</p>
      <fieldset><legend>Run</legend>
        <label>World (pre-filled with this world; runs only touch it) <input name="confirmWorld" value="${esc(globalThis.game?.world?.id ?? '')}"></label>
        <label>Seed <input name="seed" value="20261216" size="10"></label>
        <label>Characters <select name="count">${counts}</select></label>
        <label>Mode <select name="mode"><option value="${RUN_MODE.PROBE}">probe (no Confirm, no writes)</option><option value="${RUN_MODE.FINALIZE}">finalize (creates tagged test actors)</option></select></label>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" data-action="check">Check environment</button>
          <button type="button" data-action="run">Run smoke/selected chargen</button>
          <button type="button" data-action="stop">Stop after current scenario</button>
          <label>Scenario <input name="scenario" placeholder="A-017" size="6"></label>
          <button type="button" data-action="replay">Reproduce scenario by seed</button>
        </div>
      </fieldset>
      <fieldset><legend>Stored runs (this browser)</legend>
        <select name="runId" style="width:100%">${runOptions}</select>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" data-action="levelupBase">Run level-up: base (L1→5)</button>
          <button type="button" data-action="levelupDeep">Run level-up: deep (L5→10→15)</button>
          <button type="button" data-action="rerunFailures">Rerun failures</button>
          <button type="button" data-action="verifyReload">Verify after reload</button>
          <button type="button" data-action="exportRun">Export results</button>
          <button type="button" data-action="recovery">Recovery scan</button>
          <label>Cleanup <select name="policy"><option value="none">none</option><option value="passed-only">passed-only</option><option value="all-owned">all-owned (failures kept)</option></select></label>
          <button type="button" data-action="cleanup">Clean up owned test actors</button>
        </div>
      </fieldset>
      <fieldset><legend>Setup</legend>
        <button type="button" data-action="rescan">Rescan house rules</button>
        <button type="button" data-action="capture">Save scanned rules as a shared baseline file (optional; downloads a file to commit)</button>
      </fieldset>
      <details><summary>Suite availability</summary><table><tr><th>Suite</th><th>Fast Mode</th><th>UI Mode</th></tr>${rows}</table></details>
      <pre class="qa-log" style="flex:1;min-height:180px;white-space:pre-wrap;background:rgba(0,0,0,.25);padding:6px;overflow:auto;">${esc(this.lines.slice(-400).join('\n'))}</pre>`;
    return div;
  }

  _replaceHTML(result, content) {
    // Keep what the operator typed (world confirmation, seed, mode, selections) across re-renders.
    const typed = new Map([...content.querySelectorAll('[name]')].map((el) => [el.name, el.value]));
    content.replaceChildren(result);
    for (const el of content.querySelectorAll('[name]')) {
      if (!typed.has(el.name)) continue;
      const value = typed.get(el.name);
      if (el.tagName === 'SELECT' && ![...el.options].some((o) => o.value === value)) continue;
      el.value = value;
    }
  }

  /** Scan the house rules as soon as the console opens (owner direction 2026-12-17). */
  async _onFirstRender(context, options) {
    await super._onFirstRender?.(context, options);
    this.onRescan();
  }

  /**
   * Scan HouseRuleService.getAll(). With no committed profile the scan is the baseline for runs started from this console;
   * a committed CAPTURED profile still takes precedence. Read-only: no setting is changed.
   */
  onRescan() {
    return this.guarded('house-rule scan', async () => {
      const [values, defaults, env, committed] = await Promise.all([this.host.houseRules(), this.host.houseRuleDefaults(), this.host.environment(), this.host.loadProfile()]);
      this.baseline = scanHouseRules({ values, defaults, capturedFrom: { worldId: env.worldId, foundryVersion: env.foundryVersion, foundryBuild: env.foundryBuild, swseVersion: env.swseVersion, scannedAt: new Date().toISOString() } });
      const nonDefault = this.baseline.nonDefault ?? [];
      this.log(`House rules scanned: ${Object.keys(values).length} settings in world ${env.worldId} (fingerprint ${this.baseline.fingerprint}).`);
      if (committed?.status === 'CAPTURED') {
        this.log(`A committed baseline profile (${committed.profileId}) exists and takes precedence; runs are refused if the world differs from it.`);
      } else {
        this.log('No committed baseline profile: this scan is the baseline for runs from this console. A rule changed during a run stops it; press "Rescan house rules" after an intended change.');
      }
      if (!nonDefault.length) this.log('All house rules are at their system defaults.');
      else {
        this.log(`${nonDefault.length} house rule(s) differ from the system defaults (recorded in every run report):`);
        for (const d of nonDefault.slice(0, 40)) this.log(`  ${d.key}: ${JSON.stringify(d.value)} (default ${JSON.stringify(d.default)})`);
        if (nonDefault.length > 40) this.log(`  … and ${nonDefault.length - 40} more (see the exported run)`);
      }
      // Readiness: the same checks a run performs, so the console says up front whether Run will work.
      const c = await this.runner.checks({ confirmedWorldId: this.field('confirmWorld'), mode: this.field('mode') || RUN_MODE.PROBE, sessionBaseline: this.baseline });
      this.log(`World ${c.environment.worldId} · Foundry ${c.environment.foundryVersion} build ${c.environment.foundryBuild} · SWSE ${c.environment.swseVersion}.`);
      this.log(c.ok ? 'Ready: press "Run" (probe walks every step without saving; switch the mode to finalize to create test actors).' : `Not ready: ${c.problems.join(' | ')}`);
    });
  }

  async guarded(label, fn) {
    if (this.busy) { this.log(`Busy: ${label} ignored.`); return; }
    this.busy = true;
    try { await fn(); } catch (err) { this.log(`${label} failed: ${err?.message ?? err}`); console.error('[PlaytestQaConsole]', err); } finally { this.busy = false; }
  }

  onCheck() {
    return this.guarded('check', async () => {
      const c = await this.runner.checks({ confirmedWorldId: this.field('confirmWorld'), mode: this.field('mode') || RUN_MODE.PROBE, sessionBaseline: this.baseline ?? null });
      this.log(`House-rule baseline: ${c.profileSource ?? 'none'}${c.profileId ? ` (${c.profileId})` : ''}.`);
      this.log(`World ${c.environment.worldId} · Foundry ${c.environment.foundryVersion} build ${c.environment.foundryBuild} · SWSE ${c.environment.swseVersion} · commit ${c.environment.gitSha}`);
      this.log(c.ok ? 'Environment OK: runs are allowed.' : `Refused: ${c.problems.join(' | ')}`);
      for (const d of c.profileCheck.differences ?? []) this.log(`  setting ${d.key}: profile ${JSON.stringify(d.expected)} vs world ${JSON.stringify(d.actual)}`);
    });
  }

  onCapture() {
    return this.guarded('capture', async () => {
      const env = await this.host.environment();
      const guard = checkWorldGuard({ worldId: env.worldId, isGM: this.host.isGM(), allowlist: await this.host.loadAllowlist(), confirmedWorldId: this.field('confirmWorld') });
      if (!guard.allowed) { this.log(`Capture refused: ${guard.problems.join(' | ')}`); return; }
      const profile = await this.host.captureProfile();
      this.host.download('baseline-fresh-world.profile.json', profile);
      this.log(`Captured ${Object.keys(profile.values).length} settings (fingerprint ${profile.fingerprint}). Commit the downloaded file as tools/playtest-bot/profiles/baseline-fresh-world.profile.json. Nothing was changed in the world.`);
    });
  }

  onRun({ replay = false, rerunFailures = false } = {}) {
    return this.guarded('run', async () => {
      let runSeed = this.field('seed') || '20261216';
      let count = Number(this.field('count') || 5);
      let scenarioIds = null;
      if (replay) {
        const id = this.field('scenario');
        if (!/^A-\d{3}$/.test(id)) { this.log('Enter a chargen scenario id such as A-017.'); return; }
        scenarioIds = [id];
      }
      if (rerunFailures) {
        const prev = this.runner.store.loadRun(this.field('runId'));
        if (!prev) { this.log('Select a stored run first.'); return; }
        runSeed = prev.catalog.runSeed; count = prev.catalog.count;
        scenarioIds = prev.results.filter((r) => r.suite === SUITE.CHARGEN && (r.status === STATUS.FAIL || r.status === STATUS.BLOCKED)).map((r) => r.scenarioId);
        if (!scenarioIds.length) { this.log('That run has no failed or blocked chargen scenarios.'); return; }
      }
      this.stopRequested = false;
      const mode = this.field('mode') || RUN_MODE.PROBE;
      this.log(`Starting ${mode} run: seed ${runSeed}, ${count} characters${scenarioIds ? `, only ${scenarioIds.join(', ')}` : ''}.`);
      const out = await this.runner.run({
        sessionBaseline: this.baseline ?? null,
        runSeed, count, mode, scenarioIds,
        confirmedWorldId: this.field('confirmWorld'),
        shouldStop: () => this.stopRequested,
        onProgress: (p) => this.log(p.status ? `  ${p.scenarioId} ${p.status}${p.reason ? ` ${p.reason}` : ''}` : `  ${p.scenarioId} running (${p.index + 1}/${p.total})…`)
      });
      if (out.refused) { this.log(`Refused: ${out.problems.join(' | ')}`); return; }
      const s = summarizeRun(out.run);
      this.log(`Done ${out.run.runId}: ${s.pass}/${s.total} PASS, ${s.fail} FAIL, ${s.blocked} BLOCKED, ${s.skipped} SKIPPED (${Math.round(out.run.durationMs / 1000)} s).`);
      for (const r of out.run.results.filter((x) => x.suite === SUITE.CHARGEN && x.status !== STATUS.PASS && x.reason !== 'NOT_SELECTED')) this.log(`  ${r.scenarioId} ${r.status} ${r.reason ?? ''}: ${r.detail ?? ''}`);
      if (mode === RUN_MODE.FINALIZE) this.log('Next: reload the world (F5), reopen this console and press "Verify after reload", then "Export results".');
      this.render();
    });
  }

  onLevelup(suites) {
    return this.guarded('level-up', async () => {
      const runId = this.field('runId');
      if (!runId) { this.log('Select a finalize-mode chargen run first.'); return; }
      this.stopRequested = false;
      this.log(`Level-up ${suites.join(' + ')} on ${runId}: one real LevelupShell session per slot, actors advance in level order.`);
      const out = await this.runner.runLevelup({
        sessionBaseline: this.baseline ?? null,
        runId, suites,
        confirmedWorldId: this.field('confirmWorld'),
        shouldStop: () => this.stopRequested,
        onProgress: (p) => this.log(p.status ? `  ${p.scenarioId} ${p.label} ${p.status}${p.reason ? ` ${p.reason}` : ''}` : `  ${p.scenarioId} ${p.label} running…`)
      });
      if (out.refused) { this.log(`Refused: ${out.problems.join(' | ')}`); return; }
      for (const suite of suites) {
        const rs = out.run.results.filter((r) => r.suite === suite);
        this.log(`${suite}: ${rs.filter((r) => r.status === STATUS.PASS).length}/${out.run.catalog.denominators[suite]} PASS (this pass ran ${out.ran.filter((r) => r.suite === suite).length}).`);
        for (const r of rs.filter((x) => x.status === STATUS.FAIL)) this.log(`  ${r.scenarioId} ${r.reason}: ${r.detail ?? ''}`);
      }
      this.log('Next: reload the world (F5), reopen this console, "Verify after reload", then "Export results".');
      this.render();
    });
  }

  onVerifyReload() {
    return this.guarded('verify', async () => {
      const out = await this.runner.verifyAfterReload(this.field('runId'));
      if (out.refused) { this.log(`Refused: ${out.problems.join(' | ')}`); return; }
      this.log(`Reload verification ${out.run.reloadVerification.status}: ${out.checked.filter((c) => c.identical).length}/${out.checked.length} actors identical.`);
      for (const c of out.checked.filter((x) => !x.identical)) this.log(`  ${c.scenarioId} ${c.actorId}: ${c.differences.map((d) => d.key).join(', ')}`);
    });
  }

  onRecovery() {
    return this.guarded('recovery', async () => {
      const scan = this.runner.recoveryScan();
      this.log(`Recovery: ${scan.pending.length} untagged finalize window(s), ${scan.claimed.length} claimed actor(s), ${scan.suspects.length} unclaimed name match(es).`);
      for (const p of scan.pending) this.log(`  pending ${p.runId} ${p.scenarioId} actor ${p.actorId ?? '?'} finalizeKnown=${p.finalizeKnown}`);
      for (const c of scan.claimed.filter((x) => x.ownership !== 'OWNED_TAGGED')) this.log(`  ${c.ownership} ${c.actorId} ${c.name}: ${c.reason ?? ''}`);
      for (const s of scan.suspects) this.log(`  UNPROVEN ${s.actorId} ${s.name}: never deleted automatically`);
    });
  }

  onCleanup() {
    return this.guarded('cleanup', async () => {
      const out = await this.runner.cleanup(this.field('runId'), { policy: this.field('policy') || 'none', confirmedWorldId: this.field('confirmWorld') });
      if (out.refused) { this.log(`Refused: ${out.problems.join(' | ')}`); return; }
      this.log(`Cleanup: deleted ${out.deleted.length}, kept ${out.kept.length}.`);
      for (const k of out.kept) this.log(`  kept ${k.actorId} ${k.name} (${k.ownership}): ${k.reason}`);
    });
  }

  onExport() {
    return this.guarded('export', async () => {
      const runId = this.field('runId');
      const bundle = this.runner.exportRun(runId);
      if (!bundle) { this.log('Select a stored run first.'); return; }
      this.host.download(`${runId}.run.json`, bundle);
      this.log(`Exported ${runId}.run.json. Render it with: node tools/playtest-bot/report/import-run.mjs <file>`);
    });
  }
}

export function openPlaytestConsole() {
  if (!ApplicationV2) throw new Error('Foundry ApplicationV2 is not available');
  if (globalThis.game?.user?.isGM !== true) { globalThis.ui?.notifications?.warn?.('The Playtest Bot console is GM-only.'); return null; }
  const app = new PlaytestQaConsole();
  app.render({ force: true });
  return app;
}
