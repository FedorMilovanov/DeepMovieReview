import { chromium } from "/home/user/DeepMovieReview/.audit/candidate/node_modules/playwright-core/index.mjs";
import { createHash } from "node:crypto";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (let run = 0; run < 3; run++) {
  const context = await browser.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3219/", { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
  const shot = await page.screenshot({ fullPage: true });
  console.log("run", run, createHash("sha256").update(shot).digest("hex").slice(0, 32));
  await context.close();
}
await browser.close();
