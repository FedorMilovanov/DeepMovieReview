/** Against a running Next build. Exercise the reader, including the HTML
 * response before hydration and the boundary between the two bridge visits. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const film = process.env.BASE_URL + "/films/the-truman-show";
const index = film + "/heroes";
const essay = index + "/marlon";
const spoiler = /Вечер, который можно продать|Марлон даёт слово|Труман обнимает отца|В какой день ты узнал/;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});

try {
  const plain = await browser.newPage({ javaScriptEnabled: false });
  for (const suffix of ["", "?spoilers=minor", "?spoilers=no&spoilers=full", "?from=https://example.com#promise"]) {
    const response = await plain.goto(essay + suffix);
    assert.doesNotMatch(await response.text(), spoiler);
    assert.equal(await plain.locator("article section").count(), 1);
    assert.match(await plain.locator("article nav a").first().getAttribute("href"), /^\/films\//);
  }
  await plain.locator("#continue a").first().click();
  await plain.locator("#tomorrow").waitFor();
  assert.equal(await plain.locator("article section").count(), 6);
  assert.equal(await plain.locator(".scriptureLink").getAttribute("href"), "https://bible.by/syn/56/4/");
  assert.doesNotMatch(await plain.locator("head").innerHTML(), spoiler);
  for (const url of [index + "/sylvia", index + "/constructor", essay.replace("the-truman-show", "the-fast-and-the-furious")]) {
    const result = await plain.goto(url);
    assert(result.status() === 404 || /В этом кадре пусто/.test(await plain.locator("body").innerText()));
    assert.equal(await plain.locator("#childhood").count(), 0);
  }
  await plain.close();
  console.log("OK · HTML, metadata, refusal, missing and unpublished portraits");

  for (const [width, height] of [[1280, 800], [390, 844], [320, 568], [844, 390]]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(7500);
    const q = selector => p.locator(selector);
    const fit = async () => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const bridge = async i => {
      await q(".storyTrack button[aria-pressed=true]").waitFor();
      assert.equal(await q(".storyTrack button").nth(i).getAttribute("aria-pressed"), "true",
        "Unexpected bridge moment at " + p.url() + ", expected " + i);
    };
    await p.goto(process.env.BASE_URL);
    await q("#films + #heroes a[href$='/heroes/marlon']").click();
    await q("#continue").waitFor();
    assert.equal(p.url(), essay);
    await fit();
    await q("article nav a[href$='/heroes']").first().click();
    await q("#heroes a[href$='/heroes/marlon']").click();
    await q("#continue a").first().click();
    await q("#evening [aria-haspopup=dialog]").waitFor();
    await q(".readingOutlineTrigger").waitFor();
    await fit();
    assert(await p.evaluate(() => {
      const rect = s => document.querySelector(s).getBoundingClientRect();
      return rect(".movieBrand").right + 5 <= rect(".readingOutlineTrigger").left &&
        (!rect(".menuButton").width || rect(".menuButton").left >= rect(".readingOutlineTrigger").right + 4);
    }), "Header collisions at " + width);
    for (const [i, id] of ["evening", "promise", "embrace"].entries()) {
      const link = q("#" + id + " [data-cinema]");
      await link.evaluate(el => el.scrollIntoView({ block: "center" }));
      await link.focus();
      const start = (await link.boundingBox()).y;
      await p.keyboard.press("Enter");
      await bridge(i);
      if (i === 1) {
        await p.goBack();
        await q("dialog[open]").waitFor({ state: "hidden" });
        await p.goForward();
        await bridge(i);
      }
      await p.keyboard.press("Escape");
      await q("dialog[open]").waitFor({ state: "hidden" });
      await p.waitForFunction(id => document.activeElement?.id === id, await link.getAttribute("id"));
      assert(Math.abs((await link.boundingBox()).y - start) < 4, "reading line moved at " + id);
    }
    // Take the next link immediately after native dialog teardown, before
    // the queued reading-position correction. It used to steal focus back.
    await p.goto(essay + "?spoilers=major#evening");
    await q("#evening [aria-haspopup=dialog]").waitFor();
    await q("#evening [data-cinema]").click();
    await bridge(0);
    await p.evaluate(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector("dialog[open]")) return;
        observer.disconnect();
        document.querySelector("#promise [data-cinema]").focus();
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
    });
    await p.keyboard.press("Escape");
    await q("dialog[open]").waitFor({ state: "hidden" });
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    assert(await q("#promise [data-cinema]").evaluate(el => el === document.activeElement));
    await p.goto(essay + "?spoilers=major#promise");
    await p.reload();
    await p.waitForFunction(() => document.activeElement.id === "promise-title");
    const box = await q("#promise-title").boundingBox();
    assert(box.y >= (await q(".siteHeader").boundingBox()).height && box.y < height);
    const fragment = "#truman-article-bonds-friendship-2";
    await p.goto(film + "?spoilers=major" + fragment);
    await q("a[href*='/heroes/marlon?from=article']").click();
    await q("#continue a").last().click();
    await p.waitForURL(film + "?spoilers=major" + fragment);
    await p.waitForFunction(() => document.activeElement.id === location.hash.slice(1));
    assert((await q(fragment).boundingBox()).y < height);
    await p.goto(film + "/watch#scene-8-2");
    await q(".allowFilm").click();
    const scene = ".hall[data-part='7'] .art[data-look='1']";
    await q(scene).waitFor();
    await q(".sideReading").filter({ hasText: "Марлон" }).click();
    await bridge(1);
    assert.equal(await q(".passage[open]").count(), 0);
    await q(".chairs button[data-seat='2']").click();
    const popup = p.waitForEvent("popup");
    await q(".portraitEssay").click();
    const reading = await popup;
    await reading.locator("#tomorrow").waitFor();
    assert(await reading.evaluate(() => window.opener === null));
    await reading.close();
    await bridge(1);
    assert(await q(".shotSpread[data-side='2']").isVisible());
    await p.keyboard.press("Escape");
    await q("dialog[open]").waitFor({ state: "hidden" });
    assert(await q(scene).isVisible());
    assert.deepEqual(errors, []);
    console.log("OK ·", width, height, "home, index, three visits, history, deep link, article and live scene");
    await p.close();
  }
} finally {
  await browser.close();
}
