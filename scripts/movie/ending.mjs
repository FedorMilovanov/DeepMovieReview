/** End-to-end checks for the final scenes, including short screens and a skipped answer. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const path = (process.env.BASE_URL ?? "http://127.0.0.1:3181") + "/films/the-truman-show/watch";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});

try {
  for (const [width, height] of [[1280, 720], [1366, 815], [390, 844], [320, 568]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    page.setDefaultTimeout(9000);
    const words = page.locator(".words");
    const next = page.locator(".deck .forward");
    const look = page.locator(".script .look");
    const at = async (scene, view) => {
      await page.locator(`.hall[data-ready=true][data-part="${scene - 1}"] .art[data-look="${view - 1}"]`).waitFor();
      await page.locator("dialog[open]").waitFor({ state: "detached" });
      assert.equal(new URL(page.url()).hash, `#scene-${scene}-${view}`);
    };
    const enter = async (scene, view) => {
      await page.goto(`${path}#scene-${scene}-${view}`, { waitUntil: "domcontentloaded" });
      await page.locator(".gate .forward").click();
      await at(scene, view);
    };
    for (const [i, expected] of [/предложили остаться/, /советовали уйти/, /Вспомните кухню/].entries()) {
      // A fresh document for every path. Changing just the hash preserves the session.
      await page.goto("about:blank");
      await enter(7, 2);
      if (i < 2) {
        await page.locator(".answers button").nth(i).focus();
        await page.keyboard.press("Enter");
      } else {
        await look.nth(1).focus();
      }
      await page.keyboard.press("ArrowRight");
      await at(7, 3);
      if (i < 2) await page.locator(".look[aria-pressed=true]:focus").waitFor();
      await next.click();
      await at(8, 1);
      assert.match(await words.innerText(), expected);
      await page.goBack();
      await at(7, 3);
      await page.goForward();
      await at(8, 1);
      assert.match(await words.innerText(), expected);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator(".gate .forward").click();
      await at(8, 1);
      assert.match(await words.innerText(), /Вспомните кухню/);
    }

    await page.goto("about:blank");
    await enter(9, 3);
    await page.evaluate(() => document.fonts.ready);
    assert.match(await words.innerText(), /разрешения на съёмку/);
    assert.equal(await words.locator("a").count(), 0);
    const bottom = await next.evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    if (width >= 1280) assert.ok(bottom <= height, `${width}: deck ends at ${bottom}`);
    await next.focus();
    await next.scrollIntoViewIfNeeded();
    assert.ok(await next.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el === document.activeElement && r.bottom <= innerHeight && r.top >= 0 &&
        [0.2, 0.5, 0.8].every((x) => el.contains(document.elementFromPoint(r.left + x * r.width, r.top + r.height / 2)));
    }), "forward button is focusable and unobstructed");
    await look.first().click();
    await page.getByRole("button", { name: "Открыть эскизы" }).click();
    await at(9, 2);
    const source = page.getByRole("button", { name: "Рассказ режиссёра" });
    await source.click();
    assert.match(await page.locator(".notes a").getAttribute("href"), /cinephiliabeyond\.org/);
    await page.keyboard.press("Escape");
    await at(9, 2);
    await page.locator(".options button:focus").waitFor();
    await page.getByRole("button", { name: "Повернуть зеркало" }).click();
    await at(9, 3);
    const pair = page.locator(".mirror .pairAction");
    if (await pair.count()) {
      await pair.click();
      assert.equal(await page.locator(".cut .scriptureLink").count(), 0);
      await page.locator(".cut .look").last().click();
      const passage = page.locator(".cut .interpretation .scriptureLink");
      assert.match(await passage.getAttribute("href"), /19\/138/);
      await page.keyboard.press("Escape");
      await at(9, 3);
    }
    await next.focus();
    await page.keyboard.press("Enter");
    await page.locator(".gate .forward").click();
    await at(10, 1);
    await look.nth(1).click();
    assert.match(await words.innerText(), /пульту/);
    await look.last().click();
    await at(10, 3);
    console.log("Ending OK", { width, height, bottom });
    await page.close();
  }
} finally {
  await browser.close();
}
