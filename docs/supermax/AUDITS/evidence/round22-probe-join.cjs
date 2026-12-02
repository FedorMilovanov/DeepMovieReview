/* eslint-disable @typescript-eslint/no-require-imports -- this probe runs as CommonJS
   by design: it is invoked with `node <file>.cjs` against a candidate server. */
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { mkdtempSync } = require("node:fs");
const fs = require('fs');
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const STUDY = '/tmp/wt-dcd/src/data/films/the-truman-show-scene-studies.ts';
const TREES = { 'GM-02_42232aa': '/tmp/wt-dcd', 'main_based_arena': '/home/user/DeepMovieReview' };
const src = fs.readFileSync(STUDY, 'utf8');

// Order-independent beat extraction: each kitchen-* id, then its fields before the next beat.
const beatIdx = [...src.matchAll(/id:\s*"(kitchen-[a-z]+)"/g)];
const beats = beatIdx.map((m, i) => {
  const slice = src.slice(m.index, i + 1 < beatIdx.length ? beatIdx[i + 1].index : src.length);
  const f = (k) => (slice.match(new RegExp(k + ':\\s*"([^"]+)"')) || [])[1] || null;
  return { id: m[1], evidenceId: f('evidenceId'), articleBlockId: f('articleBlockId'), stillKey: f('stillKey'),
    readingWords: [...slice.matchAll(/text:\s*\n?\s*"((?:[^"\\]|\\.)+)"/g)].reduce((s, x) => s + wc(x[1]), 0) };
});
function wc(s) { return (s.match(/[A-Za-zА-Яа-яЁё0-9]+/g) || []).length; }
const sceneId = (src.match(/sceneId:\s*"([^"]+)"/) || [])[1];
const anchor = (src.match(/articleAnchorBlockId:\s*"([^"]+)"/) || [])[1];

// Prose words inside a text slice: string literals that contain a space or Cyrillic (excludes ids/paths).
function proseWords(slice) {
  return [...slice.matchAll(/"((?:[^"\\]|\\.)+)"/g)]
    .map(m => m[1])
    .filter(s => /\s/.test(s) && !/^[a-z0-9/_.-]+$/.test(s))
    .reduce((s, x) => s + wc(x), 0);
}
// Object slice for an id: walk back to the opening brace, then brace-match forward.
function objectSlice(text, id) {
  const i = text.indexOf(`id: "${id}"`);
  if (i < 0) return null;
  let start = i; let depth = 0;
  for (let j = i; j >= 0; j--) { if (text[j] === '}') depth++; if (text[j] === '{') { if (depth === 0) { start = j; break; } depth--; } }
  depth = 0;
  for (let j = start; j < text.length; j++) { if (text[j] === '{') depth++; else if (text[j] === '}') { depth--; if (depth === 0) return text.slice(start, j + 1); } }
  return text.slice(start);
}
// Section = from the preceding subhead to the next subhead.
function sectionOf(text, id) {
  const i = text.indexOf(`id: "${id}"`);
  if (i < 0) return null;
  const heads = [...text.matchAll(/kind:\s*"subhead"/g)].map(m => m.index);
  const start = heads.filter(h => h < i).pop() ?? 0;
  const end = heads.find(h => h > i) ?? text.length;
  const slice = text.slice(start, end);
  const title = (slice.match(/text:\s*"([^"]+)"/) || [])[1] || (slice.match(/label:\s*"([^"]+)"/) || [])[1] || '?';
  return { title, words: proseWords(slice) };
}

const out = { sceneId, anchor, beats: beats.map(b => b.id), trees: {} };
console.log(`study kitchen: scene=${sceneId} anchor=${anchor} beats=${beats.length}`);
for (const b of beats) console.log(`  ${b.id}: ev=${b.evidenceId} art=${b.articleBlockId} still=${b.stillKey || '-'} ownReadingWords=${b.readingWords}`);
const ownWords = beats.reduce((s, b) => s + b.readingWords, 0);
console.log(`study's OWN per-position reading words (all beats, all positions): ${ownWords}`);

for (const [name, root] of Object.entries(TREES)) {
  const ev = fs.readFileSync(`${root}/src/data/films/the-truman-show-canonical-evidence.ts`, 'utf8');
  const art = fs.readFileSync(`${root}/src/data/films/the-truman-show-article.ts`, 'utf8');
  const inv = fs.readFileSync(`${root}/src/data/films/the-truman-show-scene-inventory.ts`, 'utf8');
  const rows = beats.map(b => {
    const obj = objectSlice(art, b.articleBlockId);
    const sec = sectionOf(art, b.articleBlockId);
    const evObj = objectSlice(ev, b.evidenceId);
    return { beat: b.id, evidenceResolves: ev.includes(`"${b.evidenceId}"`), articleResolves: art.includes(`"${b.articleBlockId}"`),
      blockWords: obj ? proseWords(obj) : null, evidenceWords: evObj ? proseWords(evObj) : null,
      sectionTitle: sec?.title, sectionWords: sec?.words };
  });
  const uniqSections = [...new Map(rows.filter(r => r.sectionTitle).map(r => [r.sectionTitle, r.sectionWords])).entries()];
  const anchorObj = objectSlice(art, anchor);
  const anchorSec = sectionOf(art, anchor);
  const t = { sceneResolves: inv.includes(`"${sceneId}"`),
    evidenceResolved: rows.filter(r => r.evidenceResolves).length, articleResolved: rows.filter(r => r.articleResolves).length,
    rows, anchorBlockWords: anchorObj ? proseWords(anchorObj) : null, anchorSection: anchorSec,
    sumBlockWords: rows.reduce((s, r) => s + (r.blockWords || 0), 0),
    sumEvidenceWords: rows.reduce((s, r) => s + (r.evidenceWords || 0), 0),
    uniqueSectionWords: uniqSections.reduce((s, [, w]) => s + w, 0), sections: uniqSections.map(([t2]) => t2) };
  out.trees[name] = t;
  console.log(`\n=== ${name} ===`);
  console.log(`scene resolves: ${t.sceneResolves} | evidence ${t.evidenceResolved}/${beats.length} | article ${t.articleResolved}/${beats.length}`);
  for (const r of rows) console.log(`  ${r.beat}: block=${r.blockWords}w evidence=${r.evidenceWords}w section="${r.sectionTitle}" (${r.sectionWords}w)`);
  console.log(`anchor block=${t.anchorBlockWords}w ; anchor section="${anchorSec?.title}" (${anchorSec?.words}w)`);
  console.log(`TOTALS: blocks=${t.sumBlockWords}w evidence=${t.sumEvidenceWords}w uniqueSections=${t.uniqueSectionWords}w across ${uniqSections.length} sections`);
}
fs.writeFileSync(join(outDir, "r22-join.json"), JSON.stringify(out, null, 2));
