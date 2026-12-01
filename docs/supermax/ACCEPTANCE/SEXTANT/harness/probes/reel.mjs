import { chromium } from 'playwright';
import C from '@sparticuz/chromium';
const exe = await C.executablePath();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
for (const [label, base] of [['e81@20f7c51','http://127.0.0.1:4108'], ['gm02@73ee7ab','http://127.0.0.1:4107']]) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + '/', { waitUntil: 'load' }); await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const btns = [...document.querySelectorAll('button')].filter(vis).map((b) => ({ text: (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40), tabindex: b.getAttribute('tabindex'), hidden: b.getAttribute('aria-hidden'), inReel: !!b.closest('[class*="reel" i], [class*="Reel"]') }));
    const uls = [...document.querySelectorAll('ul,ol')].filter(vis).filter((u) => u.hasAttribute('tabindex') || u.getAttribute('role')).map((u) => ({ tag: u.tagName, role: u.getAttribute('role'), tabindex: u.getAttribute('tabindex'), cls: String(u.className).slice(0, 40), label: (u.getAttribute('aria-label') || '').slice(0, 40) }));
    return { buttons: btns.length, reelButtons: btns.filter((b) => b.inReel), focusableLists: uls };
  });
  console.log(label, JSON.stringify(info, null, 1).slice(0, 900));
  await page.context().close();
}
await browser.close();
