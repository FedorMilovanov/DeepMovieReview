#!/usr/bin/env node
// "До/после": compare an acceptance run of the integration candidate against baseline runs.
// Usage: node compare.mjs --candidate=/tmp/acc/final/iris --baseline=/tmp/acc/final/gm02 --baseline=/tmp/acc/final/gm04 \
//        --out=docs/supermax/ACCEPTANCE/SEXTANT/COMPARE.md [--pairs=docs/supermax/ACCEPTANCE/SEXTANT/candidate/iris-r1/pairs]
// For every surface the richest baseline (most words on desktop) that has the route is used as "до".
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)=(.*)$/s); return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1']; }));
const baselines = process.argv.slice(2).filter((a) => a.startsWith('--baseline=')).map((a) => a.slice('--baseline='.length));
if (!argv.candidate || !baselines.length || !argv.out) { console.error('need --candidate, --baseline (repeatable), --out'); process.exit(2); }
const load = (d) => ({ d, r: JSON.parse(fs.readFileSync(path.join(d, 'results.json'), 'utf8')) });
const cand = load(argv.candidate);
const bases = baselines.map(load);
const RU = { home: 'Главная', catalog: 'Каталог', film: 'Фильм', reader: 'Reader', study: 'Study', dive: 'DIVE', session: 'Session (индекс)', 'session-entry': 'Session (вход)', 'film-full': 'Фильм @FULL', 'film-minor': 'Фильм @MINOR', 'film-major': 'Фильм @MAJOR', 'film-ending': 'Фильм @ENDING', 'reader-full': 'Reader @FULL' };
// Match failures across runs by element identity (tag + size + text) with colour tolerance (photo backgrounds quantise ±1).
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const near = (a, b, tol = 30) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) <= tol;
const same = (f, g) => f.tag === g.tag && Math.abs(f.fs - g.fs) < 0.5 && f.text.slice(0, 30) === g.text.slice(0, 30) && near(f.color, g.color) && near(f.bg, g.bg);
const sig = (f) => `${f.tag}|${f.fs}|${f.text.slice(0, 30)}|${f.color}|${f.bg}`; // dedupe within one run only
const run = (e, mode, vp) => e && e.runs.find((x) => x.mode === mode && x.viewport === vp);
const deferred = []; // candidate failures on surfaces without any baseline (resolved after the loop)
const persistSigs = new Map(); // sig(f) → surface name, for failures that persist from a baseline
const surfaces = cand.r.routes.map((e) => e.surface);

