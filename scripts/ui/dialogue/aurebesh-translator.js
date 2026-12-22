/**
 * SWSE Aurebesh Dialogue Translator
 *
 * Stable-glyph Aurebesh-to-Basic reveal. The canonical text is supplied by the
 * caller; this class is a presentation effect, never a translation authority.
 *
 * Ownership: MentorRecommendationController -> MentorRail ->
 * MentorTranslationIntegration -> AurebeshTranslator.
 *
 * A renderer never chooses, queues, or replaces Mentor dialogue. In particular,
 * it never asks the progression shell to repaint during an animation.
 */

import { TRANSLATION_PRESETS } from "/systems/foundryvtt-swse/scripts/ui/dialogue/translation-presets.js";

export class AurebeshTranslator {
  // An animation is owned by one container and generation. Neither a detached
  // DOM node nor a late completion callback may write into its successor.
  static _generations = new WeakMap();
  static _active = new WeakMap();

  static _stats = {
    animationsStarted: 0,
    animationsCompleted: 0,
    animationsAborted: 0,
    supersededFramesAfterAbort: 0,
  };

  /**
   * Render one already-localized line. Never blocks the Mentor's caller:
   * MentorRail.queueSpeak intentionally does not await this promise.
   *
   * @param {Object} options
   * @param {string} options.text - Final player-readable text, not a translation request.
   * @param {HTMLElement} options.container - Live text node.
   * @param {string} [options.preset] - Existing mentor personality preset.
   * @param {Function} [options.onComplete] - Fires exactly once for a visible full line.
   * @param {boolean} [options.enableSkip] - Allow click/Enter/Space to finish.
   * @param {AbortSignal} [options.signal] - Retires obsolete dialogue immediately.
   * @param {number} [options.durationMs] - Optional total reveal time (e.g. the faster survey pacing). Overrides the
   *   preset's per-glyph speed for this line only; the preset's colours and personality are unchanged.
   * @param {boolean} [options.revealed] - The line was already read: show its finished form without animating.
   * @returns {Promise<HTMLElement|undefined>}
   */
  static async render(options = {}) {
    const {
      text,
      container,
      preset = 'mentor',
      onComplete = () => {},
      enableSkip = true,
      signal = null,
      durationMs = null,
      revealed = false,
    } = options;

    if (!text || !container) {
      console.warn('AurebeshTranslator: missing text or container');
      return;
    }
    if (signal?.aborted) return;

    // Replacing an existing request must also wake an animation whose rAF has
    // paused (background tab). A generation check on the *next frame* alone is
    // not sufficient to settle its promise or release its listeners promptly.
    this._active.get(container)?.abort();
    const generation = (this._generations.get(container) ?? 0) + 1;
    this._generations.set(container, generation);
    this._stats.animationsStarted += 1;

    const localAbort = new AbortController();
    const forwardAbort = () => localAbort.abort();
    signal?.addEventListener?.('abort', forwardAbort, { once: true });
    const config = TRANSLATION_PRESETS[preset] || TRANSLATION_PRESETS.mentor;
    const isCurrent = () => !this._isSuperseded(container, generation, localAbort.signal);
    const active = { abort: () => localAbort.abort() };
    this._active.set(container, active);

    // A <span> is required inside an existing <p> mentor dialogue node.
    const wrapper = document.createElement(container.tagName === 'P' ? 'span' : 'div');
    wrapper.className = 'aurebesh-dialogue-wrapper aurebesh-dialogue-wrapper--stable';
    wrapper.dataset.revealState = 'decoding';
    const visual = document.createElement('span');
    visual.className = 'aurebesh-reveal-visual';
    visual.setAttribute?.('aria-hidden', 'true');
    const announcement = document.createElement('span');
    announcement.className = 'aurebesh-reveal-announcement';
    announcement.setAttribute?.('role', 'status');
    announcement.setAttribute?.('aria-live', 'polite');
    announcement.setAttribute?.('aria-atomic', 'true');

    const glyphs = this._buildGlyphs(visual, String(text), config);
    const pacing = this._pacing(config, glyphs.length, durationMs);
    wrapper.appendChild(visual);
    wrapper.appendChild(announcement);
    container.appendChild(wrapper);

    const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
    let finished = false;
    let skipped = false;
    let resolveStop = null;

    const finish = () => {
      // A rejected/stale line has no permission to complete or announce itself.
      if (finished || !isCurrent()) return;
      finished = true;
      glyphs.forEach(glyph => {
        glyph.classList.add('is-revealed');
        glyph.classList.remove?.('is-decoding');
      });
      wrapper.dataset.revealState = 'complete';
      wrapper.dataset.skippable = 'false';
      wrapper.classList.add('aurebesh-dialogue-wrapper--complete');
      wrapper.removeAttribute?.('role');
      wrapper.removeAttribute?.('tabindex');
      wrapper.removeAttribute?.('aria-label');
      announcement.textContent = String(text);
      this._stats.animationsCompleted += 1;
      resolveStop?.();
      onComplete();
    };

    const skip = (event) => {
      if (!enableSkip || finished || !isCurrent()) return;
      if (event?.type === 'keydown') {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
      }
      skipped = true;
      finish();
    };
    const reduceMotion = (event) => { if (event.matches) skip(); };

    if (enableSkip) {
      wrapper.dataset.skippable = 'true';
      wrapper.setAttribute?.('role', 'button');
      wrapper.setAttribute?.('tabindex', '0');
      wrapper.setAttribute?.('aria-label', 'Reveal full mentor dialogue');
      wrapper.addEventListener('click', skip);
      wrapper.addEventListener('keydown', skip);
    }
    motion?.addEventListener?.('change', reduceMotion);

    try {
      if (revealed || motion?.matches) finish();
      if (!finished) {
        await this._animateReveal(glyphs, pacing, {
          signal: localAbort.signal,
          isCurrent,
          shouldStop: () => finished || skipped,
          registerStop: resolve => { resolveStop = resolve; },
        });
      }

      if (!isCurrent()) {
        this._stats.animationsAborted += 1;
        wrapper.remove();
        return wrapper;
      }
      finish();
      return wrapper;
    } catch (err) {
      if (!isCurrent()) {
        this._stats.animationsAborted += 1;
        wrapper.remove();
        return wrapper;
      }
      console.error('AurebeshTranslator error:', err);
      // A rendering failure must still leave the full line readable.
      visual.textContent = String(text);
      finish();
      return wrapper;
    } finally {
      wrapper.removeEventListener('click', skip);
      wrapper.removeEventListener('keydown', skip);
      motion?.removeEventListener?.('change', reduceMotion);
      signal?.removeEventListener?.('abort', forwardAbort);
      if (this._active.get(container) === active) this._active.delete(container);
    }
  }

