#!/usr/bin/env node
// Skill Engine hard cutover, stage 6: reconcile packs/extraskilluses.db with its source text, data/extraskilluses.json.
//
// The one-shot populator (scripts/build/populate-extra-skill-uses.py) reduced every DC to the first number it found in the source text,
// so opposed or variable checks shipped false fixed DCs (Pick pocket "opposed: target Perception +5" became DC 5, Conceal item "size-based:
// item 1 size smaller = -5 ..." became DC 1). That number is passed to the skill check as its DC and decides the chat card's verdict. It
// also stored the source action time only as `actionTypeRaw`, which the registry does not read, so every pack-loaded Skill Use lost its
// action-cost label. Re-running the populator is not an option: it mints new random _ids.
//
// This tool edits the existing records in place, matched by `application`, and touches only these fields:
//   system.dc      the source DC when the source states a single number; otherwise null (the table supplies the DC, see dcText)
//   system.dcText  the source DC wording when it is not a single number (absent otherwise)
//   system.time    the source action time wording, verbatim
//   system.skill, system.skillLabel, system.tags   only when the source names an explicit `skill` (check-ownership corrections, e.g.
//                  master audit P0-149: Avoid Feint is an Initiative check); the label is taken from the pack's other records of that skill
//   system.trainedOnly  only when the source states an explicit `trainedOnly` (e.g. P0-152, P0-154)
//   system.take10, system.take20  only when the source states an explicit `false` (a published prohibition, enforced by takeXRule)
// Every other byte of every record is unchanged. Deterministic. `--check` fails when the pack differs from what it would write.
// A source entry carrying a fixed `packId` (a published application added from verified evidence, e.g. master audit P0-036 / P0-045 /
// P0-056 / P0-146 / P0-147) is created as a pack record when the pack lacks it, with the same field shape as the existing records.
//
// Usage: node tools/skill-engine/reconcile-extra-skill-uses.mjs --write | --check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PACK = path.join(ROOT, 'packs/extraskilluses.db');
const SOURCE = path.join(ROOT, 'data/extraskilluses.json');

/** The DC fields a source entry yields. A number is a fixed DC; any other wording is shown to the table and never parsed into a number. */
export function reconcileDcFields(sourceDc) {
  if (typeof sourceDc === 'number' && Number.isFinite(sourceDc)) return { dc: sourceDc, dcText: undefined };
  const text = String(sourceDc ?? '').trim();
  if (/^\d+$/.test(text)) return { dc: Number(text), dcText: undefined };
  return { dc: null, dcText: text || undefined };
}

