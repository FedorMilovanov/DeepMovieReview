/** The same portrait can be entered independently, from the essay and from a running scene. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const film = process.env.BASE_URL + "/films/the-truman-show";
const essay = film + "/heroes/christof";
const reveal = /Утро посреди ночи|Трумана находят|Собеседник сменился|Если он попросится обратно|truman-ev-cuesun/;
const early = /На мониторе аппаратной|Из двух поездок|Что Кристоф умеет дать/;
for (const suffix of ["", "?spoilers=minor", "?spoilers=major", "?spoilers=no&spoilers=full"]) {
  for (const headers of [{}, { RSC: "1" }]) {
    const response = await fetch(essay + suffix, { headers });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Лишний гость/);
    assert.doesNotMatch(html, reveal);
    if (!suffix.endsWith("major")) assert.doesNotMatch(html, early);
  }
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});
try {
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(essay);
  for (const count of [1, 3, 6]) {
    assert.equal(await plain.locator("article section").count(), count);
    assert.doesNotMatch(await plain.locator("head").innerHTML(), reveal);
    if (count < 6) await plain.locator("#continue a").first().click();
  }
  await plain.close();
  console.log("OK · protected HTML and RSC, two disclosures without scripts");

  for (const [width, height] of [[390, 844], [1280, 800], [320, 568], [844, 390]]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(10000);
    const q = s => p.locator(s);
    async function fit() {
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function closeAt(link) {
      await p.keyboard.press("Escape");
      await q("dialog[open]").waitFor({ state: "hidden" });
      await p.waitForFunction(el => el === document.activeElement, await link.elementHandle());
      const box = await link.boundingBox();
      assert(box.y < height && box.y + box.height > 0);
    }
    await p.goto(process.env.BASE_URL);
    await q('.openingRail [href="#heroes"]').click();
    await q('#heroes a[href$="/heroes/christof"]').click();
    await p.waitForURL(essay);
    await fit();
    await q("#continue a").first().click();
    await p.waitForURL(essay + "?spoilers=major#gangway");
    const bridge = q("#embrace [aria-haspopup]");
    await bridge.click();
    await q(".storyTrack button[aria-pressed=true]").waitFor();
    assert.equal(await q(".storyTrack button").nth(2).getAttribute("aria-pressed"), "true");
    assert.equal(await q(".portraitEssay").count(), 0);
    await closeAt(bridge);
    await q("#continue a").first().click();
    await p.waitForURL(essay + "?spoilers=ending#dawn");
    const words = q("#answer [aria-haspopup]");
    await words.click();
    await q(".doubleFrame").waitFor();
    assert.match(await q(".printLine").innerText(), /предпочитает свою клетку/);
    await q('.chairs button[data-seat="1"]').click();
    assert.match(await q(".printLine").innerText(), /камеры в моей голове/);
    assert.equal(await q(".portraitEssay").count(), 0);
    await fit();
    await closeAt(words);
    const address = film + "?spoilers=ending#truman-article-morality-authority";
    await p.goto(address);
    await q("a[href*='/heroes/christof?from=article']").click();
    await q("#return").waitFor();
    await q("#continue a").last().click();
    await p.waitForURL(address);
    await p.waitForFunction(() => document.activeElement.id === location.hash.slice(1));
    await p.goto(film + "/watch#scene-7-1");
    await q(".allowFilm").click();
    await q(".sideReading").filter({ hasText: "Кристоф" }).click();
    await q(".doubleFrame").waitFor();
    await q('.chairs button[data-seat="2"]').click();
    const popup = p.waitForEvent("popup");
    await q(".portraitEssay").click();
    const reading = await popup;
    await reading.locator("#return").waitFor();
    assert.equal(new URL(reading.url()).pathname, new URL(essay).pathname);
    assert(await reading.evaluate(() => window.opener === null));
    await reading.close();
    assert.equal(await q('.chairs button[data-seat="2"]').getAttribute("aria-pressed"), "true");
    await p.keyboard.press("Escape");
    await q("dialog[open]").waitFor({ state: "hidden" });
    assert(await q('.hall[data-part="6"] .art[data-look="0"]').isVisible());
    assert.deepEqual(errors, []);
    console.log("OK ·", width, height, "bridge, comparison, article, screening and returns");
    await p.close();
  }
} finally {
  await browser.close();
}
