// Run from the repository root with CHROME_BIN set.
// node docs/115-AUDIT-EVIDENCE/nav-landing-remedy-check.mjs BASE_URL [top|bottom]
// "bottom" is a negative-control expectation, not acceptable product behavior.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://127.0.0.1:3216").replace(/\/$/, "");
const expected = process.argv[3] ?? "top";
assert.ok(["top", "bottom"].includes(expected), "expectation must be top or bottom");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const state = page => page.evaluate(() => ({
  path: location.pathname, y: Math.round(window.scrollY),
  max: Math.round(document.documentElement.scrollHeight - innerHeight),
  attribute: document.documentElement.dataset.scrollBehavior ?? null,
}));
let failures = 0;
try {
  for (let index = 1; index <= 3; index += 1) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    try {
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      const response = await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "networkidle" });
      assert.equal(response.status(), 200, "article response");
      await page.locator('a[href*="/dive"]').first().click();
      await page.waitForURL(url => url.pathname.includes("/dive"));
      await page.waitForTimeout(1800);
      const dive = await state(page);
      assert.equal(dive.y, 0, "DIVE source must start at top");
      // A property on window disappears on full navigation, unlike sessionStorage.
      const token = `return-probe-${index}`;
      await page.evaluate(value => { window.__returnProbeToken = value; }, token);
      const link = page.locator('a[href^="/films/the-truman-show"]').first();
      const box = await link.boundingBox();
      assert.ok(box && box.width > 0 && box.height > 0, "return link has geometry");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      assert.ok(x >= 0 && x < 1280 && y >= 0 && y < 800, "return link center is visible without scrolling");
      await page.mouse.click(x, y);
      await page.waitForURL(url => url.pathname === "/films/the-truman-show");
      await page.waitForTimeout(3800);
      const back = await state(page);
      assert.equal(await page.evaluate(() => window.__returnProbeToken), token, "return must be client-side");
      assert.ok(back.max > 1000, "destination must contain the full article");
      if (expected === "top") assert.ok(back.y <= 2, `expected top, got ${back.y}/${back.max}`);
      else assert.ok(Math.abs(back.max - back.y) <= 2, `negative control expected bottom, got ${back.y}/${back.max}`);
      assert.deepEqual(errors, [], "page errors");
      console.log(`PASS ${index}: ${back.path} y=${back.y}/${back.max}, attribute=${back.attribute}, client-side=true, expected=${expected}`);
    } catch (error) {
      failures += 1;
      console.error(`FAIL ${index}: ${error.message}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(`DIVE return: ${3 - failures}/3 matched ${expected}; failures=${failures}`);
if (failures) process.exitCode = 1;
