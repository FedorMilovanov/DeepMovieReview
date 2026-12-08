// The cold-anchor measurement of cold-anchor-10x.mjs with the font delay and the
// number of rounds as arguments. Same measurement as the cold-anchor journey of
// `scripts/canonical-reader-audit.mjs`.
//
//   CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/cold-anchor-10x-delay.mjs http://127.0.0.1:3212 [fontDelayMs=300] [rounds=10]
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const fontDelayMs = Number(process.argv[3] ?? 300);
const rounds = Number(process.argv[4] ?? 10);
const targetId = "truman-article-camera-film";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
for (const [width, height] of [[768, 1024], [1280, 800]]) {
  const drifts = [];
  for (let run = 0; run < rounds; run++) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    let delayedFonts = 0;
    await context.route("**/*.woff2", async route => {
      delayedFonts++;
      await new Promise(r => setTimeout(r, fontDelayMs));
      await route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(`${base}/films/the-truman-show?spoilers=full#${targetId}`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise(resolve => {
      const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (!anchor) return resolve();
      const deadline = performance.now() + 4000;
      let previous = "";
      let stable = 0;
      const sample = () => {
        const now = `${Math.round(anchor.getBoundingClientRect().top)}:${Math.round(window.scrollY)}`;
        stable = now === previous ? stable + 1 : 0;
        previous = now;
        if (stable >= 4 || performance.now() > deadline) return resolve();
        setTimeout(sample, 80);
      };
      sample();
    }));
    const geometry = await page.locator(`#${targetId}`).evaluate(el => ({
      top: el.getBoundingClientRect().top,
      expected: parseFloat(getComputedStyle(el).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
    }));
    drifts.push({ drift: +(geometry.top - geometry.expected).toFixed(2), delayedFonts, errors: errors.length });
    await context.close();
  }
  const failed = drifts.filter(d => Math.abs(d.drift) > 3);
  console.log(`${base} delay ${fontDelayMs}ms ${width}x${height}: ${rounds - failed.length}/${rounds} within 3px; drifts ${drifts.map(d => d.drift).join(", ")};`
    + ` fonts delayed per run ${drifts.map(d => d.delayedFonts).join(",")}; pageErrors ${drifts.reduce((a, d) => a + d.errors, 0)}`);
}
await browser.close();
