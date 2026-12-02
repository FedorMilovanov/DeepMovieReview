// Independent post-fix evidence: actual keyboard focus and actual navigation buttons.
// The draft is not focusable; do not artificially add tabindex or treat it as a link.
// Screenshots are evidence for human review, not automated visual acceptance.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [base, out] = process.argv.slice(2);
const { PLAYWRIGHT_MODULE: mod, CHROME_BIN: bin, SOURCE_SHA: source, BUILD_ID: build } = process.env;
if (!base || !out || !mod || !bin || !/^[0-9a-f]{40}$/.test(source || '') || !build) {
  throw Error('base outputDir PLAYWRIGHT_MODULE CHROME_BIN SOURCE_SHA (40 hex) BUILD_ID required');
}
// Optional CSS injection is a scratch experiment, NOT the source build and never an integrated after.
if (process.env.STYLE_OVERRIDE && process.env.ALLOW_SYNTHETIC_STYLE !== '1') throw Error('STYLE_OVERRIDE requires ALLOW_SYNTHETIC_STYLE=1');
const styleText = process.env.STYLE_OVERRIDE ? fs.readFileSync(process.env.STYLE_OVERRIDE, 'utf8') : null;
const syntheticStyle = styleText === null ? null : { file: process.env.STYLE_OVERRIDE, sha256: crypto.createHash('sha256').update(styleText).digest('hex') };
fs.mkdirSync(out, { recursive: true });
const { chromium } = await import(pathToFileURL(mod).href);
const browser = await chromium.launch({ executablePath: bin, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
console.log(JSON.stringify({ kind: 'metadata', base, source, build, syntheticStyle, browser: browser.version(), note: 'Caller-supplied source/build, verify server independently. If syntheticStyle is non-null, CSS is injected after load: this is NOT an integrated after. Real Tab and mouse navigation; DPR emulated, zoom 100%; screenshots need actual visual review. No synthetic tabindex.' }));
let failed = 0;
try {
  const widths = (process.env.WIDTHS || '320,390,820,1440').split(',').map(Number);
  const dprs = (process.env.DPRS || '1,1.25,2').split(',').map(Number);
  if (widths.some(v => !Number.isFinite(v) || v < 320) || dprs.some(v => !Number.isFinite(v) || v <= 0)) throw Error('invalid WIDTHS/DPRS');
  for (const width of widths) for (const dpr of dprs) {
    const height = width < 600 ? 844 : 900;
    const forcedColors = process.env.FORCED_COLORS === 'active' ? 'active' : 'none';
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, reducedMotion: 'no-preference', forcedColors });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const tag = `${width}-dpr${String(dpr).replace('.', 'p')}`;
    try {
      const response = await page.goto(base + '/', { waitUntil: 'load' });
      if (styleText !== null) await page.addStyleTag({ content: styleText });
      await page.waitForTimeout(1000);
      const snapshot = () => page.evaluate(() => {
        const rect = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
        const track = document.querySelector('.coverReelTrack');
        if (!track) throw Error('track missing');
        const styles = getComputedStyle(track);
        const cards = [...track.querySelectorAll('.coverReelLink')].map(el => {
          const style = getComputedStyle(el), status = el.querySelector('.coverReelStatus, .coverReelAvailability');
          return { rect: rect(el), tag: el.tagName, href: el.getAttribute('href'), role: el.getAttribute('role'), label: el.getAttribute('aria-label'), focus: el === document.activeElement, focusVisible: el.matches(':focus-visible'), outline: style.outline, outlineOffset: style.outlineOffset, borderRadius: style.borderRadius, status: status?.textContent?.trim() ?? null, statusRect: rect(status), draftStatusOccurrences: (el.innerText.match(/В разработке/gi) || []).length, statusSelectors: [...el.querySelectorAll('.coverReelStatus, .coverReelAvailability')].map(s => ({ className: s.className, text: s.textContent.trim(), rect: rect(s) })), cta: el.querySelector('.coverReelCta')?.textContent?.trim() ?? null };
        });
        return { scrollY, activeTag: document.activeElement?.tagName, supportsHas: CSS.supports('selector(:has(*))'), viewport: { width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth, documentHeight: document.documentElement.scrollHeight }, track: { rect: rect(track), left: track.scrollLeft, clientWidth: track.clientWidth, scrollWidth: track.scrollWidth, paddingLeft: styles.paddingLeft, paddingRight: styles.paddingRight, marginLeft: styles.marginLeft, marginRight: styles.marginRight, overflowX: styles.overflowX, scrollPaddingInline: styles.scrollPaddingInline, scrollSnapType: styles.scrollSnapType }, cards, nav: [...document.querySelectorAll('.coverReelNav button')].map(e => ({ label: e.getAttribute('aria-label'), disabled: e.disabled })) };
      });
      const beforeTab = await snapshot();
      const focused = [];
      for (let i = 0; i < 50; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => ({ tag: document.activeElement?.tagName, text: document.activeElement?.textContent?.trim().slice(0, 60), isCard: document.activeElement?.matches('.coverReelLink') }));
        focused.push(info);
        if (info.isCard) break;
      }
      if (!focused.at(-1)?.isCard) throw Error('first focusable card not reached within 50 Tabs');
      const focusImmediate = await snapshot();
      await page.waitForTimeout(500);
      const focus500ms = await snapshot();
      // Let browser scroll and transitions settle. No programmatic card focus.
      await page.waitForTimeout(4500);
      const capture = async state => {
        const data = await snapshot();
        const image = process.env.SCREENSHOTS === '0' ? null : `${tag}-${state}.png`;
        if (image) await page.screenshot({ path: path.join(out, image), scale: 'device' });
        const card = data.cards[state === 'last-nav' ? data.cards.length - 1 : 0]?.rect;
        const crops = [];
        if (card && image) {
          // Native-device-pixel crops; retain full viewport alongside them for composition.
          const left = Math.max(0, Math.floor(card.left - 12)), right = Math.min(width, Math.ceil(card.right + 12));
          const top = Math.max(0, Math.floor(card.top - 12)), bottom = Math.min(height, Math.ceil(card.bottom + 12));
          const regions = [
            { suffix: 'left', x: left, y: top, width: Math.min(right - left, 48), height: bottom - top },
            // If the real right edge is outside the viewport this crop cannot prove it; the full viewport remains evidence of clipping.
            { suffix: 'right', x: Math.max(left, Math.floor(card.right - 36)), y: top, width: right - Math.max(left, Math.floor(card.right - 36)), height: bottom - top },
            { suffix: 'bottom', x: left, y: Math.max(top, Math.floor(card.bottom - 30)), width: right - left, height: bottom - Math.max(top, Math.floor(card.bottom - 30)) },
          ];
          for (const region of regions) if (region.width > 0 && region.height > 0) {
            const crop = `${tag}-${state}-${region.suffix}-1to1.png`;
            await page.screenshot({ path: path.join(out, crop), clip: { x: region.x, y: region.y, width: region.width, height: region.height }, scale: 'device' });
            crops.push(crop);
          }
        }
        console.log(JSON.stringify({ width, height, dpr, forcedColors, state, status: response.status(), focused, image, crops, data, errors }));
      };
      await capture('first-keyboard-focus');
      await page.keyboard.press('Tab');
      const blurImmediate = await snapshot();
      await page.waitForTimeout(500);
      const blur500ms = await snapshot();
      console.log(JSON.stringify({ width, height, dpr, forcedColors, state: 'focus-stability', beforeTab, focusImmediate, focus500ms, blurImmediate, blur500ms, errors }));
      // The buttons have tabindex=-1 but are real pointer controls; click until the end.
      const next = page.getByRole('button', { name: 'Следующая обложка' });
      let stalled = 0;
      for (let i = 0; i < 12 && await next.isEnabled(); i++) {
        const before = await snapshot();
        await next.click(); await page.waitForTimeout(900);
        const after = await snapshot();
        console.log(JSON.stringify({ width, height, dpr, forcedColors, state: 'nav-next-step', step: i + 1, before, after, errors }));
        stalled = Math.abs(after.track.left - before.track.left) < 0.5 ? stalled + 1 : 0;
        if (stalled >= 2) break;
      }
      const nextStillEnabled = await next.isEnabled();
      await capture('last-nav');
      if (nextStillEnabled) {
        failed++;
        console.log(JSON.stringify({ width, height, dpr, forcedColors, state: 'nav-next-incomplete', error: 'next still enabled after repeated clicks or no movement', errors }));
      }
      const prev = page.getByRole('button', { name: 'Предыдущая обложка' });
      for (let i = 0; i < 12 && await prev.isEnabled(); i++) {
        const before = await snapshot();
        await prev.click(); await page.waitForTimeout(900);
        console.log(JSON.stringify({ width, height, dpr, forcedColors, state: 'nav-prev-step', step: i + 1, before, after: await snapshot(), errors }));
      }
      if (await prev.isEnabled()) throw Error('previous navigation did not reach start in 12 clicks');
      await capture('first-nav-return');
    } catch (error) {
      failed++;
      console.log(JSON.stringify({ width, height, dpr, error: String(error), errors }));
    } finally { await context.close(); }
  }
} finally { await browser.close(); if (failed) process.exitCode = 1; }
