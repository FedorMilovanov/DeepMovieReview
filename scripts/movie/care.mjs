/** A fresh visit to each ending needs consent. The frame split is local to this visit. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const dir = resolve(".audit-build/movie");
await mkdir(dir, { recursive: true });
const offline = process.argv.includes("--offline");
const base = offline ? pathToFileURL(resolve(dir, "MOVIE-Parallel.html")).href : process.env.BASE_URL;
const width = Number(process.env.MOVIE_WIDTH ?? 390);
const height = width === 667 ? 375 : width < 360 ? 540 : width < 900 ? 844 : 960;
const gpu = process.argv.includes("--gpu");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: [
    "--disable-dev-shm-usage",
    ...(gpu ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] : ["--disable-gpu", "--disable-webgl"]),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: gpu ? "no-preference" : "reduce" });
  page.setDefaultTimeout(13000);
  const errors = [], calls = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => calls.push(r.url()));
  const find = (selector) => page.locator(selector);
  const gate = find(".studyGate button");
  const pair = find(".doubleFrame");
  const earlier = find(".earlierMoment button");
  const slider = pair.locator("input");
  const chairs = find(".chairs button");
  const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
  const stills = process.env.DMR_FILM_STILLS_ENABLED !== "false";
  async function shot(key) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({path:resolve(dir, "care-" + key + "-" + width + ".jpg"), quality:87});
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll("html,.dilemma,.caseStory,dialog[open],.shotCopy,.chairs,.studyGate")]
        .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.tagName));
    assert.deepEqual(overflow, []);
  }
  await page.goto(base + "#loyalty", {waitUntil:"domcontentloaded"});
  const route = find(".caseEpisode");
  await route.nth(preview ? 1 : 0).waitFor();
  await page.getByRole("button", {name:"Забота", exact:true}).click();
  await find(".caseArt img").evaluateAll(images => Promise.all(images.map(i => i.decode())));
  await find("#loyalty").evaluate(e => e.scrollIntoView());
  await shot("atlas");
  await route.first().click();
  await gate.first().waitFor();
  assert.match(await find(".studyGate").innerText(), /раскрывает финал/);
  assert.equal(await pair.count(), 0);
  assert(!calls.some(u => /spoilers=(ending|full)|exit-5700|christof-monitor/.test(u)));
  await gate.first().click();
  await pair.waitFor();
  if (stills) {
    await slider.waitFor();
    await pair.locator("img").evaluateAll(images => Promise.all(images.map(i => i.decode())));
    assert.equal(await pair.locator("img").count(), 2);
    assert.match(await pair.innerText(), /критического разбора/);
    await shot("both");
    await slider.focus();
    await page.keyboard.press("Home");
    assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
    assert.match(await pair.innerText(), /01:07:59/);
    await page.keyboard.press("End");
    assert.match(await pair.innerText(), /01:33:16/);
    assert.equal(await chairs.first().getAttribute("aria-pressed"), "true");
    const box = await find(".viewfinder").boundingBox();
    await page.mouse.click(box.x + box.width * .28, box.y + box.height * .45);
    assert(Math.abs(Number(await slider.inputValue()) - 28) < 3);
    await shot("split");
    await page.mouse.move(box.x + box.width * .28, box.y + box.height * .76);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .72, box.y + box.height * .76, { steps: 8 });
    await page.mouse.up();
    assert(Math.abs(Number(await slider.inputValue()) - 72) < 3);
  } else {
    assert.equal(await pair.locator("img").count(), 0);
    assert.match(await pair.innerText(), /Труман в дверном/);
    await shot("text");
  }
  await chairs.last().click();
  assert.match(await find(".witnessLine").innerText(), /бурю/);
  await earlier.click();
  assert.match(await find(".earlierMoment").innerText(), /переправы/);
  await find(".passage summary").click();
  assert((await find(".passage a").first().getAttribute("href")).includes("/41/10/"));
  await shot("reading");
  if (preview) {
    assert(!calls.some(u => /the-fast-and-the-furious.*spoilers=(ending|full)/.test(u)));
    await find(".crossing summary").click();
    const cross = find(".crossing button");
    await cross.click();
    await find(".twoCases").waitFor();
    if (gpu) await find(".conversationStage canvas[data-live=true]").waitFor();
    assert.equal(await pair.count(), 0);
    assert.match(await find(".twoCases").innerText(), /защищать/);
    await earlier.click();
    assert.match(await find(".earlierMoment").innerText(), /водителю/);
    await shot("driver");
    await cross.click();
    await pair.waitFor();
    assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
    assert.equal(await earlier.getAttribute("aria-expanded"), "true");
    if (stills) assert.equal(await slider.inputValue(), "0");
  }
  assert.deepEqual(errors, []);
  if (offline) assert(!calls.some(url => /^https?:/.test(url)));
  console.log("care OK", width, { offline, preview, stills, gpu });
} finally {
  await browser.close();
}
