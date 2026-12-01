import { chromium } from 'playwright';
import C from '@sparticuz/chromium';
const exe = await C.executablePath();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
for (const [label, port] of [['gm02@2c39750', 4111], ['iris-r1@a47aaaa', 4110], ['iris-r1.2@3dbef7d', 4112], ['gm02@f81f24a', 4113]]) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const h = document.querySelector('h1');
    const reel = document.querySelector('.coverReelTrack');
    const links = reel ? reel.querySelectorAll('a') : [];
    return { h1Text: h.textContent, h1Inner: h.innerHTML.replace(/\s+/g, ' ').slice(0, 160), reelLinks: links.length, firstReelLinkText: links[0] ? links[0].innerText.replace(/\s+/g, ' ').slice(0, 60) : null, reelTrackTabindex: reel ? reel.getAttribute('tabindex') : null, reelAriaLabel: reel ? reel.getAttribute('aria-label') : null };
  });
  console.log(label, JSON.stringify(info));
  await page.context().close();
}
await browser.close();
