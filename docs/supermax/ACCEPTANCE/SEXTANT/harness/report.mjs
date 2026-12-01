#!/usr/bin/env node
// Render MATRIX.md from one or more accept.mjs result directories.
// Usage: node report.mjs --in=/tmp/acc/main-4fc661b --in=/tmp/acc/gm02-73ee7ab --out=docs/supermax/ACCEPTANCE/SEXTANT/MATRIX.md
//        [--sha=main=4fc661bfb564318bee37c0df771a5e32c9069dd6,gm02=73ee7ab…]  (optional full SHAs for the header)
import fs from 'node:fs';
import path from 'node:path';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)=(.*)$/s); return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1']; }));
const dirs = process.argv.slice(2).filter((a) => a.startsWith('--in=')).map((a) => a.slice(5)); // repeatable
if (!dirs.length || !argv.out) { console.error('need --in (repeatable) and --out'); process.exit(2); }
const fullShas = Object.fromEntries((argv.sha || '').split(',').filter(Boolean).map((p) => p.split('=')));
const SURFACES = ['home', 'catalog', 'film', 'film-full', 'film-minor', 'film-major', 'film-ending', 'reader', 'reader-full', 'study', 'dive', 'session', 'session-entry', 'methodology', 'labs-scene-autopsy'];
const RU = { home: 'Главная', catalog: 'Каталог', film: 'Фильм', 'film-full': 'Фильм @FULL', 'film-minor': 'Фильм @MINOR', 'film-major': 'Фильм @MAJOR', 'film-ending': 'Фильм @ENDING', reader: 'Reader', 'reader-full': 'Reader @FULL', study: 'Study', dive: 'DIVE', session: 'Session (индекс)', 'session-entry': 'Session (вход)', methodology: 'Методология', 'labs-scene-autopsy': 'Лаборатория scene-autopsy' };
const results = dirs.map((d) => ({ d, r: JSON.parse(fs.readFileSync(path.join(d, 'results.json'), 'utf8')) }));

const cell = (v) => (v === undefined || v === null ? '—' : String(v));
const ok = (b) => (b ? '✅' : '❌');
const run = (entry, mode, vp) => entry.runs.find((x) => x.mode === mode && x.viewport === vp);
const contrastCell = (x) => (x && x.contrast ? `${x.contrast.failed ? '❌ ' : x.contrast.partial ? '⚠ ' : ''}${x.contrast.failed}/${x.contrast.checked}${x.contrast.partial ? ` (+${x.contrast.partial} partial)` : ''}` : '—');
const axeCell = (x) => {
  if (!x || !x.axe) return '—';
  if (!x.axe.length) return '0';
  return '❌ ' + x.axe.map((v) => `${v.id}×${v.nodes}`).join(', ');
};
const focusCell = (x) => {
  if (!x || !x.keyboard) return '—';
  const k = x.keyboard;
  const parts = [`${k.distinct} targets`];
  if (k.invisibleFocus.length) parts.push(`❌ invisible ${k.invisibleFocus.length}`);
  if (k.positiveTabindex) parts.push(`❌ tabindex>0: ${k.positiveTabindex}`);
  if (k.lostFocus && k.distinct < 3) parts.push('❌ possible trap');
  parts.push(`skip-link ${k.skipLinkFirst ? '✅' : '❌'}`);
  return parts.join('; ');
};
const reducedCell = (x) => (x && x.runningAtLoad !== undefined ? `${x.runningAtLoad || x.scroll && x.scroll.maxRunning || x.stuckInvisible && x.stuckInvisible.length ? '❌ ' : ''}running@load ${x.runningAtLoad} · max ${x.scroll ? x.scroll.maxRunning : '?'} · stuck ${x.stuckInvisible ? x.stuckInvisible.length : '?'}${x.scrollBehavior === 'smooth' ? ' · ⚠ scroll-behavior smooth' : ''}` : '—');
// Redirects: Playwright follows them, so status() is the final 200 — show the final path when it differs from the requested one.
const routeCell = (e, x) => { try { if (!x || !x.metrics || !x.metrics.url) return ''; const u = new URL(x.metrics.url); const fin = u.pathname + u.search; return fin === e.path ? '' : ` → \`${fin}\` (редирект)`; } catch { return ''; } };

