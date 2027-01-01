/** A quarter turn changes both the silhouette and the evidence, including
 * when returning from another encounter or opening a shared address. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const output = resolve(".audit-build/movie");
await mkdir(output, { recursive: true });
const offline = process.argv.includes("--offline");
const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const base = offline ? pathToFileURL(resolve(output, "MOVIE-Parallel.html")).href : process.env.BASE_URL;
const gpu = process.argv.includes("--gpu");
const width = Number(process.env.MOVIE_WIDTH ?? 390);
const height = width === 667 ? 375 : width < 360 ? 568 : width < 790 ? 844 : 900;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: [
    "--disable-dev-shm-usage",
    ...(gpu ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] : ["--disable-webgl", "--disable-gpu"]),
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: width < 790, deviceScaleFactor: width === 790 ? 1.25 : 1,
    reducedMotion: gpu ? "no-preference" : "reduce",
    permissions: offline ? [] : ["clipboard-write", "clipboard-read"],
  });
  const errors = [], calls = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 130));
  });
  page.on("request", (r) => {
    if (r.url().includes("/api/movie-people/")) calls.push(r.url());
    if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(base))) errors.push(r.url().slice(0, 100));
  });
  const q = (s) => page.locator(s);
  page.setDefaultTimeout(22000);
  const gate = q(".studyGate button").first(), cast = q(".castRail button");
  const art = q(".turnObject"), choices = q(".turnChoices button");
  const flip = q(".turnChoices button").last();
  const version = q(".profileReading > .version p");
  const front = q(".portraitPage .profilePrint path").first();
  const select = q(".caseProfiles");
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const overflow = await page.evaluate(() => [...document.querySelectorAll(
      "html,dialog[open],.portraitSpread,.portraitPage,.profileReading,.turnChoices,.turnChoices button,.weigh,.portraitMoves",
    )].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName));
    assert.deepEqual(overflow, []);
    await page.screenshot({path: resolve(output, "profiles-" + name + "-" + width + ".jpg"), quality: 92});
  }
  async function ready() {
    await art.waitFor();
    const box = await art.boundingBox();
    assert(box && box.width >= 180 && box.height >= 115, "Portrait sculpture and touch target need their shared styles");
    if (gpu) await q(".turnObject canvas[data-live=true]").waitFor();
    else assert.equal(await q(".turnObject canvas").count(), 0);
  }
  await page.goto(base + "#loyalty", {waitUntil:"domcontentloaded"});
  await select.nth(preview ? 1 : 0).waitFor();
  assert.equal(await select.count(), preview ? 2 : 1);
  let hash;
  for (let film = 0; film < (preview ? 2 : 1); film++) {
    await select.nth(film).click();
    await gate.waitFor();
    assert.equal(await cast.count(), 0);
    assert(!calls.some((r) => r.includes("spoilers=full")));
    await gate.click();
    await ready();
    assert.equal(await cast.count(), film ? 5 : 6);
    if (width <= 950) {
      await q(".showCast").click();
      assert.equal(await q(".showCast").getAttribute("aria-expanded"), "true");
      await capture("cast-" + film);
      await q(".showCast").click();
    }
    for (let i = 0; i < (film ? 5 : 6); i++) {
      if (i) await cast.nth(i).click();
      await ready();
      const id = film + "-" + i;
      const label = await cast.nth(i).innerText();
      const before = await version.innerText(), shape = await front.getAttribute("d");
      assert.equal(await choices.first().getAttribute("aria-pressed"), "true");
      assert.equal(await cast.nth(i).getAttribute("aria-pressed"), "true");
      assert.equal(await q(".profileReading details[open]").count(), 0);
      await capture(id + "-a");
      if (i === 1) {
        await art.evaluate((e) => e.scrollIntoView({ block: "nearest", behavior: "instant" }));
        const bounds = await art.boundingBox();
        const y = bounds.y + bounds.height / 2;
        assert(await art.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(b.x + b.width * 0.3, b.y + b.height / 2));
        }), "The drag origin must be visible and outside the toolbar");
        await page.mouse.move(bounds.x + bounds.width * 0.3, y);
        await page.mouse.down();
        await page.mouse.move(bounds.x + bounds.width * 0.5, y, { steps: 4 });
        if (gpu) await capture(id + "-between");
        await page.mouse.move(bounds.x + bounds.width * 0.7, y, { steps: 4 });
        await page.mouse.up();
      } else if (i === 2) {
        await art.focus();
        await page.keyboard.press("Enter");
      } else if (i === 3 && width === 390) {
        const client = await page.context().newCDPSession(page);
        const b = await art.boundingBox();
        const move = (type, fraction) => client.send("Input.dispatchTouchEvent", {
          type, touchPoints: fraction ? [{ x: b.x + b.width * fraction, y: b.y + b.height / 2 }] : [],
        });
        await move("touchStart", 0.7);
        await move("touchMove", 0.6);
        await move("touchMove", 0.3);
        await move("touchEnd");
        await client.detach();
      } else {
        await flip.click();
      }
      assert.equal(await flip.getAttribute("aria-pressed"), "true", label);
      assert.notEqual(await front.getAttribute("d"), shape);
      assert.notEqual(await version.innerText(), before);
      assert.equal(await q(".profileReading > .version h3").innerText(), await flip.innerText());
      if (gpu) await page.waitForTimeout(900);
      await capture(id + "-b");
      await q(".portraitEvidence summary").click();
      assert(await q(".portraitEvidence strong").count() > 0);
      await q(".portraitEvidence summary").click();
      await q(".weigh > summary").click();
      assert.equal(await q(".weigh .version p").innerText(), before);
      assert.equal(await q(".weigh .version h3").innerText(), await choices.first().innerText());
      if (i === 1) {
        await q(".weigh > summary").evaluate((e) => e.scrollIntoView({block: "center", behavior: "instant"}));
        await capture(id + "-compare");
      }
      assert((await q(".weigh .qualification").innerText()).length > 24);
      await q(".portraitSources summary").click();
      assert(await q(".portraitSources strong").count() >= await q(".portraitEvidence strong").count());
      if (await q(".passage summary").count()) {
        assert(!(await q(".passage .readingNote").isVisible()));
        await q(".passage summary").click();
        await q(".passage .readingNote").waitFor();
        assert.match(await q(".passage a").getAttribute("href"), /^https:\/\/bible\.by\/syn\/\d+\/\d+\/$/);
        await q(".passage").evaluate((e) => e.scrollIntoView({block: "center", behavior: "instant"}));
        await capture(id + "-passage");
      }
      if (i === 2 && film === 0) {
        await q(".studyLink button").click();
        hash = offline ? await q(".studyLink input").inputValue()
          : await page.evaluate(async () => new URL(await navigator.clipboard.readText()).hash);
        assert.match(hash, /portrait\/truman-ch-meryl\/reverse$/);
        await q(".portraitMoves button").first().click();
        await q(".shotSpread").waitFor();
        await q(".portraitBack").click();
        await ready();
        assert.equal(await flip.getAttribute("aria-pressed"), "true");
      }
    }
    await page.keyboard.press("Escape");
    assert(await select.nth(film).evaluate((b) => document.activeElement === b));
    calls.length = 0;
  }
  await page.goto(base + hash);
  await page.reload({ waitUntil:"domcontentloaded" });
  await gate.waitFor();
  assert(!calls.some((r) => r.includes("spoilers=full")));
  await gate.click();
  await ready();
  assert.equal(await flip.getAttribute("aria-pressed"), "true");
  assert.match(await q(".profileHeading").innerText(), /какао/);
  if (gpu) {
    await q(".turnObject canvas").evaluate((el) => el.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await q(".turnObject canvas[data-live=true]").waitFor({state:"detached"});
    await front.waitFor();
    await choices.first().click();
    assert.equal(await choices.first().getAttribute("aria-pressed"), "true");
  }
  assert.deepEqual(errors, []);
  console.log("OK", width, gpu ? "3D" : "print", preview ? 11 : 6, "portraits, both faces, evidence, keys, drag, return and bookmark");
} finally {
  await browser.close();
}
