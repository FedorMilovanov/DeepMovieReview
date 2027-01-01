import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
const out = resolve(process.argv[2] || ".audit-build/movie", "entries");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
try {
  const errors = [];
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [320, 568],
    [768, 1024],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: width < 500,
    });
    p.setDefaultTimeout(11000);
    p.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    const shot = async (n) => {
      await p.evaluate(() => document.fonts.ready.then(() => 0));
      await p.waitForTimeout(240);
      await p.screenshot({ path: join(out, n + width + ".jpg"), quality: 90 });
    };
    for (const [path, parent, label] of [
      ["/", ".observatoryHero", "studio"],
      ["/#films", "#films", "cover"],
      ["/films", ".filmRowPair", "catalog"],
      ["/films/the-truman-show", ".filmEntryPlate", "article"],
    ]) {
      await p.goto(base + path);
      const link = p.locator(parent + (label === "cover" ? " a.coverReelLink" : " .movieWatchLink")).first();
      await link.waitFor();
      await link.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await shot(label);
      assert.equal(await link.getAttribute("href"), "/films/the-truman-show/watch");
      assert(
        await link.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.height >= 44 &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }),
        label + " at " + width,
      );
      assert(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth));
      await link.click();
      await p.waitForSelector(".hall[data-ready=true]");
      if (label !== "article") await p.waitForFunction(() => window.scrollY === 0);
      assert.equal(await p.locator(".hall h1").textContent(), "Звезда на тротуаре");
      if (label === "article") {
        assert.ok(await p.locator("dialog.cinemaVisit[open]").isVisible());
        await p.locator(".hall .backToArticle").click();
        await p.locator("dialog.cinemaVisit[open]").waitFor({state:"hidden"});
        assert.ok(await link.isVisible());
        console.log(width, label, "OK");
        continue;
      }
      assert.equal(await p.locator(".siteHeader").isVisible(), false);
      if (label === "cover") {
        await shot("opening");
        await p.locator(".mast .brand").click();
        await p.waitForURL(base + "/#films");
        await p.locator(".siteHeader").waitFor();
        await p.locator("#articles .shelfStory").first().click();
        await p.waitForURL(base + "/films/the-truman-show");
      }
      console.log(width, label, "OK");
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
