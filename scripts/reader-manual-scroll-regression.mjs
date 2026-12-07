// Production-browser regression: a fragment arrival must yield to manual reading.
// BASE_URL points at an already-built running site. No timeout relaxation or
// simulated scrollIntoView: wheel input and actual scrollY are observed.
import { chromiumExecutable } from "./lib/chromium-exe.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3227";
const browser = await chromium.launch({
  executablePath: chromiumExecutable({ preferred: "CHROMIUM_PATH" }),
  args: ["--no-sandbox"],
});
try {
  for (const width of [320, 390, 480, 768, 1024, 1440, 1920]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${base}/films/the-truman-show?spoilers=full#truman-article-machine`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1700);
    const initial = await page.evaluate(() => scrollY);
    await page.mouse.move(width / 2, 450);
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(150);
    const moved = await page.evaluate(() => scrollY);
    assert.ok(moved > initial + 300, `${width}: wheel must actually move the reader`);
    // Cover the entire former 3200ms delayed-correction window after input.
    await page.waitForTimeout(3500);
    const settled = await page.evaluate(() => scrollY);
    assert.ok(Math.abs(settled - moved) <= 3,
      `${width}: manual position was stolen (${moved} -> ${settled})`);
    assert.deepEqual(errors, [], `${width}: no script errors`);
    console.log(`PASS ${width}: manual scroll retained (${initial} -> ${moved} -> ${settled})`);
    await page.close();
  }
} finally {
  await browser.close();
}