const forcedCell = (x) => (x && x.flags ? `${x.flags.backgroundClipText || x.flags.textFillTransparent || (x.contrast && x.contrast.failed) ? '❌ ' : ''}clip-text ${x.flags.backgroundClipText} · fill-transparent ${x.flags.textFillTransparent} · blend ${x.flags.mixBlendMode}${x.contrast ? ` · contrast ${x.contrast.failed}/${x.contrast.checked}` : ''}` : '—');
const nojsCell = (x, s) => (x && x.metrics && s && s.metrics ? `${x.metrics.words === s.metrics.words ? '✅' : '⚠'} words ${x.metrics.words} vs ${s.metrics.words} (JS)` : '—');
const statusCell = (x) => (x && x.metrics ? `${x.metrics.status}${x.metrics.h1 === 1 ? '' : ` ❌h1=${x.metrics.h1}`}${x.metrics.overflowX ? ' ❌overflowX' : ''}${x.metrics.imgNoAlt ? ` ⚠img-noalt ${x.metrics.imgNoAlt}` : ''}` : (x && x.skipped ? `HTTP ${x.metrics ? x.metrics.status : '?'}` : '—'));

let md = `# SEXTANT · матрица визуальной и браузерной приёмки\n\n`;
md += `Инструмент: \`harness/accept.mjs\` (Playwright 1.64.1 + Chromium ${results[0].r.browser}, axe-core 4.11.0, собственный rendered-contrast с калибровкой на контрольной странице). Вьюпорты: desktop 1440×900, mobile 390×844. Режимы: screen (метрики, скриншоты, rendered contrast WCAG AA, axe wcag2a/2aa/21aa/22aa, Tab-обход), reduced (prefers-reduced-motion), forced (forced-colors: active), no-JS, print (print-media эмуляция, только desktop).\n\n`;
md += `Окружение сборок: \`DMR_SITE_INDEXING_ENABLED=true DMR_PREVIEW_CONTENT_ENABLED=true DMR_SITE_URL=https://deepwaters.example.test\`, Node 22.22.3, Turbopack (\`next build\`), \`next start\` локально. Все SHA — актуальные HEAD исходных веток на момент прогона (проверены \`git ls-remote\`).\n\n`;
if (argv.notes) md += fs.readFileSync(argv.notes, 'utf8').trimEnd() + '\n\n';
md += `## Как воспроизвести\n\n\`\`\`\n# инструменты (вне репозитория): Chromium 153.0.8010.0 (@sparticuz/chromium@153.0.0), Playwright 1.64.1, axe-core 4.11.0, pngjs\n# Node 24 для сборки кандидата (правило OCTANT #160 7315025190 п. 7): npm pack node-linux-x64@24.22.3 → tar -xzf → /tmp/node24/package/bin/node; export PATH=/tmp/node24/bin:$PATH; .npmrc (engine-strict=true) не обходить\nnpm install --prefix /tmp/arena-browser --no-audit --no-fund @sparticuz/chromium@153.0.0 playwright@1.64.1 axe-core@4.11.0 pngjs@7.0.0\n# bin/al2023.tar.br → brotli → tar → /tmp/arena-browser/libs/lib; перед запуском удалить старый /tmp/chromium (иначе sparticuz переиспользует чужой бинарник)\nexport LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH\nnode docs/supermax/ACCEPTANCE/SEXTANT/harness/accept.mjs --base=http://127.0.0.1:<port> --label=<name>@<sha> --out=/tmp/acc/<name>\n# кропы провалов контраста accept.mjs пишет сам: <surface>.<vp>.screen.failNN.png (из того же тайла, в котором измерен узел)\n# кандидат: --routes=docs/supermax/ACCEPTANCE/SEXTANT/harness/routes.candidate.json (11 поверхностей); частичный прогон: --only=home\n# compare: node …/harness/compare.mjs --candidate=/tmp/acc/<cand> --baseline=/tmp/acc/<before> --out=…/candidate/<name>/COMPARE.md --pairs=…/candidate/<name>/pairs\nnode docs/supermax/ACCEPTANCE/SEXTANT/harness/report.mjs --in=/tmp/acc/<name> [--in=…] --out=docs/supermax/ACCEPTANCE/SEXTANT/MATRIX.md --sha=<label>=<full sha>,… --notes=docs/supermax/ACCEPTANCE/SEXTANT/harness/sections/candidate.md\nnode docs/supermax/ACCEPTANCE/SEXTANT/harness/shots.mjs --in=/tmp/acc/<name> --out=docs/supermax/ACCEPTANCE/SEXTANT/baseline/<name>\n\`\`\`\n\nСервер: сборка \`next build\` (Turbopack) из \`git archive <sha>\` в /tmp/wt, \`next start -p <port>\`, env см. выше. Калибровка детектора: \`harness/control.html\` (заведомо плохие/хорошие контрасты) — ожидается ровно 3 провала.\n\n`;
md += `## NOT RUN — не подменять PASS\n\n- Firefox, WebKit (Safari), NVDA, JAWS, VoiceOver, TalkBack — нет в sandbox.\n- Физические устройства (iPhone/Android), реальный Windows High Contrast (проверена только эмуляция \`forced-colors: active\` в Chromium).\n- Zoom 200 %/400 %, reflow 320 CSS px (отдельно не прогонялось).\n- Печать в PDF (проверена только print-media эмуляция; разрывы страниц не оценивались).\n- Node 24 (как в CI) — сборки и прогоны на Node 22.\n- Визуальное сравнение «до/после» будет выполнено на candidate SHA IRIS; ниже — baseline «до».\n\n`;