export function reconcileExtraSkillUses({ packText = fs.readFileSync(PACK, 'utf8'), source = JSON.parse(fs.readFileSync(SOURCE, 'utf8')) } = {}) {
  const bySource = new Map();
  for (const entry of source) {
    if (bySource.has(entry.application)) throw new Error(`duplicate source application: ${entry.application}`);
    bySource.set(entry.application, entry);
  }
  const lines = packText.split('\n');
  const labels = new Map();
  for (const line of lines) {
    if (!line) continue;
    const { system } = JSON.parse(line);
    if (system?.skill && system?.skillLabel && !labels.has(system.skill)) labels.set(system.skill, system.skillLabel);
  }
  const changes = [];
  const matched = new Set();
  const out = lines.map((line, index) => {
    if (!line) return line;
    const doc = JSON.parse(line);
    const src = bySource.get(doc.system?.application);
    if (!src) throw new Error(`pack record without source text: ${doc._id} ${doc.system?.application}`);
    matched.add(src.application);
    const { dc, dcText } = reconcileDcFields(src.DC);
    const next = { ...doc.system, dc, time: src.time ?? null };
    if (dcText === undefined) delete next.dcText; else next.dcText = dcText;
    if (typeof src.skill === 'string' && src.skill !== doc.system.skill) {
      if (!labels.has(src.skill)) throw new Error(`no pack label for skill ${src.skill} (${src.application})`);
      next.skill = src.skill;
      next.skillLabel = labels.get(src.skill);
      next.tags = (doc.system.tags ?? []).map((t) => (t === doc.system.skill ? src.skill : t));
    }
    if (typeof src.trainedOnly === 'boolean') next.trainedOnly = src.trainedOnly;
    for (const mode of ['take10', 'take20']) if (src[mode] === false) next[mode] = false;
    const pick = (s) => ({ dc: s.dc ?? null, dcText: s.dcText, time: s.time, skill: s.skill, skillLabel: s.skillLabel, tags: s.tags, trainedOnly: s.trainedOnly, take10: s.take10, take20: s.take20 });
    const before = pick(doc.system);
    const after = pick(next);
    if (JSON.stringify(before) === JSON.stringify(after)) return line;
    changes.push({ line: index + 1, _id: doc._id, application: doc.system.application, before, after });
    return JSON.stringify({ ...doc, system: next });
  });
  const created = [];
  const ids = new Set(lines.filter(Boolean).map((l) => JSON.parse(l)._id));
  for (const src of source) {
    if (matched.has(src.application) || typeof src.packId !== 'string') continue;
    if (!/^[0-9a-f]{16}$/.test(src.packId) || ids.has(src.packId)) throw new Error(`invalid or duplicate packId for ${src.application}`);
    const skillLabel = labels.get(src.skill) ?? src.skillLabel;
    if (!skillLabel) throw new Error(`no pack label for skill ${src.skill} (${src.application}); give skillLabel in the source entry`);
    const { dc, dcText } = reconcileDcFields(src.DC);
    const system = { skill: src.skill, skillLabel, application: src.application, trainedOnly: src.trainedOnly === true,
      requiresForceSensitivity: false, actionType: src.actionType ?? 'standard', actionTypeRaw: src.time ?? null, dc, ...(dcText === undefined ? {} : { dcText }),
      target: '', effect: src.effect ?? '', description: src.effect ?? '', special: '', category: 'skill-use', tags: [src.skill],
      sourcebook: src.sourcebook ?? null, page: src.page ?? null, time: src.time ?? null };
    for (const mode of ['take10', 'take20']) if (src[mode] === false) system[mode] = false;
    const stamp = '2026-12-09T00:00:00.000Z';
    created.push(JSON.stringify({ _id: src.packId, name: src.application, type: 'extra-skill-use', img: 'icons/svg/skill.svg', system, effects: [], folder: null,
      sort: 1000 + created.length, ownership: { default: 0 }, flags: {}, _stats: { created: stamp, modified: stamp, lastModifiedBy: null } }));
    changes.push({ _id: src.packId, application: src.application, created: true });
    matched.add(src.application);
  }
  const trailing = out.length && out[out.length - 1] === '' ? out.pop() : null;
  out.push(...created);
  if (trailing !== null) out.push(trailing);
  const sourceOnly = source.filter((e) => !matched.has(e.application)).map((e) => e.application);
  return { text: out.join('\n'), changes, sourceOnly, records: matched.size, created: created.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const packText = fs.readFileSync(PACK, 'utf8');
  const result = reconcileExtraSkillUses({ packText });
  if (process.argv.includes('--write')) {
    fs.writeFileSync(PACK, result.text);
    console.log(`extraskilluses reconciled: ${result.changes.length} record(s) changed of ${result.records}; source-only entries: ${result.sourceOnly.join('; ') || 'none'}`);
  } else {
    if (result.text !== packText) {
      console.error(`packs/extraskilluses.db is not reconciled with data/extraskilluses.json (${result.changes.length} record(s)); run with --write`);
      process.exit(1);
    }
    console.log(`extraskilluses reconciled OK: ${result.records} records; source-only entries: ${result.sourceOnly.join('; ') || 'none'}`);
  }
}