let md = `# SEXTANT · до/после: кандидат ${cand.r.label} против baseline\n\n`;
md += `Кандидат: \`${cand.r.label}\` (${cand.r.startedAt} → ${cand.r.finishedAt}), base \`${cand.r.base}\`. Baseline: ${bases.map((b) => `\`${b.r.label}\``).join(', ')}. Для каждой поверхности «до» — самый наполненный baseline, где маршрут есть.\n\n`;
md += `| Поверхность | «до» (SHA) | status | слова (до → после) | contrast D (до → после) | contrast M (до → после) | axe D/M | фокус D/M (цели; невидимый) | reduced (load/max/stuck) | forced | overflowX M |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
const findings = [];
for (const s of surfaces) {
  const ce = cand.r.routes.find((x) => x.surface === s);
  const cands = bases.map((b) => ({ b, e: b.r.routes.find((x) => x.surface === s && !x.unavailable) })).filter((x) => x.e);
  const ref = cands.sort((p, q) => ((run(q.e, 'screen', 'desktop') || {}).metrics || { words: 0 }).words - ((run(p.e, 'screen', 'desktop') || {}).metrics || { words: 0 }).words)[0];
  if (ce.unavailable) {
    md += `| ${RU[s] || s} | ${ref ? ref.b.r.label : '—'} | ❌ ${ce.resolve} | — | — | — | — | — | — | — | — |\n`;
    if (ref) findings.push(`- ❌ ${RU[s] || s}: маршрут недоступен в кандидате (${ce.resolve}), хотя в ${ref.b.r.label} был — потеря поверхности`);
    continue;
  }
  const cs = (vp) => run(ce, 'screen', vp), cr = (vp) => run(ce, 'reduced', vp), cf = (vp) => run(ce, 'forced', vp);
  if (!ref) {
    // no baseline: report candidate absolute numbers
    const d = cs('desktop'), m = cs('mobile');
    md += `| ${RU[s] || s} | нет | ${d.metrics.status} | ${d.metrics.words} | ${d.contrast.failed}/${d.contrast.checked} | ${m.contrast.failed}/${m.contrast.checked} | ${d.axe.length}/${m.axe.length} | ${d.keyboard.distinct}/${m.keyboard.distinct}; ${d.keyboard.invisibleFocus.length + m.keyboard.invisibleFocus.length} | ${cr('desktop').runningAtLoad}/${cr('desktop').scroll.maxRunning}/${cr('desktop').stuckInvisible.length} | clip ${cf('desktop').flags.backgroundClipText} fill ${cf('desktop').flags.textFillTransparent} | ${m.metrics.overflowX ? '❌' : 'нет'} |\n`;
    for (const vp of ['desktop', 'mobile']) { const x = cs(vp); for (const f of x.contrast.failures.filter((f, i, a) => a.findIndex((g) => sig(g) === sig(f)) === i)) deferred.push({ tag: `${RU[s] || s} · ${vp}`, f }); }
    continue;
  }
  const bs = (vp) => run(ref.e, 'screen', vp), br = (vp) => run(ref.e, 'reduced', vp);
  const d = cs('desktop'), m = cs('mobile'), bd = bs('desktop'), bm = bs('mobile');
  const wc = `${bd.metrics.words} → ${d.metrics.words}`;
  const contrastStr = (b, c) => `${b ? b.contrast.failed : '—'} → ${c.contrast.failed}${c.contrast.partial ? ` (+${c.contrast.partial}p)` : ''}`;
  const focusStr = (b, c) => `${b ? b.keyboard.distinct : '—'} → ${c.keyboard.distinct}; ${c.keyboard.invisibleFocus.length ? '❌ ' : ''}${c.keyboard.invisibleFocus.length}${b && b.keyboard.skipLinkFirst && !c.keyboard.skipLinkFirst ? ' ❌skip' : ''}`;
  md += `| ${RU[s] || s} | ${ref.b.r.label} | ${d.metrics.status}/${m.metrics.status} | ${wc} | ${contrastStr(bd, d)} | ${contrastStr(bm, m)} | ${d.axe.length}/${m.axe.length}${(d.axe.length + m.axe.length) ? ' ❌' : ''} | ${focusStr(bd, d)} / ${focusStr(bm, m)} | ${cr('desktop').runningAtLoad}/${cr('desktop').scroll.maxRunning}/${cr('desktop').stuckInvisible.length} (до ${br('desktop').runningAtLoad}/${br('desktop').scroll.maxRunning}/${br('desktop').stuckInvisible.length}) | clip ${cf('desktop').flags.backgroundClipText} fill ${cf('desktop').flags.textFillTransparent} | ${m.metrics.overflowX ? '❌' : 'нет'} |\n`;
  for (const vp of ['desktop', 'mobile']) {
    const b = bs(vp), c = cs(vp); const tag = `${RU[s] || s} · ${vp}`;
    const seen = new Set();
    for (const f of c.contrast.failures) { const k = sig(f); if (seen.has(k)) continue; seen.add(k); const prev = b.contrast.failures.find((g) => same(f, g)); if (prev) persistSigs.set(sig(f), RU[s] || s); findings.push(`- ${prev ? '🔁' : '❌ NEW'} ${tag}: контраст ${f.ratio}:1${f.minRatio !== null && f.minRatio !== f.ratio ? ` (мин. ${f.minRatio})` : ''} — ${f.color} на ${f.bg}, ${f.tag} ${f.fs}px/${f.fw}, «${f.text.slice(0, 40)}», доля ${Math.round(f.failShare * 100)} %${prev ? ` (было в ${ref.b.r.label}: ${prev.ratio}:1)` : ''}`); }
    for (const f of b.contrast.failures) { const k = sig(f); if (seen.has('fixed' + k)) continue; if (!c.contrast.failures.some((g) => same(f, g))) { seen.add('fixed' + k); findings.push(`- ✅ FIXED ${tag}: было ${f.ratio}:1 — ${f.color} на ${f.bg}, ${f.tag} ${f.fs}px, «${f.text.slice(0, 40)}»`); } }
    const bAxe = new Set(b.axe.map((v) => v.id)); for (const v of c.axe) if (!bAxe.has(v.id)) findings.push(`- ❌ NEW ${tag}: axe ${v.id} ×${v.nodes} — ${v.help}; ${v.targets.slice(0, 2).join(' | ')}`);
    const cAxe = new Set(c.axe.map((v) => v.id)); for (const v of b.axe) if (!cAxe.has(v.id)) findings.push(`- ✅ FIXED ${tag}: axe ${v.id} ×${v.nodes} больше не воспроизводится`);
    if (c.keyboard.invisibleFocus.length > b.keyboard.invisibleFocus.length) findings.push(`- ❌ ${tag}: невидимый фокус ${b.keyboard.invisibleFocus.length} → ${c.keyboard.invisibleFocus.length}: ${c.keyboard.invisibleFocus.slice(0, 3).map((i) => `${i.tag} «${(i.text || '').slice(0, 25)}»`).join('; ')}`);
    if (b.keyboard.skipLinkFirst && !c.keyboard.skipLinkFirst) findings.push(`- ❌ ${tag}: skip-link перестал быть первым (теперь «${(c.keyboard.firstFocus || {}).text || ''}»)`);
    if (c.keyboard.distinct < b.keyboard.distinct * 0.6) findings.push(`- ⚠ ${tag}: таб-целей ${b.keyboard.distinct} → ${c.keyboard.distinct} (−${Math.round((1 - c.keyboard.distinct / b.keyboard.distinct) * 100)} %) — проверить, не потеряны ли интерактивные элементы`);
    if (c.metrics.words < b.metrics.words * 0.7) findings.push(`- ⚠ ${tag}: слов ${b.metrics.words} → ${c.metrics.words} (−${Math.round((1 - c.metrics.words / b.metrics.words) * 100)} %) — возможная потеря контента (или иной spoiler-уровень по умолчанию)`);
    if (c.metrics.overflowX && !b.metrics.overflowX) findings.push(`- ❌ ${tag}: появился горизонтальный overflow (scrollWidth ${c.metrics.scrollWidth})`);
    if (c.metrics.h1 !== 1) findings.push(`- ❌ ${tag}: h1 = ${c.metrics.h1}`);
    const r = run(ce, 'reduced', vp), rb = run(ref.e, 'reduced', vp);
    if (r && (r.runningAtLoad > 0 || r.scroll.maxRunning > 0 || r.stuckInvisible.length > 0)) findings.push(`- ❌ ${tag} · reduced-motion: load ${r.runningAtLoad}, max ${r.scroll.maxRunning}, stuck ${r.stuckInvisible.length}${rb ? ` (до: ${rb.runningAtLoad}/${rb.scroll.maxRunning}/${rb.stuckInvisible.length})` : ''}`);
    const f = run(ce, 'forced', vp); if (f && (f.flags.backgroundClipText || f.flags.textFillTransparent)) findings.push(`- ❌ ${tag} · forced-colors: clip-text ${f.flags.backgroundClipText}, fill-transparent ${f.flags.textFillTransparent}`);
    const http = new Set(ce.runs.flatMap((x) => x.httpErrors || [])); for (const h of http) findings.push(`- ❌ ${RU[s] || s}: HTTP ≥400 — ${h}`);
  }
}
for (const { tag, f } of deferred) { const sameAs = persistSigs.get(sig(f)); const where = sameAs ? `🔁 ${tag} (тот же элемент, что «${sameAs}»; у этой поверхности нет базового прогона)` : `➕ ${tag} (нет базового прогона — не классифицируется как NEW)`; findings.push(`- ${where}: контраст ${f.ratio}:1 (нужно ${f.required}, доля ${Math.round(f.failShare * 100)} %) — ${f.color} на ${f.bg}, ${f.tag} ${f.fs}px, «${f.text.slice(0, 40)}»`); }
md += `\n## Дельты (NEW ❌ / FIXED ✅ / persisting 🔁 / ⚠ / без базы ➕)\n\n` + (findings.length ? findings.join('\n') + '\n' : '- Нет отличий по проверенным критериям (NOT RUN в MATRIX.md).\n');
fs.writeFileSync(argv.out, md);
console.log('written', argv.out, md.length, 'chars;', findings.length, 'delta lines');

