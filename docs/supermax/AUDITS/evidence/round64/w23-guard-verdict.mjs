/**
 * R64 / W23 — прогон ТОЧНОГО guard-а VERNIER из `e522f442` против интегрированной
 * головы и двух вариантов исправления.
 *
 * Копия измерения и обоих assert-ов взята из
 * `9bd677f-cover-reel-w21-tests.patch` @ e522f4428e91ad4ff7d2a920017ff2f206cfb69b
 * (blob патча 11206 B). Продукт не меняется: варианты применяются как отдельные
 * браузерные контексты, поэтому голова остаётся нетронутой.
 *
 * Сравниваются: (1) голова как есть, (2) minimal-no-type VERNIER,
 * (3) устранение причины — скоупинг устаревшего `.journalFilms h2`.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r64-guard-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

// --- verbatim measurement from the exported patch ---
const measure = `(() => {
  const reel = document.querySelector(".coverReel");
  const head = document.querySelector(".coverReelHead");
  const kicker = document.querySelector(".coverReelKicker");
  const nav = document.querySelector(".coverReelNav");
  const track = document.querySelector(".coverReelTrack");
  const poster = document.querySelector(".coverReelPoster");
  const video = document.querySelector(".coverReelVideo");
  if (!reel || !head || !kicker || !nav || !track || !poster || !video) return null;
  const reelRect = reel.getBoundingClientRect();
  const headRect = head.getBoundingClientRect();
  const kickerRect = kicker.getBoundingClientRect();
  const kickerRange = document.createRange();
  kickerRange.selectNodeContents(kicker);
  const kickerTextRect = kickerRange.getBoundingClientRect();
  const navRect = nav.getBoundingClientRect();
  const trackRect = track.getBoundingClientRect();
  return {
    vw: window.innerWidth,
    reelLeft: reelRect.left, reelRight: reelRect.right, headRight: headRect.right,
    headClientWidth: head.clientWidth, headScrollWidth: head.scrollWidth,
    kickerRight: kickerRect.right, kickerTextRight: kickerTextRect.right,
    navLeft: navRect.left, navRight: navRect.right,
    trackLeft: trackRect.left, trackRight: trackRect.right,
    posterClip: getComputedStyle(poster).clipPath, videoClip: getComputedStyle(video).clipPath,
  };
})()`;

const verdict = (b) => ({
  fitsViewport: b.headScrollWidth <= b.headClientWidth + 1 && b.navRight <= b.vw - 12 && b.trackRight <= b.vw - 12,
  noCollision: b.kickerRight <= b.navLeft + 0.5 && b.kickerTextRight <= b.navLeft - 4,
  mediaClip: b.posterClip === "inset(0px 0px 4%)" && b.videoClip === "inset(0px 0px 4%)",
});

// minimal-no-type: the three CSS changes the patch actually makes to the head.
const minimalNoType = `.coverReel{min-width:0;grid-template-columns:minmax(0,1fr);}
.coverReelKicker{min-width:0;}
@media (max-width:420px){.coverReelHead{gap:.5rem;}.coverReelKicker{gap:.45rem;}.coverReelKicker>span{width:1.1rem;}}`;

const rows = [];
for (const width of [320, 390]) {
  for (const variant of ["integrated", "minimal-no-type", "scope-legacy-h2"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 640 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    let removed = 0;
    if (variant === "minimal-no-type") { await page.addStyleTag({ content: minimalNoType }); }
    if (variant === "scope-legacy-h2") {
      // Exactly the proposed product change: the legacy journal heading rule
      // must not reach the cover-reel kicker. CSSOM removal models the scoping.
      removed = await page.evaluate(() => {
        let n = 0;
        for (const s of [...document.styleSheets]) {
          let rs; try { rs = [...s.cssRules]; } catch { continue; }
          for (let i = rs.length - 1; i >= 0; i--)
            if (rs[i].selectorText === ".journalFilms h2" && /font:/.test(rs[i].style.cssText)) { s.deleteRule(i); n++; }
        }
        return n;
      });
    }
    await page.locator(".coverReelHead").scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const box = await page.evaluate(measure);
    const v = verdict(box);
    const font = await page.evaluate(() => { const c = getComputedStyle(document.querySelector(".coverReelKicker")); return c.fontSize + " " + c.fontFamily.split(",")[0]; });
    rows.push({ width, variant, legacyRulesRemoved: removed, kickerFont: font, ...v, box });
    console.log(`${width}px ${variant.padEnd(16)} fits=${v.fitsViewport} noCollision=${v.noCollision} clip=${v.mediaClip} font="${font}" navRight=${box.navRight.toFixed(2)} vw-12=${box.vw - 12} textRight=${box.kickerTextRight.toFixed(2)} navLeft=${box.navLeft.toFixed(2)}`);
    await page.screenshot({ path: join(out, `guard-${width}-${variant}.png`) });
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "w23-guard-verdict.json"), JSON.stringify({
  head: "ef7ed599a0f21151723fba1766902ed2c8ad10c5",
  guardSource: "9bd677f-cover-reel-w21-tests.patch @ e522f4428e91ad4ff7d2a920017ff2f206cfb69b (11206 B)",
  serverProductIdenticalTo: "9bd677f (cover-reel.css 0cf48486, catalog.css c85d459d, cover-reel.tsx 323aab02, observatory-hero.tsx fb653ed6)",
  engine: "Chromium 153", rows,
}, null, 2) + "\n");
console.log(`written: ${join(out, "w23-guard-verdict.json")}`);