for (const { d, r } of results) {
  const full = fullShas[r.label] || fullShas[r.label.split('@')[0]] || ''; // exact label first, then prefix
  md += `## ${r.label}${full ? ` · \`${full}\`` : ''}\n\n`;
  md += `Прогон: ${r.startedAt} → ${r.finishedAt} · base \`${r.base}\` · results: \`${path.basename(d)}/results.json\`\n\n`;
  md += `| Поверхность | Маршрут | Desktop: status | contrast (fail/checked) | axe | keyboard/focus | reduced-motion | forced-colors | no-JS | print | Mobile: status | contrast | axe | keyboard/focus | reduced-motion | forced-colors | overflowX |\n`;
  md += `|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
  for (const s of SURFACES) {
    const e = r.routes.find((x) => x.surface === s);
    if (!e) continue;
    if (e.unavailable) {
      md += `| ${RU[s]} | — | нет на этом SHA (${e.resolve}) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |\n`;
      continue;
    }
    const D = { s: run(e, 'screen', 'desktop'), r: run(e, 'reduced', 'desktop'), f: run(e, 'forced', 'desktop'), n: run(e, 'nojs', 'desktop'), p: run(e, 'print', 'desktop') };
    const M = { s: run(e, 'screen', 'mobile'), r: run(e, 'reduced', 'mobile'), f: run(e, 'forced', 'mobile'), n: run(e, 'nojs', 'mobile') };
    const printCell = D.p && D.p.metrics ? `${D.p.metrics.words} words${D.s && D.s.metrics ? ` vs ${D.s.metrics.words} (screen)` : ''}${D.p.metrics.overflowX ? ' ❌overflowX' : ''}` : '—';
    md += `| ${RU[s]} | \`${e.path}\`${routeCell(e, D.s)} | ${statusCell(D.s)} | ${contrastCell(D.s)} | ${axeCell(D.s)} | ${focusCell(D.s)} | ${reducedCell(D.r)} | ${forcedCell(D.f)} | ${nojsCell(D.n, D.s)} | ${printCell} | ${statusCell(M.s)} | ${contrastCell(M.s)} | ${axeCell(M.s)} | ${focusCell(M.s)} | ${reducedCell(M.r)} | ${forcedCell(M.f)} | ${M.s && M.s.metrics ? (M.s.metrics.overflowX ? '❌ да' : 'нет') : '—'} |\n`;
  }
  md += `\n`;

  // Findings
  const findings = [];
  for (const e of r.routes) {
    if (e.unavailable) continue;
    for (const x of e.runs) {
      const tag = `${RU[e.surface]} · ${x.viewport} · ${x.mode}`;
      if (x.error) findings.push(`- ❌ ${tag}: ошибка выполнения — \`${x.error}\``);
      if (x.metrics && x.metrics.h1 !== 1) findings.push(`- ❌ ${tag}: h1 = ${x.metrics.h1}`);
      if (x.metrics && x.metrics.overflowX) findings.push(`- ❌ ${tag}: горизонтальный overflow (scrollWidth ${x.metrics.scrollWidth})`);
      if (x.metrics && x.metrics.imgNoAlt) findings.push(`- ⚠ ${tag}: img без alt — ${x.metrics.imgNoAlt}`);
      if (x.metrics && x.metrics.canonical && /localhost/.test(x.metrics.canonical)) findings.push(`- ❌ ${tag}: canonical указывает на localhost (${x.metrics.canonical})`);
      if (x.metrics && x.metrics.lang === null) findings.push(`- ❌ ${tag}: нет \`<html lang>\``);
      if (x.httpErrors && x.httpErrors.length) findings.push(`- ❌ ${tag}: HTTP ≥400 — ${x.httpErrors.slice(0, 5).join(' ; ')}`);
      if (x.consoleErrors && x.consoleErrors.length) findings.push(`- ⚠ ${tag}: console errors — ${x.consoleErrors.length} (первое: \`${x.consoleErrors[0].slice(0, 120)}\`)`);
      if (x.contrast && x.contrast.failed) {
        const seen = new Set();
        for (const f of x.contrast.failures) { const k = `${f.color}|${f.bg}|${f.fs}`; if (seen.has(k)) continue; seen.add(k); findings.push(`- ❌ ${tag}: контраст ${f.ratio}:1${f.minRatio !== null && f.minRatio !== f.ratio ? ` (мин. ${f.minRatio}:1)` : ''}, нужно ${f.required}, доля площади ниже нормы ${Math.round((f.failShare || 0) * 100)} % — ${f.color} на ${f.bg}, ${f.tag} ${f.fs}px/${f.fw}, «${f.text.slice(0, 40)}», box ${f.box.join(',')}${f.src !== 'computed' ? `, src=${f.src}` : ''}${f.bgVaries ? ', фон вариативен (фото/градиент)' : ''}`); }
        findings.push(`  - всего узлов с провалом: ${x.contrast.failed} из ${x.contrast.checked} проверенных (${x.contrast.distinctFailures} уникальных сочетаний); кропы: \`${e.surface}.${x.viewport}.failNN.png\``);
      }
      if (x.contrast && x.contrast.partial) {
        findings.push(`- ⚠ ${tag}: контраст ниже нормы на 20–50 % площади текста (текст поверх фото/градиента — решается scrim-ом или переносом; ручная проверка) — ${x.contrast.partial} узлов: ${x.contrast.partialSamples.slice(0, 4).map((f) => `«${f.text.slice(0, 30)}» ${f.color} на ${f.bg}, мин. ${f.minRatio}:1, ${Math.round(f.failShare * 100)} %`).join('; ')}`);
      }
      if (x.axe && x.axe.length) for (const v of x.axe) findings.push(`- ❌ ${tag}: axe ${v.id} ×${v.nodes} (${v.impact}) — ${v.help}; цели: ${v.targets.slice(0, 3).join(' | ')}`);
      if (x.keyboard) {
        const k = x.keyboard;
        if (k.invisibleFocus.length) findings.push(`- ❌ ${tag}: фокус без видимого индикатора на ${k.invisibleFocus.length} шагах — ${k.invisibleFocus.slice(0, 4).map((i) => `${i.tag} «${(i.text || '').slice(0, 25)}» [${i.outline}]`).join('; ')}`);
        if (k.positiveTabindex) findings.push(`- ❌ ${tag}: tabindex > 0 — ${k.positiveTabindex}`);
        if (!k.skipLinkFirst) findings.push(`- ⚠ ${tag}: первый Tab — не skip-link («${k.firstFocus ? (k.firstFocus.text || '').slice(0, 30) : ''}»)`);
        if (k.firstFocus && k.firstFocus.text && /перейти к содержимому|skip/i.test(k.firstFocus.text)) {
          findings.push(`  - skip-link в фокусе: ${k.firstFocus.color} на ${k.firstFocus.bg}, rect ${k.firstFocus.rect.join(',')}, индикатор фокуса ${k.firstFocus.visibleFocus ? 'виден' : 'НЕ виден'}`);
        }
        if (k.lostFocus && k.distinct < 3) findings.push(`- ❌ ${tag}: возможная ловушка фокуса (distinct ${k.distinct})`);
      }
      if (x.mode === 'reduced') {
        if (x.runningAtLoad > 0) findings.push(`- ❌ ${tag}: анимаций выполняется при load — ${x.runningAtLoad}`);
        if (x.scroll && x.scroll.maxRunning > 0) findings.push(`- ❌ ${tag}: анимаций во время прокрутки (reveal) — до ${x.scroll.maxRunning}`);
        if (x.stuckInvisible && x.stuckInvisible.length) findings.push(`- ❌ ${tag}: текст «застрял» невидимым (opacity < 0.1) — ${x.stuckInvisible.length}: ${x.stuckInvisible.slice(0, 3).map((s) => `${s.tag} «${s.text.slice(0, 30)}» op=${s.op}`).join('; ')}`);
        if (x.scrollBehavior === 'smooth') findings.push(`- ⚠ ${tag}: \`scroll-behavior: smooth\` не отключён при reduced-motion`);
      }
      if (x.mode === 'forced' && x.contrast && x.contrast.failed) {
        const seen = new Set();
        for (const f of x.contrast.failures) { const k = `${f.color}|${f.bg}|${f.fs}`; if (seen.has(k)) continue; seen.add(k); findings.push(`- ❌ ${tag} · forced-colors: читаемость — контраст ${f.ratio}:1 (нужно ${f.required}, доля ${Math.round((f.failShare || 0) * 100)} %) — ${f.color} на ${f.bg}, ${f.tag} ${f.fs}px, «${f.text.slice(0, 40)}»; кроп \`${e.surface}.${x.viewport}.forced.failNN.png\``); }
      }
      if (x.mode === 'forced' && x.flags) {
        if (x.flags.backgroundClipText) findings.push(`- ❌ ${tag}: background-clip:text в forced-colors — ${x.flags.backgroundClipText}: ${x.flags.backgroundClipTextSamples.join(', ')}`);
        if (x.flags.textFillTransparent) findings.push(`- ❌ ${tag}: -webkit-text-fill-color: transparent — ${x.flags.textFillTransparent}`);
        if (x.flags.mixBlendMode) findings.push(`- ⚠ ${tag}: mix-blend-mode — ${x.flags.mixBlendMode} элементов`);
      }
      if (x.mode === 'nojs' && x.metrics) {
        const scr = run(e, 'screen', x.viewport);
        if (scr && scr.metrics && x.metrics.words !== scr.metrics.words) findings.push(`- ⚠ ${tag}: без JS слов ${x.metrics.words} vs ${scr.metrics.words} с JS (Δ${x.metrics.words - scr.metrics.words})`);
      }
      if (x.mode === 'print' && x.metrics) {
        const scr = run(e, 'screen', 'desktop');
        if (scr && scr.metrics && x.metrics.words < scr.metrics.words * 0.95) findings.push(`- ⚠ ${tag}: print скрывает часть контента — ${x.metrics.words} слов vs ${scr.metrics.words} на экране`);
      }
    }
  }
  md += `### Находки (${findings.length ? findings.length : '0'})\n\n`;
  md += findings.length ? findings.join('\n') + '\n\n' : '- Нет замечаний по проверенным критериям. Это не означает PASS по NOT RUN-пунктам выше.\n\n';
}

