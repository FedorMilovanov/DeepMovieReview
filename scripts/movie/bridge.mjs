/** The same bookmark must ask for consent on the site and in the private copy.
 * A deliberate change of viewpoint belongs to the reader, never to the link. */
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
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  page.setDefaultTimeout(13000);
  const errors = [], calls = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => calls.push(r.url()));
  const find = (selector) => page.locator(selector);
  const lens = find(".momentLens");
  const button = lens.locator("button");
  const track = find(".storyTrack button");
  async function shot(name) {
    await page.screenshot({path: resolve(dir, "bridge-" + name + "-" + width + ".jpg"), quality:91});
    assert.equal(await find("dialog[open]").evaluate(d => d.scrollWidth - d.clientWidth), 0);
  }
  await page.goto(base + "#study/the-truman-show/meeting/friend/2/0", {waitUntil:"domcontentloaded"});
  const gate = find(".studyGate button").first();
  await gate.waitFor();
  assert.equal(await lens.count(), 0);
  assert(!calls.some(u => /spoilers=(major|ending|full)|reunion-3591/.test(u)));
  await gate.click();
  await button.waitFor();
  assert.match(await lens.innerText(), /57:44/);
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  await shot("promise");
  await button.focus();
  await page.keyboard.press("Enter");
  assert.match(await lens.innerText(), /подсказка/);
  await shot("echo");
  await track.last().click();
  assert.equal(await find(".passage").count(), 0);
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  const still = lens.locator("img");
  if (process.env.DMR_FILM_STILLS_ENABLED !== "false") {
    await still.evaluate(img => img.decode());
    assert.match(await lens.innerText(), /критического разбора/);
  } else assert.equal(await still.count(), 0);
  await shot("bridge");
  await button.click();
  assert.match(await lens.innerText(), /Рисунок монитора/);
  await shot("monitor");
  await find(".chairs button").last().click();
  assert.match(await find(".witnessLine").innerText(), /Марлон/);
  await track.nth(1).click();
  assert.equal(await button.getAttribute("aria-expanded"), "true");
  await track.last().click();
  assert.equal(await button.getAttribute("aria-expanded"), "true");
  if (await still.count()) {
    await still.evaluate(img => { img.src = "data:,"; });
    await still.waitFor({state:"detached"});
    assert.match(await lens.innerText(), /Описание кадра/);
  }
  await page.reload({waitUntil:"domcontentloaded"});
  await gate.waitFor();
  assert.equal(await lens.count(), 0);
  await gate.click();
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  assert(!calls.some(u => /spoilers=(full|ending)/.test(u)));
  assert.deepEqual(errors, []);
  console.log("OK", width, "consent, subtitle, monitor, turn, return, reset");
} finally {
  await browser.close();
}
