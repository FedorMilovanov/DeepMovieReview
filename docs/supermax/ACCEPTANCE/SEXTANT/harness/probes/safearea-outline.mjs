// Chromium CDP safe-area emulation; not a substitute for a real notched device.
// Usage: node safearea-outline.mjs <base-url> <label> [--candidate-css]
import { chromium } from '/tmp/arena-browser/node_modules/playwright/index.mjs';
import chromiumPackage from '/tmp/arena-browser/node_modules/@sparticuz/chromium/build/index.js';
const [base, label, mode] = process.argv.slice(2);
if (mode && mode !== "--candidate-css") throw new Error(`Unknown mode: ${mode}`);
if (!base || !label) throw new Error('Usage: node safearea-outline.mjs <base-url> <label>');
const browser = await chromium.launch({ executablePath: await chromiumPackage.executablePath(), headless: true, args: ['--no-sandbox'] });
try {
  console.log(JSON.stringify({label, mode: mode || 'unmodified', browser: browser.version(), route: '/films/the-truman-show/article?spoilers=full', note: 'CDP emulation; not a real device'}));
  for (const test of [
    {name:'landscape', viewport:{width:844,height:390}, insets:{top:24,left:44,right:20,bottom:21}},
    {name:'portrait', viewport:{width:390,height:844}, insets:{top:44,left:20,right:0,bottom:34}},
    {name:'landscape-zero', viewport:{width:844,height:390}, insets:{top:0,left:0,right:0,bottom:0}},
  ]) {
    const context = await browser.newContext({viewport:test.viewport});
    try {
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send('Emulation.setSafeAreaInsetsOverride', {insets:test.insets});
      const response = await page.goto(`${base}/films/the-truman-show/article?spoilers=full`, {waitUntil:'load'});
      if (mode === '--candidate-css') await page.addStyleTag({content: `
        .readingOutlinePanel { inset-inline-end: env(safe-area-inset-right, 0px); max-width: calc(100vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)); }
        @media (max-width: 720px) { .readingOutlinePanel { inset-inline-start: env(safe-area-inset-left, 0px); inset-inline-end: env(safe-area-inset-right, 0px); } }
      `});
      await page.locator('.readingOutlineTrigger').click();
      const m = await page.evaluate(() => {
        const rect = s => { const e = document.querySelector(s); if (!e) throw Error(`Missing ${s}`); const r=e.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}; };
        const panel = document.querySelector('.readingOutlinePanel');
        return {button:rect('.readingOutlineTrigger'),panel:rect('.readingOutlinePanel'),header:rect('.siteHeader'),scrollWidth:document.documentElement.scrollWidth,visible:!panel.hidden && getComputedStyle(panel).display !== 'none'};
      });
      const rightLimit = test.viewport.width-test.insets.right;
      console.log(JSON.stringify({label,...test,status:response.status(),...m,rightLimit,panelRightOver:Math.max(0,m.panel.right-rightLimit),panelLeftOver:Math.max(0,test.insets.left-m.panel.left),panelBottomOver:Math.max(0,m.panel.bottom-(test.viewport.height-test.insets.bottom))}));
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
