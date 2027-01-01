import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const output = resolve(".audit-build/movie");
await mkdir(output, { recursive: true });
const offline = process.argv.includes("--offline");
const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const base = offline ? pathToFileURL(resolve(output, "MOVIE-Parallel.html")).href : process.env.BASE_URL;
const gpu = process.argv.includes("--gpu");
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
  for (const [width, height] of gpu
    ? [[1280, 800]]
    : [
        [390, 844],
        [1440, 900],
        [320, 568],
        [667, 375],
      ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: gpu ? "no-preference" : "reduce",
    });
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 180)));
    page.on("request", (r) => {
      if ((!gpu && /kling-hypnotic-motion\.mp4/.test(r.url())) || (offline && /^https?:/.test(r.url())))
        errors.push(r.url().slice(0, 160));
    });
    const check = async (name) => {
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.waitForTimeout(140);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
      await page.screenshot({ path: resolve(output, name + "-" + width + ".jpg"), quality: 90 });
    };
    const ready = async () => {
      if (gpu) await page.locator(".boothCanvas[data-ready=true][data-settled=true]").waitFor();
      else await page.locator(".boothPrint").evaluate((img) => img.decode());
    };
    await page.goto(base + "#studio");
    await page.locator(".boothAction").waitFor();
    assert.equal(await page.locator(".observatoryHero video").count(), 0);
    if (preview) await page.locator(".filmPicker button").nth(1).waitFor();
    await ready();
    await check("silver");
    if (preview) {
      const tabs = page.locator(".filmPicker button");
      assert.equal(await tabs.count(), 2);
      const rect = await tabs.nth(1).boundingBox();
      assert(rect && rect.y + rect.height <= height);
      await page.locator(".boothChoice").last().click();
      await page.locator(".boothAction").click();
      await tabs.nth(1).click();
      await page.locator('[data-prop="dial"]').waitFor();
      await ready();
      await check("gauge");
      await page.locator(".boothAction").click();
      await ready();
      assert.match(await page.locator(".observatoryIntro").innerText(), /красной черты/);
      await check("redline");
      await page.locator(".observatoryActions button.movieWatchLink").click();
      await page.locator(".firstAct .parallelSteps button").last().click();
      assert.match(await page.locator(".firstAct h3").innerText(), /рисковать/);
      await check("race");
      await page.keyboard.press("Escape");
      await page.locator(".observatoryActions a").click();
      await page.waitForFunction(() => document.getElementById("parallel").getBoundingClientRect().top < 200);
      await page.locator("#parallel .parallelSteps button").last().click();
      await page.locator(".parallelCoda").waitFor();
      assert.equal(await page.locator(".parallelPair article").count(), 2);
      await check("parallel");
      await page.locator("button.coverReelLink").click();
      await page.locator(".firstAct summary").click();
      await page.locator(".firstAct .boothAction").click();
      await tabs.first().click();
      await ready();
      assert.equal(await page.locator(".booth").getAttribute("data-prop"), "camera");
      assert.equal(await page.locator(".boothAction").getAttribute("aria-pressed"), "false");
      if (!offline && !gpu && width === 1440) {
        const stories = await page.locator(".parallelPair article > .pairStory")
          .evaluateAll(nodes => nodes.map(n => n.hash));
        assert.equal(stories.length, 2);
        assert.equal(new Set(stories).size, 2);
        for (const hash of stories) assert.match(hash, /^#study\/.+\/friend\//);
        const links = await page
          .locator('.parallelPair article > a[href*="/dive?act="]')
          .evaluateAll((nodes) => nodes.map((n) => n.href));
        assert.equal(links.length, 2);
        for (const url of links) {
          const res = await page.request.get(url);
          assert.equal(res.status(), 200);
          assert((await res.text()).includes(new URL(url).searchParams.get("act")));
        }
      }
    } else {
      assert.equal(await page.locator(".filmPicker,button.coverReelLink").count(), 0);
      assert.equal(await page.locator(".nextStory h3").textContent(), "«Форсаж» · 2001");
      assert.equal(await page.locator(".nextStory :is(button,a)").count(), 0);
      assert(!/Форсаж|Брайан|the-fast-and-the-furious/.test((await page.content()).replaceAll("«Форсаж» · 2001", "")));
    }
    await page.locator(".observatoryActions .movieWatchLink").click();
    await page.locator(".hall[data-ready=true]").waitFor();
    assert.match(await page.locator("main h1").innerText(), /Звезда\s+на тротуаре/);
    await page.locator(".mast .brand").click();
    await page.locator(".coverReelCard[data-watch] .filmRow").waitFor();
    if (offline) {
      await page.locator(".coverReelCard[data-watch] .filmRow").click();
      await page.locator("dialog.reading .readingText[data-length=full]").waitFor();
      await page.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
    console.log(
      "OK",
      width,
      height,
      offline ? "offline" : preview ? "preview" : "public",
      gpu ? "WebGL" : "static",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
