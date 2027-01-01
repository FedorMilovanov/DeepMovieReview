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
  page.setDefaultTimeout(11500);
  const gate = q(".studyGate button").first(), choices = q(".lookChoices button");
  const next = q(".lookNext"), record = q(".lookRecord dd");
  const active = q(".secondLook"), panels = q(".printVane");
  async function shot(key) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const overflow = await page.evaluate(() => [...document.querySelectorAll(
      "html,dialog[open],.dilemma,.secondLook,.secondLook figure,.lookChoices,.lookChoices button,.lookRecord,.secondLook section",
    )].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName));
    await page.screenshot({path: resolve(dest, "again-" + key + "-" + width + ".jpg"), quality: 91});
    assert.deepEqual(overflow, []);
  }
  async function begin() {
    await gate.waitFor();
    assert.equal(await active.count(), 0);
    await gate.click();
    await active.waitFor();
    assert.equal(await panels.count(), 10);
    assert.equal(await q(".printVane > span").count(), 10);
    assert.equal(await choices.count(), 4);
    assert.equal(await q(".lookRecord,.secondLook details").count(), 0);
  }
  async function answer(a, b, label) {
    await shot(label + "-first");
    await next.hover();
    assert.equal(await next.evaluate((el) => getComputedStyle(el).color), "rgb(19, 32, 42)");
    if (a !== null) await choices.nth(a).click();
    await next.click();
    assert.equal(await q(".printVane > span").count(), 20);
    assert.equal(await q(".lookChoices [aria-pressed=true]").count(), 0);
    if (gpu) {
      await page.waitForTimeout(300);
      await shot(label + "-turn");
      await panels.evaluateAll((els) => Promise.all(els.flatMap((e) => e.getAnimations().map((a) => a.finished.then(() => true)))));
    } else {
      assert(await panels.evaluateAll((els) => els.every((e) => getComputedStyle(e).transitionDelay === "0s")));
    }
    await shot(label + "-second");
    const print = q(".printStill");
    await print.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished.then(() => true))));
    assert(await print.evaluate(async (el) => {
      const style = getComputedStyle(el);
      if (style.opacity !== "1" || !style.backgroundImage.startsWith("url(")) return false;
      const img = new Image();
      img.src = style.backgroundImage.slice(5, -2);
      await img.decode();
      return img.naturalWidth === 828 && img.naturalHeight === 465;
    }));
    const detail = await q(".lookAccount").innerText();
    await q(".lookAgain").click();
    assert.notEqual(await q(".lookAccount").innerText(), detail);
    assert.equal(await choices.count(), 0);
    assert.equal(await q(".firstMemory p").innerText(), a === null ? "Без ответа" :
      (label === "garage" ? "Нет" : "Трумана"));
    await shot(label + "-memory");
    await q(".firstMemory button").click();
    assert.equal(await choices.count(), 4);
    assert.equal(await q(".lookChoices [aria-pressed=true]").count(), 0);
    assert.equal(await q(".lookAccount").innerText(), detail);
    const options = await choices.allTextContents();
    if (b !== null) await choices.nth(b).click();
    await next.click();
    assert.equal(await choices.count(), 0);
    assert.deepEqual(await record.allTextContents(), a === null && b === null ? [] :
      [a,b].map((v) => v === null ? "Без ответа" : options[v].slice(1)));
    assert.equal(await q(".secondLook .castEyebrow").textContent(),
      a === null || b === null ? "К разговору" : a === b ? "Ответ остался прежним" : "Ответ изменился");
    if (gpu) await page.waitForTimeout(980);
    await shot(label + "-result");
  }
  await page.goto(base + "#loyalty", {waitUntil:"domcontentloaded"});
  const topic = q(".atlasTopics button").filter({ hasText: "Сочувствие" });
  await topic.waitFor();
  await page.waitForFunction(() => Math.abs(document.getElementById("loyalty")?.getBoundingClientRect().top ?? 500) < 105);
  await shot("index");
  await topic.click();
  const entry = q(".caseEpisode");
  assert.equal(await entry.count(), preview ? 2 : 1);
  await q(".caseArt img").evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
  assert.doesNotMatch(await q(".dilemmaCases").innerText(), /какао|гибели отца|Линдер/i);
  await shot("atlas");
  await entry.first().click();
  await gate.waitFor();
  assert(!calls.some((r) => /spoilers=(major|full|ending)/i.test(r)));
  await begin();
  await answer(0,2,"kitchen");
  assert.equal(await q(".lookPair").count(), 0);
  assert.equal(await q(".secondLook .passage").count(), 0);
  await q(".portraitEvidence summary").click();
  assert.equal(await q(".portraitEvidence strong").count(), 5);
  await q(".lookMoves > button").first().click();
  await q(".shotSpread").waitFor();
  const witness = q(".witnessFrame");
  assert.match(await witness.innerText(), /Сделай же что-нибудь/);
  const controlsVisible = async () => {
    if (width !== 667) return;
    const rect = await q(".chairs").boundingBox();
    assert(rect.y >= 0 && rect.y + rect.height <= height, "the three moments must fit in landscape");
  };
  await controlsVisible();
  await shot("words");
  const frames = ["Мэрил держит", "Труман удерживает"];
  for (const [i, slot] of [0,2].entries()) {
    await q(".chairs button").nth(slot).click();
    assert.match(await q(".witnessLine").innerText(), i ? /кто сейчас/ : /ударить/);
    if (process.env.DMR_FILM_STILLS_ENABLED !== "false") {
      const still = witness.locator("img");
      await still.evaluate((img) => img.decode());
      assert((await still.getAttribute("alt")).includes(frames[i]));
      assert.match(await witness.innerText(), /критического разбора/);
    } else assert.equal(await witness.locator("img").count(), 0);
    await controlsVisible();
    await shot("angle-" + i);
  }
  await q(".lookInvite").click();
  assert(await q(".lookConversation").evaluate((el) => el === document.activeElement));
  assert.equal(await record.count(), 2);
  if (preview) {
    await q(".lookOther").click();
    await q(".castDisclaimer").waitFor();
    await answer(2,2,"garage");
    const pair = q(".lookPair");
    await q(".lookPair summary").click();
    assert.deepEqual(await q(".lookPair dd").allTextContents(), ["Трумана","Обоих","Нет","Нет"]);
    await pair.evaluate((e) => e.scrollIntoView({block:"center",behavior:"instant"}));
    await shot("pair");
    await q(".lookPair summary").click();
    assert.equal(await q(".passage details[open],.passage[open]").count(), 0);
    await q(".passage summary").click();
    assert.equal(await q(".passage a").getAttribute("href"),"https://bible.by/syn/45/1/");
    await q(".passage").evaluate((e) => e.scrollIntoView({block:"center",behavior:"instant"}));
    await shot("note");
    await q(".portraitEvidence summary").click();
    assert.equal(await q(".portraitEvidence a").count(), 0);
    assert(!calls.some((r) => /spoilers=(full|ending)/i.test(r)));
    await q(".lookSources").click();
    await q(".portraitEvidence a").first().waitFor();
    assert.deepEqual(await q(".portraitEvidence a").evaluateAll((links) => links.map((a) => a.hostname)),
      ["www.carsforsale.com","www.autoevolution.com","www.vulture.com","www.imdb.com"]);
    assert.equal(await q(".portraitSpread").count(), 0);
    await q(".lookOther").click();
    assert.deepEqual(await record.allTextContents(),["Трумана","Обоих"]);
    assert.equal(await pair.count(), 1);
    await q(".lookOther").click();
    await q(".castDisclaimer").waitFor();
    assert.deepEqual(await record.allTextContents(),["Нет","Нет"]);
    await q(".lookOther").click();
    assert.deepEqual(await record.allTextContents(),["Трумана","Обоих"]);
  } else assert.equal(await q(".lookOther").count(), 0);
  await q(".studyLink button").click();
  const hash = offline ? await q(".studyLink input").inputValue()
    : await page.evaluate(async () => new URL(await navigator.clipboard.readText()).hash);
  assert.equal(hash,"#study/the-truman-show/reconsider");
  await q(".lookMoves > button").last().click();
  await answer(null,null,"skip");
  await page.keyboard.press("Escape");
  assert(await entry.first().evaluate((el) => document.activeElement === el));
  if (preview && width === 390) {
    await entry.last().click();
    await begin();
    await next.click();
    await choices.last().click();
    await next.click();
    await q(".lookOther").click();
    await choices.nth(1).click();
    await next.click();
    await next.click();
    await q(".lookPair summary").click();
    assert.deepEqual(await q(".lookPair dd").allTextContents(), ["Без ответа","Трудно сказать","Мэрил","Без ответа"]);
    assert.equal(await q(".secondLook .passage").count(), 0);
    await page.keyboard.press("Escape");
  }
  calls.length = 0;
  await page.goto(base + hash);
  await page.reload({waitUntil:"domcontentloaded"});
  await gate.waitFor();
  assert(!calls.some((r) => /spoilers=(major|full|ending)/i.test(r)));
  await begin();
  await answer(null,1,"partial");
  assert(!calls.some((r) => /spoilers=(full|ending)/i.test(r)));
  assert.deepEqual(errors,[]);
  console.log("OK",width,preview,gpu,"before/after, skip, sources, consent, return");
} finally {
  await browser.close();
}
