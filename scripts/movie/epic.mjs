/** Validate the opening, its handoff to the bench and both sides of each friendship. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const dir = resolve(process.env.MOVIE_OUTPUT ?? ".audit-build/movie");
await mkdir(dir, { recursive: true });
const offline = process.argv.includes("--offline");
const base = offline ? pathToFileURL(resolve(".audit-build/movie/MOVIE-Parallel.html")).href : process.env.BASE_URL;
const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const gpu = process.argv.includes("--gpu");
const motion = gpu || process.argv.includes("--motion");
const width = Number(process.env.MOVIE_WIDTH ?? 390);
const height = width === 667 ? 375 : width < 360 ? 568 : width < 900 ? 844 : 900;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-dev-shm-usage", "--num-raster-threads=1",
    ...(gpu ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] : ["--disable-gpu", "--disable-webgl"])],
});
try {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: motion ? "no-preference" : "reduce" });
  page.setDefaultTimeout(15000);
  const errors = [], calls = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => calls.push(r.url()));
  const find = selector => page.locator(selector);
  const loop = find(".openingLoop");
  const cards = find(".openingStories a");
  const gate = find(".studyGate button").first();
  const toggle = find(".reverseView button");
  const track = find(".storyTrack button");
  const heading = find(".shotCopy h2");
  const stage = find(".conversationStage");
  const resting = () => page.waitForFunction(() => !document.querySelector(".openingLoop[src]"));
  const running = () => page.waitForFunction(() => [...document.querySelectorAll(".openingLoop[data-playing]")].some(v => !v.paused && v.currentTime > .1));
  async function shot(key) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll("html,.prologue,.openingStories,.openingRail,dialog[open],.shotCopy,.chairs,.reverseView,.storyTrack")]
        .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.tagName));
    assert.deepEqual(overflow, []);
    await page.screenshot({path:resolve(dir, "epic-" + key + "-" + width + ".jpg"), quality:87});
  }
  async function view(prop) {
    const titles = new Set();
    for (const i of [0, 2, 1]) {
      await track.nth(i).click();
      assert.equal(await toggle.getAttribute("aria-pressed"), "true");
      await stage.locator("img").evaluate(img => img.decode());
      if (gpu) {
        await stage.locator('canvas[data-live="true"]').waitFor();
        await page.waitForTimeout(1200);
      }
      titles.add(await heading.innerText());
      assert.equal(await find(".passage,.memoryNote,.firstLook").count(), 0);
      await shot(prop + i);
    }
    assert.equal(titles.size, 3);
    await find(".shotCopy .lookInvite").click();
    assert.equal(await track.first().getAttribute("aria-pressed"), "true");
  }
  await page.goto(base, {waitUntil:"domcontentloaded"});
  await cards.nth(preview ? 1 : 0).waitFor();
  assert.equal(await cards.count(), preview ? 2 : 1);
  assert.equal(await find("h1").count(), 1);
  assert.equal(await loop.count(), 2);
  if (motion) {
    await running();
    const first = loop.first();
    assert.equal(await first.evaluate(v => v.videoWidth), 1280);
    if (!offline) assert.match(await first.getAttribute("src"), /kling-hypnotic-motion\.mp4/);
    await first.evaluate(v => { v.currentTime = v.duration - .55; });
    await page.waitForFunction(() => document.querySelectorAll(".openingLoop")[1].currentTime > .7);
    await find(".openingPause").click();
    await resting();
    await find(".openingPause").click();
    await running();
  } else {
    await resting();
    assert.equal(await find(".openingPause").count(), 0);
  }
  await shot("home");
  await find('.openingRail a[href$="#studio"]').click();
  await page.waitForFunction(() => Math.abs(document.querySelector("#studio").getBoundingClientRect().top) < 120);
  await resting();
  assert.equal(await page.evaluate(() => location.hash), "#studio");
  await shot("studio");
  await page.evaluate(() => window.scrollTo({top:0, behavior:"instant"}));
  if (motion) await running();
  await cards.first().click();
  await gate.waitFor();
  await resting();
  assert.equal(await toggle.count(), 0);
  assert(!calls.some(u => /spoilers=(major|ending|full)|monitor-0.webp/.test(u)));
  await gate.click();
  await toggle.waitFor();
  if (gpu) await stage.locator('canvas[data-live="true"]').waitFor();
  await stage.locator("img").evaluate(img => img.decode());
  await shot("chairs");
  await toggle.click();
  await view("monitor");
  if (preview) {
    await find(".crossing summary").click();
    await find(".crossing button").click();
    await find(".reverseView p").filter({hasText:"Рация"}).waitFor();
    await view("radio");
    await find(".crossing button").click();
    await find(".reverseView p").filter({hasText:"Монитор"}).waitFor();
  }
  assert.match(await find(".chairs button").first().innerText(), /Марлон/);
  await find(".chairs button").first().click();
  assert.equal(await find(".chairs button").last().getAttribute("aria-pressed"), "true");
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  await track.nth(1).click();
  await find(".momentLens").waitFor();
  await toggle.click();
  await stage.waitFor();
  await toggle.click();
  await find(".momentLens").waitFor();
  await page.keyboard.press("Escape");
  await page.goto(base + "#study/the-truman-show/backstage/friend/2/2");
  await gate.waitFor();
  assert.equal(await toggle.count(), 0);
  await gate.click();
  await find(".reverseView p").waitFor();
  assert.match(await heading.innerText(), /обещание/i);
  await toggle.click();
  assert.equal(await find(".chairs button").last().getAttribute("aria-pressed"), "true");
  if (preview) {
    await page.keyboard.press("Escape");
    await cards.last().click();
    await gate.waitFor();
    assert.match(await find(".studyGate").innerText(), /Форсаж/i);
    await gate.click();
    await toggle.click();
    await find(".reverseView p").filter({hasText:"Рация"}).waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await find(".filmPicker button").last().getAttribute("aria-pressed"), "true");
  } else {
    assert.equal(await cards.count(), 1);
    assert.doesNotMatch(await find(".prologue").innerText(), /Форсаж/i);
  }
  assert(!calls.some(u => /spoilers=(ending|full)/.test(u)));
  if (!motion) assert(!calls.some(u => /kling-hypnotic-motion\.mp4/.test(u)));
  if (offline) assert(!calls.some(u => /^https?:/.test(u)));
  assert.deepEqual(errors, []);
  console.log({ width, motion, gpu, offline, preview });
} finally {
  await browser.close();
}
