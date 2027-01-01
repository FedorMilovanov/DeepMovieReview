/** Choose a question, not a film. A fresh address must always ask first. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const dest = resolve(".audit-build/movie");
await mkdir(dest, { recursive: true });
const offline = process.argv.includes("--offline");
const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const base = offline ? pathToFileURL(resolve(dest, "MOVIE-Parallel.html")).href : process.env.BASE_URL;
const gpu = process.argv.includes("--gpu");
const width = Number(process.env.MOVIE_WIDTH ?? 390);
const height = width === 667 ? 375 : width < 360 ? 540 : width < 900 ? 844 : 960;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: [
    "--disable-dev-shm-usage",
    ...(gpu ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] : ["--disable-gpu", "--disable-webgl"]),
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: width < 900,
    reducedMotion: gpu ? "no-preference" : "reduce",
    permissions: offline ? [] : ["clipboard-write", "clipboard-read"],
  });
  const errors = [];
  const calls = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.url().includes("/api/movie-people/")) calls.push(r.url());
    if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(base))) errors.push(r.url().slice(0, 100));
  });
  const q = (s) => page.locator(s);
  page.setDefaultTimeout(28000);
  const choice = q(".caseEpisode");
  const open = q(".studyGate button").first();
  const track = q(".storyTrack button");
  const chairs = q(".chairs button");
  const panel = q("dialog.encounters");
  async function shot(key) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll("html,.dilemma,.dilemmaCases,.caseStory,dialog[open],.shotCopy,.chairs,.portraitPage,.studyGate")]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className || e.tagName));
    assert.deepEqual(overflow, []);
    await page.screenshot({path: resolve(dest, "loyalty-" + key + "-" + width + ".jpg"), quality: 90});
  }
  async function ready() {
    await track.first().waitFor();
    if (gpu) await q(".conversationStage canvas[data-live=true]").waitFor();
  }
  async function link() {
    await q(".studyLink button").click();
    if (offline) return q(".studyLink input").inputValue();
    return page.evaluate(async () => new URL(await navigator.clipboard.readText()).hash);
  }
  await page.goto(base + "#loyalty", { waitUntil: "domcontentloaded" });
  await choice.nth(preview ? 1 : 0).waitFor();
  assert.equal(await choice.count(), preview ? 2 : 1);
  await page.waitForFunction(() => {
    const top = document.getElementById("loyalty")?.getBoundingClientRect().top;
    return top !== undefined && top >= -1 && top <= 100;
  });
  await shot("index");
  const prompts = q(".caseStory > span");
  const images = () => q(".caseArt img").evaluateAll(nodes =>
    Promise.all(nodes.map(async img => { await img.decode(); return img.currentSrc; })));
  const openingArt = await images();
  const start = await prompts.allTextContents();
  await q(".dilemmaPick button").nth(1).click();
  assert.match(await q(".dilemmaPick p").innerText(), /доверился/);
  assert((await prompts.allTextContents()).every((p, i) => p !== start[i]));
  assert.equal(openingArt.length, start.length);
  assert((await images()).every((src, i) => src !== openingArt[i]));
  const artwork = q(".caseArt").last();
  await artwork.evaluate((e) => e.scrollIntoView({block: "center", behavior: "instant"}));
  const art = await artwork.boundingBox();
  assert(art.width > 200 && art.height > 90);
  await page.mouse.click(art.x + art.width / 2, art.y + art.height / 2);
  await open.waitFor();
  assert.equal(await track.count(), 0);
  assert(!calls.some((url) => url.includes("spoilers=")));
  await shot("gate");
  await open.click();
  await ready();
  assert.equal(await track.nth(1).getAttribute("aria-pressed"), "true");
  if (preview) {
    assert.match(await panel.innerText(), /Зачем он рассказал об отце/);
    assert.doesNotMatch(await q(".storyTrack").innerText(), /\d+:\d+/);
    assert.equal(await q(".passage").count(), 0);
  }
  await shot("secret");
  await track.first().click();
  await q(".firstLook button").nth(1).click();
  await chairs.last().click();
  await track.last().click();
  await q(".memoryNote details summary").click();
  assert.match(await q(".memoryNote").innerText(), preview ? /расчёт/ : /рекламу/);
  await shot("price");
  const address = await link();
  assert.match(address, /^#study\/[a-z-]+\/meeting\/friend\/3\/2$/);
  if (preview) {
    await q(".crossing summary").click();
    await q(".crossing button").click();
    await q(".twoCases").waitFor();
    assert.equal(await track.last().getAttribute("aria-pressed"), "true");
    assert.match(await track.last().innerText(), /Встреча/);
    await q(".twoCases").evaluate((el) => el.scrollIntoView({block: "center"}));
    await shot("comparison");
    await q(".crossing button").click();
    await q(".memoryNote").waitFor();
    assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
    assert.match(await q(".memoryNote").innerText(), /расчёт/);
  }
  await q(".endingInvite summary").click();
  assert.equal(await q(".passage").count(), 0);
  assert(!calls.some((url) => /spoilers=(ending|full)/.test(url)));
  await q(".endingInvite button").click();
  await q(".passage summary").click();
  const refs = await q(".passage a").evaluateAll((anchors) => anchors.map((a) => a.href));
  assert.deepEqual(refs, (preview ? ["52/12", "52/13"] : ["41/10"]).map((path) => "https://bible.by/syn/" + path + "/"));
  await q(".passage").evaluate((el) => el.scrollIntoView({block: "center", behavior: "instant"}));
  await shot("ending");
  await q(".portraitBack").click();
  await ready();
  assert.equal(await track.last().getAttribute("aria-pressed"), "true");
  assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
  assert.equal(await q(".passage").count(), 0);
  await q(".memoryNote button").click();
  assert.equal(await q(".firstLook button").nth(1).getAttribute("aria-pressed"), "true");
  assert(await track.first().evaluate((el) => document.activeElement === el));
  await page.keyboard.press("Escape");
  assert(await choice.last().evaluate((el) => document.activeElement === el));
  calls.length = 0;
  await page.goto(base + address);
  await page.reload({waitUntil:"domcontentloaded"});
  await open.waitFor();
  assert.equal(await track.count(), 0);
  assert(!calls.some((url) => url.includes("spoilers=")));
  await open.click();
  await ready();
  assert.equal(await track.last().getAttribute("aria-pressed"), "true");
  assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
  assert.doesNotMatch(await q(".memoryNote").innerText(), /вы (видели|сразу)/i);
  await q(".allPeople details:not(.storyInvite) summary").click();
  await q(".allPeople details:not(.storyInvite) button").click();
  await q(".portraitPage").waitFor();
  const name = await q(".portraitPage h2").innerText();
  const portrait = await link();
  assert.match(portrait, /\/portrait\/[a-z-]+$/);
  await page.keyboard.press("Escape");
  calls.length = 0;
  await page.goto(base + portrait);
  await page.reload({waitUntil:"domcontentloaded"});
  await open.waitFor();
  assert.equal(await q(".portraitPage").count(), 0);
  assert(!calls.some((url) => url.includes("spoilers=full")));
  await open.click();
  await q(".portraitPage").waitFor();
  assert.equal(await q(".portraitPage h2").innerText(), name);
  assert.deepEqual(errors, []);
  console.log("OK", width, gpu ? "3D" : "print", preview ? "two films" : "public", "question, cost, return and cold links");
} finally {
  await browser.close();
}
