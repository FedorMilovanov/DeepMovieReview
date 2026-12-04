import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright';
import { writeFileSync } from 'node:fs';
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const ORIGIN = 'http://127.0.0.1:3717';
const browser = await pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = {};

// 1. No-JS reader: the contents must still open and navigate.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}/films/the-truman-show/article?spoilers=major`, { waitUntil: 'load' });
  const before = await p.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Разделы статьи без JavaScript"]');
    const r = nav?.getBoundingClientRect();
    return { present: !!nav, links: nav ? nav.querySelectorAll('a').length : 0, height: r ? Math.round(r.height) : null, visibleWithoutInteraction: r ? r.height > 100 : false, label: nav?.getAttribute('aria-label') ?? null };
  });
  const after = await p.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Разделы статьи без JavaScript"]');
    const r = nav.getBoundingClientRect();
    return { navHeight: Math.round(r.height), navVisible: r.height > 100, firstHref: nav.querySelector('a')?.getAttribute('href') };
  });
  await p.locator('nav[aria-label="Разделы статьи без JavaScript"] a').first().click();
  const landed = await p.evaluate(() => ({ hash: location.hash, scrollY: Math.round(window.scrollY) }));
  out.noJs = { before, after, landed };
  console.log('NO-JS:', JSON.stringify(out.noJs));
  await p.screenshot({ path: '/tmp/r26-nojs.png' });
  await ctx.close();
}

// 2. Time to landing + typography actually in use + header control intact.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await ctx.addInitScript(() => {
    window.__land = null;
    const tick = () => {
      const t = document.getElementById('truman-article-bonds');
      if (t && window.__land === null) {
        const r = t.getBoundingClientRect();
        if (r.top > -5 && r.top < 300) window.__land = Math.round(performance.now());
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await p.goto(`${ORIGIN}/films/the-truman-show/article?spoilers=major#truman-article-bonds`, { waitUntil: 'load' });
  await p.waitForTimeout(3000);
  out.landing = await p.evaluate(() => {
    const t = document.getElementById('truman-article-bonds');
    const title = document.querySelector('.articleTitle');
    const trigger = document.querySelector('.readingOutlineTrigger');
    const slot = document.getElementById('reading-outline-slot');
    return {
      timeToLandMs: window.__land,
      targetTop: Math.round(t.getBoundingClientRect().top),
      titleHeight: Math.round(title.getBoundingClientRect().height),
      titleFont: getComputedStyle(title).fontFamily,
      bodyFont: getComputedStyle(document.body).fontFamily,
      oswaldLoaded: document.fonts.check('16px "Oswald Variable"'),
      interLoaded: document.fonts.check('16px "Inter Variable"'),
      monoLoaded: document.fonts.check('16px "JetBrains Mono Variable"'),
      headerControl: !!trigger,
      slotHeight: slot ? Math.round(slot.getBoundingClientRect().height) : null,
      fallbackGone: !document.querySelector('nav[aria-label="Разделы статьи без JavaScript"]'),
      scrollBehaviorRestored: getComputedStyle(document.documentElement).scrollBehavior,
    };
  });
  out.landing.pageErrors = errors;
  console.log('LANDING:', JSON.stringify(out.landing));
  // The header control must still open and navigate after the handover.
  await p.locator('.readingOutlineTrigger').click();
  out.headerPanel = await p.evaluate(() => {
    const panel = document.getElementById('reading-outline-panel');
    return { hidden: panel?.hidden, links: panel?.querySelectorAll('a').length ?? 0 };
  });
  console.log('HEADER PANEL:', JSON.stringify(out.headerPanel));
  await p.screenshot({ path: '/tmp/r26-landed-390.png' });
  await ctx.close();
}

// 3. Reader input must win over the hold.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}/films/the-truman-show/article?spoilers=major#truman-article-bonds`, { waitUntil: 'commit' });
  await p.waitForTimeout(120);
  await p.mouse.wheel(0, -4000);
  await p.waitForTimeout(2600);
  out.inputWins = await p.evaluate(() => ({ scrollY: Math.round(window.scrollY), behavior: getComputedStyle(document.documentElement).scrollBehavior }));
  console.log('INPUT WINS:', JSON.stringify(out.inputWins));
  await ctx.close();
}

writeFileSync(join(outDir, "r26-verify.json"), JSON.stringify(out, null, 2));
await browser.close();
