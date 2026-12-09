import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:3225/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(900);
const hits = await page.evaluate(() => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = (n.nodeValue || '').trim();
    if (/Провер|дают|проверк/i.test(t)) {
      const el = n.parentElement;
      out.push({ text: t.slice(0, 70), tag: el.tagName, cls: el.className, parentCls: el.parentElement ? el.parentElement.className : '' });
      if (out.length >= 25) break;
    }
  }
  return out;
});
for (const h of hits) console.log(JSON.stringify(h));
await browser.close();
console.log('PROBE2_DONE');