  /**
   * Build stable, overlapping source/target glyphs ONCE. Both layers take part
   * in grid intrinsic sizing, so switching fonts never changes a cell's width.
   * Spaces stay real text nodes; normal wrapping occurs between words.
   */
  static _buildGlyphs(visual, text, config) {
    const glyphs = [];
    const sourceClass = config.aurebeshClass || 'aurebesh-font';
    const targetClass = config.revealedClass || 'revealed-text';
    for (const token of text.match(/\s+|\S+/gu) ?? []) {
      if (/^\s+$/u.test(token)) {
        if (typeof document.createTextNode === 'function') {
          visual.appendChild(document.createTextNode(token));
        } else {
          // Older Foundry DOM doubles may omit createTextNode; real browsers do not.
          const space = document.createElement('span');
          space.textContent = token;
          visual.appendChild(space);
        }
        continue;
      }
      const word = document.createElement('span');
      word.className = 'aurebesh-reveal-word';
      for (const char of this._graphemes(token)) {
        const glyph = document.createElement('span');
        glyph.className = 'aurebesh-reveal-cell';
        const source = document.createElement('span');
        source.className = `aurebesh-reveal-source ${sourceClass}`;
        source.textContent = char;
        const target = document.createElement('span');
        target.className = `aurebesh-reveal-target ${targetClass}`;
        target.textContent = char;
        glyph.appendChild(source);
        glyph.appendChild(target);
        word.appendChild(glyph);
        glyphs.push(glyph);
      }
      visual.appendChild(word);
    }
    return glyphs;
  }

