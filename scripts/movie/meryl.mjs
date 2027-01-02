import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const film = process.env.BASE_URL + "/films/the-truman-show";
const essay = film + "/heroes/meryl";
const offline = process.argv.includes("--offline");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"] });
try {
  if (!offline) {
    for (const headers of [{}, { RSC: "1" }]) {
      const html = await (await fetch(essay + "?spoilers=minor", { headers })).text();
      assert.match(html, /При тебе можно говорить/);
      assert.doesNotMatch(html, /Рекламная пауза|Человек у монитора/);
    }
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(essay);
    await plain.locator("#continue a").first().click();
    assert.equal(await plain.locator("article section").count(), 5);
    await plain.close();
  }
  for (const width of [390, 1280, 320, 844]) {
    const p = await browser.newPage({ viewport: { width, height: width === 844 ? 390 : 820 }, reducedMotion: "reduce" });
    const q = s => p.locator(s);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(12000);
    if (offline) await p.goto(new URL(process.argv[3]).href);
    else {
      await p.goto(process.env.BASE_URL + "/#heroes");
      await q('#heroes a[href$="/meryl"]').click();
    }
    assert.equal(await q("article section:visible").count(), 1);
    await q(offline ? "#gate a" : "#continue a").first().click();
    await q("#monitor").waitFor();
    await q("#help [aria-haspopup]").click();
    for (const seat of [1, 0, 2]) {
      const button = q('.chairs button[data-seat="' + seat + '"]');
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => document.activeElement.matches("#help [data-cinema]"));
    if (!offline) {
      const address = film + "?spoilers=major#truman-article-bonds-marriage-2";
      await p.goto(address);
      await q("a[href*='/heroes/meryl?from=article']").click();
      await q("#continue a").last().click();
      await p.waitForURL(address);
      await p.waitForFunction(() => document.activeElement.id === location.hash.slice(1));
      await p.goto(film + "/watch#scene-4-1");
      await q(".allowFilm").click();
      await q(".sideReading").filter({ hasText: "Мэрил" }).click();
      await q('.chairs button[data-seat="2"]').click();
      const popup = p.waitForEvent("popup");
      await q(".portraitEssay").click();
      const reading = await popup;
      await reading.locator("#monitor").waitFor();
      assert(await reading.evaluate(() => window.opener === null));
      await reading.close();
      assert.equal(await q('.chairs button[data-seat="2"]').getAttribute("aria-pressed"), "true");
      await p.keyboard.press("Escape");
      await q("dialog[open]").waitFor({ state: "hidden" });
      assert(await q('.hall[data-part="3"] .art[data-look="0"]').isVisible());
    }
    assert.deepEqual(errors, []);
    console.log("OK", width, offline ? "offline" : "journal");
    await p.close();
  }
} finally {
  await browser.close();
}
