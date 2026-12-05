/**
 * SWSE Language Progression Module
 * Option A: Classic SWSE rules integrated with the Progression Engine.
 * Helper-only: this module performs no writes and registers no hooks.
 */

export class SWSELanguageModule {
  static NAME = 'swse-language-module';
  // F-PRG-020: the never-called init(), its progression/updateActor listeners and the chargen/level-up/actor-update language writers were removed.
  // Languages are written by the progression plan builders (SkillsLanguagesPlanBuilder); only the static helpers below are consumed.
  static CHOICE_TOKEN = 'CHOOSE_LANGUAGE';
  static LINGUIST_TOKEN = 'FEAT_LINGUIST';
  static SPEAK_TOKEN = 'SKILL_SPEAK_LANGUAGE';
  static _getSpeciesLanguages(actor) {
    const species = actor.system?.species ?? actor.system?.details?.species ?? undefined;
    if (!species) {return [];}
    if (Array.isArray(species.languages)) {return species.languages;}
    return actor.system?.languages ?? [];
  }
  static _getIntMod(actor) {
    const int = foundry.utils.getProperty(actor, 'system.attributes.int') || {};
    const mod = Number(int?.mod ?? int?.value ?? 0);
    if (Math.abs(mod) > 10) {return Math.floor((mod - 10) / 2);}
    return Math.floor(mod);
  }
  static _normalizeLanguages(list) {
    if (!Array.isArray(list)) {return [];}
    return list.map(l => (typeof l === 'string' ? l.trim() : (l?.name ?? String(l))).trim()).filter(Boolean);
  }
  static _dedupe(list) {
    const seen = new Set();
    const out = [];
    for (const l of list) {
      if (!seen.has(l)) {
        seen.add(l);
        out.push(l);
      }
    }
    return out;
  }
}
