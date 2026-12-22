// Shared PRQ helpers (census + index builder): mechanically checkable facts in prerequisite TEXT and STRUCTURE, and the clause-bag comparison used to rank
// text differences. Pure functions; nothing here decides which representation is right (that needs the printed source: rules register PRQ-SRC-*).
const ABIL = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };

export const textFacts = (txt) => {
  const f = { attr: {}, bab: null };
  for (const m of String(txt ?? '').matchAll(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+(\d+)/gi)) f.attr[ABIL[m[1].toLowerCase()]] = Number(m[2]);
  const b = /Base Attack Bonus\s*\+?(\d+)/i.exec(txt ?? '');
  if (b) f.bab = Number(b[1]);
  return f;
};

export const structFacts = (st) => {
  const f = { attr: {}, bab: null };
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') {
      if (x.type === 'attribute' && x.ability) f.attr[x.ability] = Number(x.min ?? x.value);
      if (x.type === 'bab') f.bab = Number(x.min ?? x.value);
      Object.values(x).forEach(walk);
    }
  };
  walk(st);
  return f;
};

/** Names of feat/talent leaves and the count of trained-skill leaves in a structure. */
const structRefs = (st) => {
  const names = new Set(); const skillRefs = []; const species = new Set(); let skills = 0;
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') {
      if ((x.type === 'feat' || x.type === 'talent') && x.name) names.add(String(x.name).toLowerCase());
      if (x.type === 'species') for (const s of [x.species].flat()) if (s) species.add(String(s).toLowerCase());
      if (x.type === 'skillTrained') { skills += 1; skillRefs.push(String(x.skill ?? '')); }
      Object.values(x).forEach(walk);
    }
  };
  walk(st);
  return { names, skills, skillRefs, species };
};

/** Prerequisite clauses of a text (comma / semicolon / "and" separated), trimmed, trailing period removed. */
export const textClauses = (txt) => String(txt ?? '').split(/[,;]|\band\b/i).map((c) => c.trim().replace(/\.$/, '').trim()).filter(Boolean);

/**
 * Text clauses that no structure leaf can represent: everything left after the ability, BAB, trained-skill, feat, talent and species clauses
 * the structure carries ("Rage Species Trait", "Droid", "Weapon Focus (Chosen Weapon)", a Force power). The grammar has no leaf for these, so
 * a structure beside such a clause is incomplete. Leaf names are removed first because some contain "and" ("Strike and Run").
 */
const unrepresentedClauses = (text, { names, species }) => {
  let rest = String(text ?? '');
  for (const name of [...names, ...species].sort((a, b) => b.length - a.length)) rest = rest.replace(new RegExp(`(?<![a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'ig'), ' ');
  return textClauses(rest).flatMap((c) => c.split(/\bor\b/i)).map((c) => c.trim())
    .filter((c) => c && !/^(none|or)$/i.test(c))
    .filter((c) => !/^(strength|dexterity|constitution|intelligence|wisdom|charisma)\s+\d+$/i.test(c) && !/^base attack bonus\s*\+?\d+$/i.test(c) && !/^trained in\b/i.test(c));
};

/**
 * Differences between the checkable facts of the text and of the structure (empty = no mechanically visible disagreement).
 * Checked facts: ability minimums, BAB, and (when `refs` supplies the canonical feat/talent name sets) every clause that EXACTLY names
 * a canonical feat or talent, plus the number of "Trained in ..." clauses. A structure that omits any of them is incomplete. This is
 * validation only: a disagreement demotes a record from COMPILED (the runtime then evaluates the full prerequisite text), it never
 * makes anything eligible and never adds a requirement to a structure.
 */
export function textStructureDisagreements(text, structure, refs = null) {
  const t = textFacts(text), q = structFacts(structure), out = [];
  for (const k of new Set([...Object.keys(t.attr), ...Object.keys(q.attr)])) {
    if (t.attr[k] !== q.attr[k]) out.push(`${k.toUpperCase()}: text ${t.attr[k] ?? 'absent'} vs structure ${q.attr[k] ?? 'absent'}`);
  }
  if (t.bab !== q.bab) out.push(`BAB: text ${t.bab ?? 'absent'} vs structure ${q.bab ?? 'absent'}`);
  if (refs) {
    const { names, skills, skillRefs, species } = structRefs(structure);
    const clauses = textClauses(text);
    for (const clause of clauses) {
      const key = clause.toLowerCase();
      if ((refs.feats?.has(key) || refs.talents?.has(key)) && !names.has(key)) out.push(`prerequisite "${clause}": in text, absent from structure`);
    }
    const named = new Set(clauses.map((c) => c.toLowerCase()).filter((c) => refs.feats?.has(c) || refs.talents?.has(c)));
    for (const clause of unrepresentedClauses(text, { names, species })) {
      if (!named.has(clause.toLowerCase())) out.push(`clause "${clause}": no structure leaf represents it`);
    }
    const trained = clauses.filter((c) => /^trained in\b/i.test(c)).length;
    if (trained > skills) out.push(`trained skills: text ${trained} vs structure ${skills}`);
    if (refs.skills) {
      for (const ref of skillRefs) if (!refs.skills.has(ref.toLowerCase())) out.push(`skill "${ref}": structure names no canonical skill`);
    }
  }
  return out;
}

export const clauseBag = (x) => String(x ?? '').toLowerCase().replace(/\b(feat|skill|the|trained in|with|an?)\b/g, ' ').replace(/[^a-z0-9+]+/g, ' ').split(' ').filter(Boolean).sort().join(' ');
