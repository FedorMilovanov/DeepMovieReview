/* eslint-disable @typescript-eslint/no-require-imports -- this probe runs as CommonJS
   by design: it is invoked with `node <file>.cjs` against a candidate server. */
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { mkdtempSync } = require("node:fs");
const fs = require('fs'), path = require('path');
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));

const ROOT = '/home/user/DeepMovieReview';
const CATS = {
  'provenance-in-prose': [/Рисунок, не кадр из фильма/gi, /Авторская иллюстрация/gi, /Иллюстрация ИИ/gi, /не кадр фильма/gi, /Оригинальная иллюстрация/gi],
  'kancelyarit': [/\bявляется\b/gi, /\bпредставляет собой\b/gi, /\bосуществля\w+/gi, /\bв рамках\b/gi, /\bданный\b/gi, /\bданного\b/gi, /\bимеет место\b/gi, /\bв целях\b/gi, /\bпроизводится\b/gi, /\bпосредством\b/gi, /\bв связи с тем\b/gi, /\bфункционир\w+/gi],
  'condescending-explainer': [/простыми словами/gi, /это означает, что/gi, /другими словами/gi, /напомним, что/gi, /важно понимать/gi, /стоит отметить/gi, /необходимо отметить/gi, /как мы видим/gi, /нужно понимать/gi, /следует понимать/gi, /читатель поймёт/gi, /как известно/gi],
  'ai-cliche': [/погрузимся/gi, /давайте разбер/gi, /в мире кино/gi, /поистине/gi, /невероятн\w+/gi, /уникальн\w+/gi, /ключевой аспект/gi, /важнейш\w+/gi, /не просто .{3,40}, а /gi, /это не просто/gi, /играет важную роль/gi, /оставляет неизгладимое/gi],
  'tech-jargon-reader-facing': [/спойлер-уровень/gi, /семантическ\w+/gi, /каноническ\w+/gi, /тир качества/gi, /бенчмарк/gi, /проекция знани/gi, /epistemic/gi, /INP\b/g, /CLS\b/g, /WebGPU/gi, /DOM\b/g],
};
const walk = (dir, out = []) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, out); else if (/\.(ts|tsx)$/.test(e.name)) out.push(p); } return out; };
const files = [...walk(path.join(ROOT, 'src/data/films')), ...walk(path.join(ROOT, 'src/components'))];
const hits = {}; const examples = {}; let scanned = 0;
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    // reader-facing candidates: quoted prose strings with Cyrillic, or JSX text nodes
    const proseStrings = [...line.matchAll(/"((?:[^"\\]|\\.){20,})"/g)].map(m => m[1]).filter(s => /[А-Яа-яЁё]/.test(s) && /\s/.test(s));
    const jsxText = /^\s*[^<>{}/]*[А-Яа-яЁё]{3,}/.test(line) && !line.trim().startsWith('*') && !line.trim().startsWith('//') ? [line.trim()] : [];
    const candidates = [...proseStrings, ...jsxText];
    if (!candidates.length) return;
    scanned++;
    for (const [cat, res] of Object.entries(CATS)) {
      for (const re of res) {
        for (const c of candidates) {
          const m = c.match(re);
          if (!m) continue;
          hits[cat] = (hits[cat] || 0) + m.length;
          examples[cat] = examples[cat] || [];
          if (examples[cat].length < 14) examples[cat].push({ file: path.relative(ROOT, f), line: i + 1, match: m[0], text: c.slice(0, 190) });
        }
      }
    }
  });
}
console.log('reader-facing candidate lines scanned:', scanned);
for (const cat of Object.keys(CATS)) {
  console.log('\n=== ' + cat + ': ' + (hits[cat] || 0) + ' hits ===');
  (examples[cat] || []).slice(0, 8).forEach(e => console.log('  ' + e.file + ':' + e.line + ' [' + e.match + '] ' + e.text.slice(0, 130)));
}
fs.writeFileSync(join(outDir, "r24-copy-census.json"), JSON.stringify({ scanned, hits, examples }, null, 2));
