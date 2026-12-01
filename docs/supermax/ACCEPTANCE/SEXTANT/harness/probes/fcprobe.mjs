import { chromium } from 'playwright';
import C from '@sparticuz/chromium';
const exe = await C.executablePath();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
for (const [label, base] of [['gm02@2c39750 (РЕД.56, no РЕД.58)', 'http://127.0.0.1:4111'], ['gm02@f81f24a (РЕД.58)', 'http://127.0.0.1:4113'], ['iris-r1.2@3dbef7d', 'http://127.0.0.1:4112']]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, forcedColors: 'active' });
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' }); await page.waitForTimeout(2000);
  const info = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const cs = (e, p) => e ? getComputedStyle(e)[p] : null;
    const cap = q('.coverReelCaption'), title = q('.coverReelTitle strong'), scrim = q('.coverReelScrim'), link = q('.coverReelLink'), idx = q('.coverReelIndex');
    return {
      mq: matchMedia('(forced-colors: active)').matches,
      bodyBg: cs(document.body, 'backgroundColor'), bodyColor: cs(document.body, 'color'),
      captionBg: cs(cap, 'backgroundColor'), titleColor: cs(title, 'color'), linkColor: cs(link, 'color'), idxBg: cs(idx, 'backgroundColor'),
      scrimBgImage: (cs(scrim, 'backgroundImage') || '').slice(0, 40), scrimBgColor: cs(scrim, 'backgroundColor'),
      aColor: cs(q('a'), 'color'),
    };
  });
  console.log(label, JSON.stringify(info));
  await page.screenshot({ path: `/tmp/acc/fc-${base.slice(-4)}.png`, clip: { x: 0, y: 0, width: 1440, height: 900 } });
  await ctx.close();
}
await browser.close();
