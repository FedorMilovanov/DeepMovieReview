// SEXTANT probe: deep-link landing — load <path>#<id> and track the target's viewport-relative top over time
// (300 ms after load, 1500 ms, 4000 ms). "Landed" = target top within [0, 40 % of viewport) at the end and drift ≤ 2 px
// between the last two samples. Chromium only. usage: node deepland.mjs <label:port> <path> [<id> ...]
const [labelPort, route = '/films/the-truman-show/article', ...idsArg] = process.argv.slice(2); const [label, port] = labelPort.split(':');
const pwDir = '/tmp/arena-browser/node_modules';
const { chromium } = await import(pwDir + '/playwright/index.mjs');
const pkg = await import(pwDir + '/@sparticuz/chromium/build/index.js'); const C = pkg.default.executablePath ? pkg.default : pkg;
const browser = await chromium.launch({ executablePath: await C.executablePath(), headless: true, args: ['--no-sandbox'] });
const base = `http://127.0.0.1:${port}`;
const ids = idsArg.length ? idsArg : await (async () => { const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage(); await p.goto(base + route, { waitUntil: 'load' }); await p.waitForTimeout(2500); const all = await p.evaluate(() => [...document.querySelectorAll('article section[id], main section[id]')].map((s) => s.id)); await c.close(); return [all[0], all[Math.floor(all.length / 3)], all[Math.floor(all.length * 2 / 3)]].filter(Boolean); })();
console.log(`${label} ${route} ids=${ids.join(',')}`);
for (const w of [390, 1440]) for (const id of ids) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 } }); const page = await ctx.newPage();
  const samples = []; const t0 = Date.now(); let loaded = false;
  page.on('load', () => { loaded = true; });
  const nav = page.goto(`${base}${route}#${id}`, { waitUntil: 'commit', timeout: 60000 });
  const measure = async (t) => { const r = await page.evaluate(([id, vh]) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); const hh = document.querySelector('header.siteHeader')?.getBoundingClientRect().height ?? 0; const heading = e.querySelector('h2,h3')?.getBoundingClientRect().top ?? null; return { top: Math.round(r.top), headingTop: heading === null ? null : Math.round(heading), headerH: Math.round(hh), scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, vh }; }, [id, w === 1440 ? 900 : 844]); samples.push({ t, ...r }); };
  const tick = async (target) => { const wait = target - (Date.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); try { await measure(target); } catch (e) { samples.push({ t: target, err: String(e).slice(0, 60) }); } };
  await tick(300); await tick(1500); try { await nav; } catch {} await tick(4000);
  const last = samples[samples.length - 1]; const prev = samples[samples.length - 2];
  const landed = last && last.top !== undefined && last.top >= 0 && last.top < last.vh * 0.4; const drift = last && prev && last.top !== undefined && prev.top !== undefined ? Math.abs(last.top - prev.top) : null;
  const inView = last && last.top !== undefined && last.top < last.vh && last.bottom !== -Infinity;
  console.log(`  ${String(w).padEnd(5)} #${id.padEnd(28)} samples=${samples.map((s) => s.top === undefined ? `t${s.t}:n/a` : `t${s.t}:${s.top}`).join(' ')} headerH=${last?.headerH} headingTop=${last?.headingTop} scrollY=${last?.scrollY} docH=${last?.docH} → ${landed ? 'LANDED' : 'MISS'} drift=${drift === null ? 'n/a' : drift}px${inView ? '' : ' (target below fold)'}`);
  await ctx.close();
}
await browser.close();
