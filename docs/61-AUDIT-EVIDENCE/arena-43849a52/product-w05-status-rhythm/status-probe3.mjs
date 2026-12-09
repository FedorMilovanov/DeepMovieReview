import { chromium } from '/home/user/pw/node_modules/playwright-core/index.mjs';
const outDir = '/home/user/DeepMovieReview/docs/61-AUDIT-EVIDENCE/arena-43849a52/product-w05-status-rhythm';
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const errors = [];

const SKIN = `
.articleParagraph + .claimLedger, .articleParagraph + .evidenceBasis { margin-top: 2px; }
.claimLedger{
  font: 10.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace !important;
  letter-spacing: .14em; text-transform: uppercase;
  color: rgba(242,238,230,.42) !important;
  margin: 2px 0 0 !important; padding: 0 !important;
  border: 0 !important; background: none !important;
  max-width: none !important;
}
.claimLedger::before{ content:"◆ "; color: rgba(216,162,74,.55); font-size: 8px; vertical-align: 1.5px; }
.evidenceBasis{
  font: 10.5px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace !important;
  color: rgba(242,238,230,.36) !important;
  margin: 1px 0 0 !important; padding: 0 !important; border: 0 !important;
}
.evidenceBasis span{ letter-spacing: .12em; text-transform: uppercase; color: rgba(216,162,74,.42); }
.articleBody details{ margin: 8px 0 !important; border: 0 !important; background: none !important; padding: 0 0 0 2px !important; }
.articleBody details summary{
  font: 10.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace !important;
  letter-spacing: .12em; text-transform: uppercase;
  color: rgba(242,238,230,.45) !important;
  padding: 2px 0 !important; border: 0 !important; background: none !important;
}
.articleBody details[open] summary{ color: rgba(216,162,74,.7) !important; }
`;

async function measure(page) {
  return page.evaluate(() => {
    const out = { ledger: [], basis: [], details: [], prose: 0 };
    for (const el of document.querySelectorAll('.claimLedger')) {
      const r = el.getBoundingClientRect();
      const prev = el.previousElementSibling;
      const pb = prev ? prev.getBoundingClientRect().bottom : null;
      out.ledger.push({ h: Math.round(r.height), gapAbove: pb === null ? null : Math.round(r.top - pb), txt: el.textContent.trim().slice(0, 30) });
    }
    for (const el of document.querySelectorAll('.evidenceBasis')) {
      const r = el.getBoundingClientRect();
      out.basis.push({ h: Math.round(r.height), txt: el.textContent.trim().slice(0, 30) });
    }
    for (const d of document.querySelectorAll('.articleBody details')) {
      const r = d.getBoundingClientRect();
      out.details.push({ h: Math.round(r.height) });
    }
    out.prose = document.querySelectorAll('.articleParagraph').length;
    out.sumLedgerH = out.ledger.reduce((a, b) => a + b.h, 0);
    out.sumBasisH = out.basis.reduce((a, b) => a + b.h, 0);
    out.sumDetailsH = out.details.reduce((a, b) => a + b.h, 0);
    const s = getComputedStyle(document.querySelector('.claimLedger'));
    out.ledgerStyle = { font: s.font.slice(0, 50), color: s.color, bg: s.backgroundColor, border: s.borderTopWidth + ' ' + s.borderTopColor, margin: s.margin };
    return out;
  });
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:3225/films/the-truman-show', { waitUntil: 'load' });
await page.waitForTimeout(900);
const before = await measure(page);
console.log('BEFORE', JSON.stringify(before));
const y0 = await page.evaluate(() => { const h = document.querySelector('h1'); return Math.max(0, h.getBoundingClientRect().top + window.scrollY - 40); });
await page.screenshot({ path: outDir + '/before-desktop-ch1.png', clip: { x: 0, y: y0, width: 1440, height: 2600 }, fullPage: true });
await page.addStyleTag({ content: SKIN });
await page.waitForTimeout(300);
const after = await measure(page);
console.log('AFTER', JSON.stringify(after));
await page.screenshot({ path: outDir + '/after-desktop-ch1.png', clip: { x: 0, y: y0, width: 1440, height: 2600 }, fullPage: true });
// mobile A/B
const mp = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mp.goto('http://localhost:3225/films/the-truman-show', { waitUntil: 'load' });
await mp.waitForTimeout(900);
const my0 = await mp.evaluate(() => { const h = document.querySelector('h1'); return Math.max(0, h.getBoundingClientRect().top + window.scrollY - 30); });
await mp.screenshot({ path: outDir + '/before-mobile-ch1.png', clip: { x: 0, y: my0, width: 390, height: 2400 }, fullPage: true });
await mp.addStyleTag({ content: SKIN });
await mp.waitForTimeout(300);
await mp.screenshot({ path: outDir + '/after-mobile-ch1.png', clip: { x: 0, y: my0, width: 390, height: 2400 }, fullPage: true });
console.log('JS_ERRORS=' + JSON.stringify(errors));
await browser.close();
console.log('PROBE3_DONE');
