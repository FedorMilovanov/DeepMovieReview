/** Validate the actual site route. The offline exercise has no DIVE. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const width = Number(process.env.MOVIE_WIDTH ?? 390);
const directory = ".audit-build/movie";
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({
    viewport: { width, height: width < 360 ? 568 : width < 800 ? 844 : 900 },
    hasTouch: width < 800, reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(10500);
  const at = (sel) => page.locator(sel);
  const photo = (name) => page.screenshot({path: directory + "/return-" + name + "-" + width + ".jpg", quality: 90});
  const base = process.env.BASE_URL;
  const response = await page.goto(base, { waitUntil: "domcontentloaded" });
  assert.doesNotMatch(await response.text(), /Мэрил начинает рекламировать|гибели отца|the-fast-and-the-furious/i);
  const title = at(".filmPicker button").nth(1);
  await title.click();
  await at(".observatoryActions .movieWatchLink").click();
  await at(".firstAct .parallelSteps button").last().click();
  const heading = at(".firstAct h3");
  const check = async () => {
    await heading.waitFor();
    assert.match(await heading.innerText(), /рисковать/);
    assert.equal(await at(".firstAct .parallelSteps button").last().getAttribute("aria-pressed"), "true");
  };
  await check();
  const onward = at(".firstAct a[href*=dive]");
  await onward.click();
  const back = page.getByRole("link", {name:/Вернуться к чтению.*У обочины/}).first();
  await back.waitFor();
  await page.goBack();
  await check();
  await onward.click();
  await back.waitFor();
  await at("[data-investigation-settings] > summary").click();
  await at("[data-investigation-settings] nav a").nth(1).click();
  await page.waitForURL(/spoilers=minor.*view=road/);
  await page.reload({waitUntil:"domcontentloaded"});
  await back.click();
  await check();
  await photo("road");
  await page.keyboard.press("Escape");
  assert.equal(await title.getAttribute("aria-pressed"), "true");
  assert(!page.url().includes("#essay"));
  const link = at(".parallelPair article").first();
  await link.scrollIntoViewIfNeeded();
  const a = await link.locator(".peopleLink").boundingBox();
  const b = await link.locator(":scope > a").boundingBox();
  assert(b.y >= a.y + a.height - 1);
  await photo("parallel");
  await at(".dilemmaPick button").nth(1).click();
  await at(".caseEpisode").nth(1).click();
  await at(".studyGate button").first().click();
  await at(".portraitEvidence summary").click();
  assert.equal(await at(".portraitEvidence div p").count(), 2);
  assert.equal(await at(".portraitEvidence a").count(), 0);
  await at(".lookSources").click();
  await at(".portraitEvidence a[href*=vulture]").waitFor();
  await at(".portraitEvidence").scrollIntoViewIfNeeded();
  await photo("materials");
  assert.deepEqual(errors, []);
  console.log("OK", width, "browser Back, angle, spoiler change, reload, explicit return, separation and citations");
} finally {
  await browser.close();
}