  /**
   * Reveal pacing. Without durationMs the preset's per-glyph speed applies (unchanged). With durationMs, a short hold
   * plus an even per-glyph rate so the whole line finishes in about that time.
   */
  static _pacing(config, glyphCount, durationMs) {
    const total = Number(durationMs);
    if (!Number.isFinite(total) || total <= 0 || glyphCount <= 0) return config;
    const holdMs = Math.min(120, Math.round(total * 0.2));
    return { ...config, holdMs, speed: Math.max(0.5, (total - holdMs) / glyphCount) };
  }

  static _graphemes(text) {
    if (typeof Intl?.Segmenter === 'function') {
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      return Array.from(segmenter.segment(text), item => item.segment);
    }
    return Array.from(text);
  }

  /**
   * One animation frame loop, no innerHTML churn. Each glyph changes its CSS
   * state once; only the current scan-edge class is moved per revealed glyph.
   */
  static _animateReveal(glyphs, config, { signal, isCurrent, shouldStop, registerStop }) {
    if (!glyphs.length || shouldStop() || !isCurrent()) return Promise.resolve();
    const speed = Math.max(0.5, Number(config.speed) || 25);
    const holdMs = Number.isFinite(config.holdMs) ? config.holdMs : Math.max(140, speed * 6);
    const now = () => globalThis.performance?.now?.() ?? Date.now();
    const started = now();
    let index = 0;
    let currentScan = null;
    let frameId = null;

    return new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (frameId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frameId);
        signal?.removeEventListener?.('abort', finish);
        resolve();
      };
      registerStop(finish);
      signal?.addEventListener?.('abort', finish, { once: true });

      const tick = (frameTime) => {
        if (settled || shouldStop() || !isCurrent() || signal?.aborted) return finish();
        const elapsed = Math.max(0, (Number.isFinite(frameTime) ? frameTime : now()) - started - holdMs);
        const target = Math.min(glyphs.length, Math.floor(elapsed / speed));
        while (index < target) {
          if (shouldStop() || !isCurrent() || signal?.aborted) return finish();
          const glyph = glyphs[index++];
          currentScan?.classList.remove?.('is-decoding');
          glyph.classList.add('is-revealed');
          // Detect a late supersession that happens at the DOM write boundary.
          // The pre-write guard above still prevents normal obsolete frames.
          if (!isCurrent() || signal?.aborted) this._stats.supersededFramesAfterAbort += 1;
          glyph.classList.add('is-decoding');
          currentScan = glyph;
        }
        if (index === glyphs.length) {
          currentScan?.classList.remove?.('is-decoding');
          return finish();
        }
        if (typeof requestAnimationFrame === 'function') {
          frameId = requestAnimationFrame(tick);
        } else {
          frameId = setTimeout(() => tick(now()), 16);
        }
      };
      tick(started);
    });
  }

  static _isSuperseded(container, generation, signal) {
    if (signal?.aborted) return true;
    if (!container || generation == null) return false;
    return this._generations.get(container) !== generation;
  }

  /** Backwards-compatible, abort-aware delay used by other translator probes. */
  static _delay(ms, signal = null) {
    if (signal?.aborted) return Promise.resolve();
    return new Promise(resolve => {
      let timer = null;
      const finish = () => {
        if (timer !== null) clearTimeout(timer);
        signal?.removeEventListener?.('abort', finish);
        resolve();
      };
      timer = setTimeout(finish, ms);
      signal?.addEventListener?.('abort', finish, { once: true });
    });
  }

  /** Cancel the active rendering and clear its container, never the shell. */
  static cancel(container) {
    if (!container) return;
    this._active.get(container)?.abort();
    this._active.delete(container);
    this._generations.set(container, (this._generations.get(container) ?? 0) + 1);
    container.replaceChildren();
  }

  static isSupported() {
    return typeof document !== 'undefined' && typeof requestAnimationFrame !== 'undefined';
  }
}
