/* ============================================================================
   THEME INITIALIZATION — LEGACY ADAPTER
   ============================================================================

   DEPRECATED AS A SETTINGS OWNER.
   registerSystemSettings() owns player-facing sheetTheme/sheetMotionStyle.
   This file only preserves the hidden uiTheme compatibility object for older
   controls that still import ThemeManager directly.
*/

import { ThemeManager } from './ThemeManager.js';

// F-INF-003: the hidden uiTheme compatibility setting is registered once, in scripts/core/settings.js (identical default; this duplicate was removed).

Hooks.once('ready', () => {
  ThemeManager.loadFromSettings();
});
