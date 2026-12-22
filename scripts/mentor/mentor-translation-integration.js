/**
 * Mentor Dialogue Aurebesh Translation Integration
 * Hooks AurebeshTranslator into the mentor dialogue rendering pipeline
 *
 * Usage:
 *   // In mentor-chat-dialog.js rendering:
 *   const translated = await MentorTranslationIntegration.render({
 *     text: mentorResponse.advice,
 *     container: messageElement,
 *     mentor: mentorName,
 *     topic: topicKey
 *   });
 */

import { AurebeshTranslator } from "/systems/foundryvtt-swse/scripts/ui/dialogue/aurebesh-translator.js";
import { TRANSLATION_PRESETS, MENTOR_PRESET_MAP } from "/systems/foundryvtt-swse/scripts/ui/dialogue/translation-presets.js";

function mentorTrace(...args) {
  if (globalThis.SWSE_MENTOR_TRACE === true) {
    try { console.debug(...args); } catch (_err) {}
  }
}

export class MentorTranslationIntegration {
  /**
   * Settings for Aurebesh translation
   */
  static settings = {
    enabled: true,
    enabledByDefault: true,
    skipOnClick: true,
    preserveText: true // Keep original text for copy/paste
  };

  /**
   * Mentor → preset mapping
   * Customize which mentor uses which Aurebesh style
   */
  static MENTOR_PRESET_MAP = {
    'jedi-master': 'mentor',      // Wise, measured
    'sith-lord': 'sith',           // Aggressive, dangerous
    'protocol-droid': 'droid',     // Clinical, precise
    'holocron': 'holocron',        // Ancient, mystical
    'force-vision': 'forcevision', // Ethereal, fragmented
    // Add more mappings as needed
    default: 'mentor'
  };

  /**
   * Render mentor dialogue with optional Aurebesh translation
   * @param {Object} options
   * @param {string} options.text - English dialogue text
   * @param {HTMLElement} options.container - Element to render into
   * @param {string} options.mentor - Mentor name/key
   * @param {string} options.topic - Dialogue topic key
   * @param {Function} options.onComplete - Callback when complete
   * @param {boolean} options.revealed - Show the finished translated line at once (a line already read)
   * @param {boolean} options.force - Force enable translation (ignores settings)
   * @returns {Promise<HTMLElement>} Rendered element
   */
  static async render(options) {
    const {
      text,
      container,
      mentor = 'default',
      topic = 'default',
      onComplete = () => {},
      force = false,
      signal = null,
      durationMs = null,
      revealed = false
    } = options;

    if (signal?.aborted) return container;

    // [DEBUG] Translation render tracking
    mentorTrace('[SWSE Translation Debug] MentorTranslationIntegration.render() called', {
      text_length: text?.length ?? 0,
      text_first_40: text?.slice?.(0, 40) ?? '(null)',
      container_exists: !!container,
      container_tag: container?.tagName ?? '(null)',
      mentor,
      force,
    });

    if (!text || !container) {
      mentorTrace('[SWSE Translation Debug] MentorTranslationIntegration: missing text or container', {
        text_empty: !text,
        container_null: !container,
      });
      console.warn('MentorTranslationIntegration: missing text or container');
      return container;
    }

    // Check if translation is enabled
    let userFlagValue = true; // Default to enabled
    try {
      userFlagValue = game.user?.getFlag?.(game.system.id, 'mentorTranslationEnabled') !== false;
    } catch (err) {
      // Flag scope may not be available yet, default to enabled
      console.warn('MentorTranslationIntegration: Could not access user flag, defaulting to enabled', err);
    }

    const enabled = force || (this.settings.enabled && userFlagValue);

    // [DEBUG] Translation enabled state
    mentorTrace('[SWSE Translation Debug] MentorTranslationIntegration translation enabled check', {
      enabled,
      force,
      settings_enabled: this.settings.enabled,
      userFlagValue,
    });

    if (!enabled) {
      // Just render plain text
      mentorTrace('[SWSE Translation Debug] Translation DISABLED — rendering plain text', {
        text_length: text.length,
      });
      if (signal?.aborted) return container;
      this.cancel(container);
      container.textContent = text;
      onComplete();
      return container;
    }

    // Cancel before clearing: replaceChildren() removed the previous wrapper but
    // left its reveal loop running, so the superseded line kept animating into a
    // detached node and racing the new one.
    this.cancel(container);
    container.replaceChildren();

    if (signal?.aborted) return container;

    // Get preset for this mentor
    const preset = this._getPresetForMentor(mentor);

    // Load CSS if not already loaded
    await this._ensureCSSLoaded();

    // [DEBUG] About to render with translation
    mentorTrace('[SWSE Translation Debug] About to call AurebeshTranslator.render()', {
      text_length: text.length,
      preset,
      container_tag: container.tagName,
    });

    // Render with translation
    const result = await AurebeshTranslator.render({
      text,
      container,
      preset,
      signal,
      durationMs,
      revealed,
      onComplete: () => {
        // Add data attributes for tracking
        container.dataset.mentor = mentor;
        container.dataset.topic = topic;
        container.dataset.preset = preset;

        // [DEBUG] onComplete callback
        mentorTrace('[SWSE Translation Debug] AurebeshTranslator.render() onComplete callback fired');

        onComplete();
      },
      enableSkip: true
    });

    // [DEBUG] Translation render completed
    mentorTrace('[SWSE Translation Debug] MentorTranslationIntegration.render() completed', {
      result_tag: result?.tagName ?? '(null)',
    });

    return result;
  }