// side-by-side pairs: baseline vs candidate viewport screenshots (desktop+mobile) and mobile full pages
if (argv.pairs) {
  const sharp = (await import(pathToFileURL('/home/user/DeepMovieReview/node_modules/sharp/dist/index.mjs').href)).default;
  fs.mkdirSync(argv.pairs, { recursive: true });
  let n = 0;
  for (const s of surfaces) {
    const ce = cand.r.routes.find((x) => x.surface === s); if (ce.unavailable) continue;
    const cands = bases.map((b) => ({ b, e: b.r.routes.find((x) => x.surface === s && !x.unavailable) })).filter((x) => x.e);
    if (!cands.length) continue;
    const ref = cands[0];
    for (const kind of [['desktop.screen', 700], ['mobile.screen', 390], ['mobile.screen-full', 390], ['desktop.screen-full', 700]]) {
      const bp = path.join(ref.b.d, `${s}.${kind[0]}.png`), cp = path.join(cand.d, `${s}.${kind[0]}.png`);
      if (!fs.existsSync(bp) || !fs.existsSync(cp)) continue;
      const W = kind[1];
      const [bi, ci] = await Promise.all([sharp(bp).metadata(), sharp(cp).metadata()]);
      const bh = Math.round(bi.height * W / bi.width), ch = Math.round(ci.height * W / ci.width);
      const H = Math.max(bh, ch);
      const bbuf = await sharp(bp).resize({ width: W }).png().toBuffer(), cbuf = await sharp(cp).resize({ width: W }).png().toBuffer();
      const out = path.join(argv.pairs, `${s}.${kind[0]}.before-after.jpg`);
      await sharp({ create: { width: W * 2 + 12, height: H, channels: 3, background: '#ff00ff' } })
        .composite([{ input: bbuf, left: 0, top: 0 }, { input: cbuf, left: W + 12, top: 0 }])
        .jpeg({ quality: 60, mozjpeg: true }).toFile(out);
      n++;
    }
  }
  console.log('pairs written:', n);
}
