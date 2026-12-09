// Narrow diagnostic, not a replacement for canonical-reader.
// Usage from repo root: node THIS_FILE baselineURL candidateURL [rounds=3] [wheel]
import { chromium } from "playwright-core";
const bases = process.argv.slice(2, 4);
if (bases.length !== 2) throw new Error("Provide baseline and candidate URLs");
const rounds = Number(process.argv[4] ?? 3);
const wheel = process.argv[5] === "wheel";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
try {
  for (let round = 1; round <= rounds; round++) {
    for (const delay of [300, 700]) {
      // Alternate arm order to reduce systematic warm-up/order bias.
      for (const arm of round % 2 ? [0, 1] : [1, 0]) {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
        try {
          let fonts = 0;
          await context.route("**/*.woff2", async route => {
            fonts++;
            await new Promise(resolve => setTimeout(resolve, delay));
            await route.continue();
          });
          await context.addInitScript(() => {
            window.__settlementScrolls = [];
            window.__settlementWheels = [];
            window.addEventListener("wheel", event => {
              window.__settlementWheels.push({ ms: performance.now(), trusted: event.isTrusted, deltaY: event.deltaY, y: scrollY });
            }, { passive: true });
            const original = Element.prototype.scrollIntoView;
            Element.prototype.scrollIntoView = function (...args) {
              window.__settlementScrolls.push({ ms: performance.now(), id: this.id, y: scrollY });
              return original.apply(this, args);
            };
          });
          const page = await context.newPage();
          await page.exposeFunction("__settlementWheel", async () => {
            await page.mouse.move(1100, 450);
            await page.mouse.wheel(0, 600);
            await page.waitForTimeout(200);
          });
          const errors = [];
          page.on("pageerror", error => errors.push(error.message));
          await page.goto(`${bases[arm]}/films/the-truman-show?spoilers=full#truman-article-camera-film`, { waitUntil: "load" });
          await page.evaluate(() => document.fonts.ready);
          const result = await page.evaluate(async useWheel => {
            const anchor = document.getElementById("truman-article-camera-film");
            if (!anchor) throw new Error("Missing anchor");
            const start = performance.now();
            const read = () => {
              const top = anchor.getBoundingClientRect().top;
              const expected = parseFloat(getComputedStyle(anchor).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
              return { ms: Math.round(performance.now() - start), top, expected, drift: top - expected, y: Math.round(scrollY) };
            };
            let previous = "", stable = 0, early, input;
            const samples = [];
            while (performance.now() - start < 5500) {
              const sample = read();
              samples.push(sample);
              const key = `${Math.round(sample.top)}:${sample.y}`;
              stable = key === previous ? stable + 1 : 0;
              previous = key;
              if (!early && (stable >= 4 || sample.ms > 4000)) {
                early = sample;
                if (useWheel) {
                  const at = performance.now();
                  await window.__settlementWheel();
                  input = { at, after: read() };
                }
              }
              await new Promise(resolve => setTimeout(resolve, 80));
            }
            return { attribute: document.documentElement.dataset.scrollBehavior ?? null, early, input, scrolls: window.__settlementScrolls, wheels: window.__settlementWheels, final: read(), samples };
          }, wheel);
          console.log(JSON.stringify({ round, delay, wheel, arm: arm ? "candidate" : "baseline", fonts, errors, ...result }));
        } finally { await context.close(); }
      }
    }
  }
} finally { await browser.close(); }
