import { chromium } from "/home/user/DeepMovieReview/.audit/candidate/node_modules/playwright-core/index.mjs";
import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3219";
const outDir = process.env.SHOT_DIR ?? "/tmp/shots-fixed2";
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const pages = ["/", "/films", "/films/the-truman-show", "/films/the-truman-show?spoilers=full", "/films/the-truman-show/making", "/methodology"];
const widths = [320, 390, 768, 1440];
const manifest = {};
for (const path of pages) {
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const step = window.innerHeight;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForFunction(() => [...document.images].every((img) => img.complete), null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(500);
    const shot = await page.screenshot({ fullPage: true });
    const key = path.replaceAll("/", "_") + "_" + width;
    manifest[key] = createHash("sha256").update(shot).digest("hex").slice(0, 32);
    writeFileSync(outDir + "/" + key + ".png", shot);
    await context.close();
  }
}
await browser.close();
writeFileSync(outDir + "/manifest.json", JSON.stringify(manifest, null, 1));
console.log("captured", Object.keys(manifest).length);
