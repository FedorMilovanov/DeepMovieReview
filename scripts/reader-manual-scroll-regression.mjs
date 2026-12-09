// Production-browser regression: a fragment arrival must yield to manual reading.
// BASE_URL points at an already-built running site. No timeout relaxation or
// simulated scrollIntoView: wheel input and actual scrollY are observed.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3227";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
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

  // Cold entry (LUMEN e47e0341, #152). The router scrolls to page children it
  // considers off-screen while the document stands at scrollTop 0, and the last
  // call wins; a reader who clicked a card from /films therefore opened the film
  // at its last node — «Продолжить чтение?», the closed appendix and the footer
  // instead of the title. Measured through real clicks, not URL loads: a direct
  // entry was never broken, which is why the older checks stayed green.
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(`${base}/films`, { waitUntil: "load" });
    await page.evaluate(() => { window.scrollTo(0, 0); return document.fonts.ready; });
    assert.equal(await page.evaluate(() => scrollY), 0, `${width}: the film list must stand at the top before the click`);
    const card = page.locator("main a.filmRow:visible").first();
    const href = (await card.getAttribute("href")) ?? "";
    assert.ok(href.length > "/films/".length, `${width}: the film list links to a film`);
    await card.click();
    await page.waitForURL((url) => url.pathname.startsWith(href.split("?")[0]), { timeout: 15000 });
    await page.waitForLoadState("load");
    await page.evaluate(() => document.fonts.ready);
    // The router settles late (the former correction window was 3.2s), so the
    // reading is taken after a stable stretch, not once at 1.2s: a late jump to
    // the bottom would otherwise pass as a good entry.
    let settledY = -1;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await page.waitForTimeout(300);
      settledY = await page.evaluate(() => Math.round(scrollY));
    }

    const landed = await page.evaluate(() => {
      const main = document.querySelector("main");
      const top = (node) => (node ? Math.round(node.getBoundingClientRect().top) : null);
      return {
        headingTop: top(main?.querySelector("h1") ?? null),
        firstBlockTop: top(main?.firstElementChild ?? null),
        viewport: innerHeight,
        documentHeight: document.documentElement.scrollHeight,
      };
    });
    assert.ok(settledY <= 1, `${width}: the clicked film opens at ${settledY} of ${landed.documentHeight}, not at the top`);
    // A route built from preview fixtures has no h1 in its first screen (PARALLAX
    // 7552339072, PULSE's note on `pilot-film`), so the entry is read as the title
    // when there is one and as the page's first block when there is not: the
    // defect is landing at the end, not the shape of the first heading.
    const entryName = landed.headingTop === null ? "first block" : "title";
    const entryTop = landed.headingTop ?? landed.firstBlockTop;
    assert.ok(
      entryTop !== null && entryTop >= 0 && entryTop < landed.viewport,
      `${width}: the ${entryName} must be in the first screen (top ${entryTop}, viewport ${landed.viewport})`,
    );
    assert.deepEqual(errors, [], `${width}: no script errors on the cold entry`);
    console.log(`PASS ${width}: cold entry lands at the top (${settledY}, ${entryName} at ${entryTop}px)`);
    await page.close();
  }

  // The same mechanism on the second entry the owner named: the brand link is
  // the masthead, and it must open the homepage at its hero, not mid-page.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${base}/films`, { waitUntil: "load" });
    await page.evaluate(() => { window.scrollTo(0, 0); return document.fonts.ready; });
    await page.locator(".siteHeader .brand").click();
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15000 });
    await page.waitForLoadState("load");
    await page.waitForTimeout(3000);
    const y = await page.evaluate(() => Math.round(scrollY));
    assert.ok(y <= 1, `390: the brand opens the homepage at ${y}, not at the top`);
    console.log(`PASS 390: brand opens the homepage at the top (${y})`);
    await page.close();
  }
} finally {
  await browser.close();
}
