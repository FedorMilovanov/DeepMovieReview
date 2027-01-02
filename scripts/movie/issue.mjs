/** The same issue, served with and without draft access. Run against next start. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const base = process.env.BASE_URL;
const preview = process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const film = base + "/films/the-truman-show";
const index = film + "/heroes";
const draft = "the-fast-and-the-furious";
const full = "?spoilers=full#movie-portraits";
const reel = await (await fetch(base + "/api/preview-cover-reel")).json();
assert.equal(reel.entries.some(entry => entry.slug === draft), preview);
const data = await fetch(base + "/api/movie-people/" + draft + "?spoilers=full");
assert.equal(data.status, preview ? 200 : 404);
assert.match(data.headers.get("cache-control"), /no-store/);
if (!preview) assert.equal(await data.text(), "");
const legacy = await fetch(film + "/article?spoilers=MINOR");
assert.equal(legacy.url, film + "?spoilers=minor");
for (const suffix of ["", "/heroes", "/heroes/dominic", "/watch"]) {
  const page = await fetch(base + "/films/" + draft + suffix);
  const html = await page.text();
  if (suffix || !preview) {
    assert(page.status === 404 || html.includes("В этом кадре пусто"));
    assert.doesNotMatch(html, /Источники и издание — Форсаж/);
  } else {
    assert.equal(page.status, 200);
    assert.match(html, /Источники и издание — Форсаж/);
  }
}
for (const suffix of ["", "?spoilers=major", "?spoilers=none&spoilers=full"]) {
  for (const headers of [{}, { RSC: "1" }]) {
    const html = await (await fetch(index + suffix, { headers })).text();
    assert.match(html, /Марлон/);
    assert.doesNotMatch(html, /Зачем Труман повторяет приветствие у двери|castVisit"|Зачем Кристоф удерживает Трумана/);
  }
}
console.log("OK ·", preview ? "preview" : "public", "draft, legacy route and spoiler boundaries");

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"] });
try {
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(index);
  await plain.locator(".castIntro a").click();
  await plain.waitForURL(index + full);
  const summaries = plain.locator("details.castText summary");
  assert.equal(await summaries.count(), 6);
  for (const item of await summaries.all()) {
    await item.click();
    assert.equal(await item.locator("..").locator("p:visible").count(), 5);
  }
  await plain.close();
  console.log("OK · six readings without JavaScript");

  // Pause scripts after HTML has arrived. A visitor may already be reading
  // a native disclosure when the dialog enhancer becomes available.
  for (const width of [320, 390, 1280]) {
    const slow = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: "reduce" });
    slow.setDefaultTimeout(12000);
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await slow.route(/\.js(\?|$)/, async route => { await pending; await route.continue(); });
    try {
      await slow.goto(index + full, { waitUntil: "commit" });
      const first = slow.locator(".castText").first();
      await first.locator("summary").waitFor();
      await slow.evaluate(() => document.fonts.ready);
      if (width === 390) await first.locator("summary").click();
      const positions = () => slow.locator(".castEssay").evaluateAll(links =>
        links.map(a => [a.offsetLeft, a.offsetTop]));
      const initial = await positions();
      release();
      await slow.locator(".castVisit[aria-haspopup]").last().waitFor();
      assert.deepEqual(await positions(), initial, "Essay links moved during hydration at " + width);
      if (width === 390) assert(await first.locator("p").first().isVisible());
    } finally {
      release();
      await slow.close();
    }
  }
  console.log("OK · stable essay links and native disclosure during delayed startup");


  for (const [width, height] of [[390, 844], [1280, 800], [320, 568]]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    const q = s => p.locator(s);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(10000);
    async function check() {
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width !== 390) return;
      await p.addScriptTag({ path: createRequire(import.meta.url).resolve("axe-core/axe.min.js") });
      const issues = await p.evaluate(async () => (await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
      assert.deepEqual(issues, [], p.url() + " " + JSON.stringify(issues));
    }
    await p.goto(base);
    const second = q("#films .coverReelCard").nth(1);
    if (preview) {
      await second.locator("button").click();
      await q("dialog[open].firstAct").waitFor();
      await p.keyboard.press("Escape");
      await q("dialog[open]").waitFor({ state: "hidden" });
    } else {
      await second.getByText("Готовим разбор").waitFor();
      assert.equal(await second.locator("button,a").count(), 0);
    }
    assert(await q(".coverReelTrack").evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await q('.openingRail [href="#heroes"]').click();
    await q('#heroes a[href$="/heroes"]').click();
    await p.waitForURL(index);
    await check();
    assert.equal(await q(".castEntry").count(), 0);
    await q(".castIntro a").click();
    await p.waitForURL(index + full);
    const visits = q(".castVisit[aria-haspopup]");
    await visits.first().waitFor();
    await check();
    assert.equal(await visits.count(), 6);
    assert.equal(await q(".castEssay").count(), 3);
    for (const visit of await visits.all()) {
      const name = await visit.locator("strong").innerText();
      await visit.click();
      await q(".portraitPage .turnChoices button").last().click();
      assert.equal(await q(".portraitPage .castEyebrow span").innerText().then(s => s.split(" ·")[0].toLowerCase()), name.toLowerCase());
      await p.keyboard.press("Escape");
      await q("dialog[open]").waitFor({ state: "hidden" });
      await p.waitForFunction(el => el === document.activeElement, await visit.elementHandle());
      const box = await visit.boundingBox();
      assert(box.y < height && box.y + box.height > 0);
    }
    for (const url of [index, film]) {
      if (url === film) await p.goto(url + full);
      for (const [person, end] of [["marlon", "tomorrow"], ["christof", "return"], ["meryl", "monitor"]]) {
        await visits.first().waitFor();
        await q(`.castEssay[href*="/heroes/${person}?"]`).click();
        await p.waitForURL(u => u.pathname.endsWith("/heroes/" + person) && u.searchParams.get("spoilers") === "full");
        await q("#" + end).waitFor();
        await q("article nav a").first().click();
        await p.waitForURL(url + full);
        await p.waitForFunction(() => document.activeElement.id === "portraits-title");
        const box = await q("#portraits-title").boundingBox();
        assert(box.y >= (await q(".siteHeader").boundingBox()).height - 1 && box.y < height);
      }
    }
    assert.deepEqual(errors, []);
    console.log("OK ·", width, "six portraits, turns, focus and both returns");
    await p.close();
  }
} finally {
  await browser.close();
}