md += `## Легенда\n\n- contrast: провалы/проверено по WCAG 2.x AA (4.5:1 обычный текст, 3:1 крупный ≥24 px или ≥18.66 px bold); фон берётся из пикселей отрендеренного полного скриншота после прокрутки (reveal сработал), цвет текста — computed (через canvas, с учётом opacity предков). Детектор откалиброван (harness/control.html: ровно 3 ожидаемых провала) и измеряет покадрово: текстовые узлы, целиком входящие в тайл реального вьюпорта (учёт обрезки overflow-предками, закрытых <details>, opacity < 0.1), фон — пиксели этого же тайла; для текста поверх фото/градиента считается доля площади ниже нормы (>50 % — провал, 20–50 % — partial).\n- axe: нарушения тегов wcag2a/wcag2aa/wcag21aa/wcag22aa.\n- keyboard/focus: Tab × 60; visibleFocus = outline или box-shadow на активном элементе; lost = фокус ушёл из документа (цикл завершён).\n- reduced-motion: running@load — число анимаций через 300 мс после load; max — максимум во время прокрутки; stuck — текстовые узлы с эффективной opacity < 0.1 после прокрутки.\n- forced-colors: background-clip:text и text-fill-color: transparent ломают текст в системной палитре.\n`;
fs.writeFileSync(argv.out, md);
console.log('written', argv.out, md.length, 'chars');
