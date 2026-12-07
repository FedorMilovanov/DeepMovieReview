// Does the canonical-reader audit measure the landing before the product has
// corrected it?
//
// This replays the cold-anchor journey of `scripts/canonical-reader-audit.mjs`
// as it was before commit 32934484 — `document.fonts.ready`, then "top and
// scrollY unchanged for 4 x 80 ms" — and keeps watching for nine seconds, so
// the audit's verdict and the reader's real end state are printed side by side.
// Since 32934484 the audit waits for `data-reader-anchor="settled"` instead;
// this script keeps the old sampler on purpose, to reproduce the hole.
//
//   BASE_URL=http://127.0.0.1:3212 CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/cold-anchor-audit-timing.mjs 1920 1080 300 6
//
// Arguments: width height fontDelayMs runs. Under CPU load the hole opens:
//   for i in 1 2 3; do node -e "while(true){}" & done
import { chromium } from "playwright-core";

const [width = "1920", height = "1080", delay = "300", runs = "6"] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const targetId = "truman-article-camera-film";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

for (let run = 0; run < Number(runs); run++) {
  const context = await browser.newContext({ viewport: { width: Number(width), height: Number(height) }, reducedMotion: "reduce" });
  await context.route("**/*.woff2", async route => {
    await new Promise(r => setTimeout(r, Number(delay)));
    await route.continue();
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const log = (window.__probe = { scrolls: [], hydratedAt: null, loadAt: null, fontsAt: null });
    addEventListener("load", () => { log.loadAt = Math.round(performance.now()); });
    document.fonts.addEventListener("loadingdone", () => { log.fontsAt = Math.round(performance.now()); });
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (...args) {
      log.scrolls.push({ t: Math.round(performance.now()), id: this.id || String(this.className) });
      return original.apply(this, args);
    };
    const tick = () => {
      if (log.hydratedAt === null && document.querySelector("#reading-outline-slot .readingOutlineTrigger")) {
        log.hydratedAt = Math.round(performance.now());
      }
      if (performance.now() < 12000) setTimeout(tick, 20);
    };
    tick();
  });
  await page.goto(`${base}/films/the-truman-show?spoilers=full#${targetId}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const auditTime = await page.evaluate(() => new Promise(resolve => {
    const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!anchor) return resolve({ at: Math.round(performance.now()), top: null });
    const deadline = performance.now() + 4000;
    let previous = "";
    let stable = 0;
    const sample = () => {
      const now = `${Math.round(anchor.getBoundingClientRect().top)}:${Math.round(window.scrollY)}`;
      stable = now === previous ? stable + 1 : 0;
      previous = now;
      if (stable >= 4 || performance.now() > deadline) {
        return resolve({ at: Math.round(performance.now()), top: anchor.getBoundingClientRect().top });
      }
      setTimeout(sample, 80);
    };
    sample();
  }));
  const expected = await page.locator(`#${targetId}`).evaluate(el =>
    parseFloat(getComputedStyle(el).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop));
  await page.waitForTimeout(9000);
  const data = await page.evaluate(() => ({ finalTop: document.getElementById("truman-article-camera-film").getBoundingClientRect().top, ...window.__probe }));
  const verdict = Math.abs(auditTime.top - expected) > 3 ? " FAIL" : "";
  console.log(`run ${run + 1}: audit samples at ${auditTime.at}ms -> top ${auditTime.top?.toFixed(1)} (drift ${(auditTime.top - expected).toFixed(1)}${verdict});`
    + ` final at 9s top ${data.finalTop.toFixed(1)} (drift ${(data.finalTop - expected).toFixed(1)}); load ${data.loadAt}ms fonts ${data.fontsAt}ms hydrated ${data.hydratedAt}ms;`
    + ` scrollIntoView ${data.scrolls.length ? data.scrolls.map(s => `${s.t}:${s.id}`).join(" ") : "none"}`);
  await context.close();
}
await browser.close();