  /**
   * Render without translation (plain text)
   */
  static renderPlain(text, container, onComplete = () => {}) {
    if (!text || !container) {return container;}
    container.textContent = text;
    onComplete();
    return container;
  }

  /**
   * Get preset for mentor
   * @private
   */
  static normalizeMentorKey(mentor) {
    // CRITICAL FIX: Normalize mentor string (was calling itself recursively!)
    const key = (mentor || '').toString().toLowerCase().trim();

    // Return the canonical map key if we can match it.
    if (MENTOR_PRESET_MAP[key]) return key;

    for (const name of Object.keys(MENTOR_PRESET_MAP)) {
      if (!name || name === 'default') continue;
      if (key.includes(name)) return name;
    }

    // Fall back to a stable, internal-only token.
    return 'default';
  }

  
  static _getPresetForMentor(mentor) {
    const key = this.normalizeMentorKey(mentor);
    const mapped = MENTOR_PRESET_MAP[key] ?? MENTOR_PRESET_MAP.default ?? 'mentor';
    return TRANSLATION_PRESETS[mapped] ? mapped : 'mentor';
  }

  /**
   * Ensure dialogue CSS is loaded
   * @private
   */
  static async _ensureCSSLoaded() {
    if (document.getElementById('swse-dialogue-effects-css')) {
      return; // Already loaded
    }

    const link = document.createElement('link');
    link.id = 'swse-dialogue-effects-css';
    link.rel = 'stylesheet';
    link.href = '/systems/foundryvtt-swse/scripts/ui/dialogue/dialogue-effects.css';
    document.head.appendChild(link);

    // Wait for CSS to load
    return new Promise(resolve => {
      link.onload = resolve;
      link.onerror = resolve; // Resolve even if it fails
      setTimeout(resolve, 100); // Fallback timeout
    });
  }

  /**
   * Escape HTML special characters
   * @private
   */
  static _escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  /**
   * Toggle translation on/off for current user
   */
  static async toggleTranslation(enabled) {
    await game.user.setFlag('foundryvtt-swse', 'mentorTranslationEnabled', enabled);
  }

  /**
   * Get translation enabled state
   */
  static isEnabled() {
    return (
      this.settings.enabled &&
      game.user?.getFlag?.(game.system.id, 'mentorTranslationEnabled') !== false
    );
  }

  /**
   * Register a custom mentor preset
   */
  static registerMentorPreset(mentorKey, preset) {
    MENTOR_PRESET_MAP[mentorKey.toLowerCase()] = preset;
  }

  /**
   * Register multiple mentor presets
   */
  static registerMentorPresets(presetMap) {
    for (const [key, preset] of Object.entries(presetMap)) {
      this.registerMentorPreset(key, preset);
    }
  }

  /**
   * Cancel ongoing translation animation
   */
  static cancel(container) {
    if (container) {
      AurebeshTranslator.cancel(container);
    }
  }
}

// Export for convenience
export { AurebeshTranslator } from "/systems/foundryvtt-swse/scripts/ui/dialogue/aurebesh-translator.js";
export { TRANSLATION_PRESETS } from "/systems/foundryvtt-swse/scripts/ui/dialogue/translation-presets.js";