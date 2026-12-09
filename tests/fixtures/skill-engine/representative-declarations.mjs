// Skill Engine contract fixtures — one representative SkillEffect declaration per source type (owner requirement, Stage B1 review K.4).
// CONTRACT-SHAPE FIXTURES, NOT RULES CERTIFICATION: each value is copied from the named repository record (and, where noted, from
// source evidence already recorded in the master audit). Identity is the record's canonical id, never its display name.
export const REPRESENTATIVE_DECLARATIONS = Object.freeze([
  {
    // Feat — Wary Sentries (packs/feats.db 0053d97632b02e4a): "+3 competence bonus to perception checks". Team-feat ally scaling as
    // recorded in the master audit (P0-201, Galaxy at War printed p.29): +1 per qualifying ally with the same feat, total capped at +7.
    // The ally count is a declared/verified context fact, never inferred from token presence.
    schema: 1, kind: 'bonus',
    source: { identity: '0053d97632b02e4a', documentType: 'feat', ruleId: 'wary-sentries-team-skill-bonus' },
    scope: { skill: 'perception' },
    value: 3, type: 'competence',
    scaling: { fact: 'alliesWithFeat(0053d97632b02e4a)', per: 1, max: 4 }
  },
  {
    // Talent — Improved Stealth (packs/talents.db 073115894cad8cf9): "You may choose to reroll any Stealth check, but the result of the
    // reroll must be accepted, even if it is worse."
    schema: 1, kind: 'reroll',
    source: { identity: '073115894cad8cf9', documentType: 'talent', ruleId: 'improved-stealth' },
    scope: { skill: 'stealth' },
    outcome: 'mustAccept', trigger: 'always'
  },
  {
    // Species — Advozse, Heightened Awareness (packs/species.db species-advozse, canonical trait rule heightened-awareness-rule-0):
    // "May reroll any Perception check but must keep the new result, even if worse."
    schema: 1, kind: 'reroll',
    source: { identity: 'species-advozse', documentType: 'species', ruleId: 'heightened-awareness-rule-0' },
    scope: { skill: 'perception' },
    outcome: 'mustAccept', trigger: 'always'
  },
  {
    // Equipment — Aural Amplifier (packs/equipment-security.db detect-aural-amplifier, skill hook): "+5 Equipment bonus to Perception
    // checks made to listen", requiresEquipped.
    schema: 1, kind: 'bonus',
    source: { identity: 'detect-aural-amplifier', documentType: 'equipment', ruleId: 'aural-amplifier-listen' },
    scope: { skill: 'perception', skillUse: 'listen' },
    when: [{ fact: 'equipped' }],
    value: 5, type: 'equipment'
  }
]);
