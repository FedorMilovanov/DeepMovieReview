/** The same content and return paths in a production build and the private copy.
 * The latter contains both drafts and final readings and is never deployed. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const output = resolve(".audit-build/movie");
await mkdir(output, { recursive: true });
const gpu = process.argv.includes("--gpu");
const offline = process.argv.includes("--offline");
const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const base = offline ? pathToFileURL(resolve(output, "MOVIE-Parallel.html")).href : process.env.BASE_URL;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: [
    "--disable-dev-shm-usage",
    "--num-raster-threads=1",
    ...(gpu
      ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
      : ["--disable-webgl", "--disable-gpu"]),
  ],
});
try {
  const errors = [];
  for (const [width, height] of gpu
    ? [[1024, 768]]
    : [
        [390, 844],
        [1440, 900],
        [320, 480],
        [667, 375],
      ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      reducedMotion: gpu ? "no-preference" : "reduce",
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(45000);
    const fetched = [];
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(base)))
        errors.push(r.url().slice(0, 140));
      if (r.url().includes("/api/movie-people/")) fetched.push(r.url());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url().slice(0, 160)]);
    });
    const film = ".observatoryHero .peopleLink";
    const dialog = p.locator("dialog.encounters");
    const set = p.locator(".conversationStage");
    const cast = p.locator(".castRail button");
    const chairs = p.locator(".chairs button");
    const shot = async (n) => {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll(".conversationStage img,.boothPrint")].map((e) => e.decode()),
        );
      });
      const box = await p.evaluate(() =>
        [...document.querySelectorAll("html,dialog[open],.shotCopy,.chairs,.portraitPage")]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.tagName, el.className, el.scrollWidth, el.clientWidth]),
      );
      assert.deepEqual(box, [], n + " " + width);
      await p.screenshot({ path: resolve(output, "story-" + n + "-" + width + ".jpg"), quality: 90 });
    };
    const ready = async () => {
      await p.locator(".shotSpread").waitFor();
      if (gpu) await set.locator('canvas[data-live="true"]').waitFor();
    };
    const open = async () => {
      await p.locator(film).click();
      await ready();
    };
    const all = async (count) => {
      await p.locator(".allPeople summary").click();
      await p.locator(".allPeople button").click();
      await p.locator(".portraitPage").waitFor();
      assert.equal(await cast.count(), count);
    };
    const escape = () => p.keyboard.press("Escape");
    await p.goto(base, { waitUntil: "domcontentloaded" });
    await p.locator(film).waitFor();
    if (preview) await p.locator(".filmPicker button").nth(1).waitFor();
    assert.equal(await p.locator(".filmPicker button").count(), preview ? 2 : 0);
    await shot("home");
    await open();
    await shot("opening");
    assert.equal(await cast.count(), 0);
    assert(!(await dialog.innerText()).includes("Кристоф"));
    const stage = await set.boundingBox();
    await p.mouse.click(stage.x + stage.width * 0.66, stage.y + stage.height * 0.43);
    await p.waitForTimeout(gpu ? 1100 : 75);
    assert.match(await dialog.innerText(), /10 909/);
    await shot("viewer");
    await chairs.first().click();
    await p.waitForTimeout(gpu ? 1100 : 75);
    assert.equal(await chairs.first().getAttribute("aria-pressed"), "true");
    if (!offline) assert.equal(fetched.filter((u) => u.includes("spoilers=full")).length, 0);
    if (!preview) assert.equal(await p.locator(".crossing button").count(), 0);
    if (preview) {
      await p.locator(".crossing button").click();
      await p.locator(".castDisclaimer").waitFor();
      await ready();
      assert.match(await dialog.innerText(), /Брайан/);
      await all(5);
      for (let i = 0; i < 5; i++) {
        await cast.nth(i).click();
        assert.equal(await cast.nth(i).getAttribute("aria-pressed"), "true");
        assert((await p.locator(".portraitPage aside p").first().innerText()).length > 40);
      }
      await shot("garage");
      await escape();
      await open();
    }
    await all(6);
    for (let i = 0; i < 6; i++) {
      await cast.nth(i).click();
      assert.equal(await cast.nth(i).getAttribute("aria-pressed"), "true");
      assert.equal(await p.locator(".portraitPage aside p").count(), 2);
      await p.locator(".portraitEvidence summary").click();
      assert((await p.locator(".portraitEvidence strong").count()) > 0);
      await p.locator(".portraitEvidence summary").click();
    }
    await cast.filter({ hasText: "Мэрил" }).click();
    await shot("portrait");
    await p.locator(".portraitMoves button").first().click();
    await ready();
    await p.locator(".passage summary").click();
    await shot("kitchen");
    if (preview) {
      const before = fetched.length;
      await p.locator(".crossing summary").click();
      assert.equal(fetched.length, before);
      await p.locator(".crossing button").click();
      await p.locator(".castDisclaimer").waitFor();
      await ready();
      assert.match(await dialog.innerText(), /Кого Мия/);
      if (!offline) assert.match(fetched.at(-1), /spoilers=minor/);
      await shot("trust");
      await p.locator(".portraitBack").click();
      await ready();
      assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
    }
    await p.locator(".portraitBack").click();
    await p.locator(".portraitPage").waitFor();
    assert.equal(await cast.filter({ hasText: "Мэрил" }).getAttribute("aria-pressed"), "true");
    await escape();
    assert.equal(await dialog.count(), 0);
    assert(await p.locator(film).evaluate((el) => el === document.activeElement));
    await p.locator(".observatoryHero .movieWatchLink").click();
    await p.locator(".hall[data-ready=true] .menu").click();
    await p.locator(".contents button").nth(3).click();
    await p.locator(".allowFilm").click();
    await p.locator(".hall[data-part='3'] .sideReading").click();
    await ready();
    assert.match(await dialog.innerText(), /Мэрил/);
    await chairs.last().click();
    await p.locator(".allPeople button").click();
    await p.locator(".portraitPage").waitFor();
    await p.locator(".portraitMoves button").filter({ hasText: "К сцене" }).click();
    await p.locator(".hall[data-part='3'] .art[data-look='2']").waitFor();
    assert.equal(await dialog.count(), 0);
    await p.locator(".sideReading").filter({ hasText: "Ин. 7" }).click();
    await p.locator(".passage[open]").waitFor();
    await escape();
    await p.locator(".menu").click();
    await p.locator(".contents button:has(.sceneName)").last().click();
    await p.locator(".hall[data-part='9'] .script .look").last().click();
    await p.locator(".deck .forward").click();
    await p.locator(".afterShow .peopleLink").click();
    await p.locator(".portraitPage").waitFor();
    await escape();
    assert.equal(await p.locator("dialog.end[open]").count(), 1);
    await escape();
    await p.close();
    console.log(width, preview, gpu, "choice, sources, portraits, chairs, scene round trip, ending OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
