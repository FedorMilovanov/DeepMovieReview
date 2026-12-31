/** Run against next start. Repeat with DMR_FILM_STILLS_ENABLED=false on that server
 * and --without-stills here. Each pass uses a fresh browser session. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import axe from "axe-core";
const host = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const film = host + "/films/the-truman-show";
const url = film + "/watch";
const rights = !process.argv.includes("--without-stills");
const levels = ["none", "minor", "major", "ending", "full"];
const response = await fetch(url + "?spoilers=full");
assert.equal(response.status, 200);
const html = await response.text();
assert(!/Фиджи|truman-ev-(exit|guards)|truman-article-(decision|verdict)|На другом краю земли/.test(html));
assert.match(html, /truman-ev-light/);
assert.match(html, /name="robots" content="noindex/);
for (const key of ["bad", "full&spoilers=none", ""]) {
  assert.equal((await fetch(url + "/edition?spoilers=" + key)).status, 400);
}
assert.equal((await fetch(host + "/films/pilot-film/watch/edition?spoilers=full")).status, 404);
assert.equal((await fetch(host + "/films/pilot-film/watch")).status, 404);
const editions = [];
for (const [i, l] of levels.entries()) {
  const r = await fetch(url + "/edition?spoilers=" + l);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const ed = await r.json();
  assert.equal(ed.stops.length, [1, 2, 4, 9, 10][i]);
  assert.equal(ed.joins.length, [0, 1, 1, 4, 5][i]);
  if (i < 3) assert.doesNotMatch(JSON.stringify(ed.joins), /Лишний|Фиджи|советовать/);
  if (i < 3) assert.doesNotMatch(JSON.stringify(ed), /objects\/(vessel|mirror)/);
  if (i < 4) assert.doesNotMatch(JSON.stringify(ed.joins), /Погасить/);
  for (const { points } of ed.joins) {
    assert.equal(points.length, 2);
    assert.notEqual(points[0].part, points[1].part);
    for (const { part, view } of points) {
      const illustration = ed.images[ed.stops[part].cues[view].img];
      assert.match(illustration.src, /^\/movie\/objects\//);
    }
  }
  assert.equal(Object.keys(ed.records).length, [7, 20, 41, 52, 53][i]);
  if (!rights) assert.doesNotMatch(JSON.stringify(ed), /\/film-stills\//);
  editions.push(ed);
}
const full = editions.at(-1);
for (const { src } of Object.values(full.images)) {
  const r = await fetch(host + src);
  assert.equal(r.status, 200, src);
  assert.match(r.headers.get("content-type"), /^image\//);
  await r.body.cancel();
}
console.log("HTML, editions, malformed and draft routes, asset delivery OK", { rights });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});
const errors = [];
async function open(width, height, hash = "", options = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 500,
    reducedMotion: "reduce",
    ...options,
  });
  page.setDefaultTimeout(10500);
  const traffic = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  page.on("request", (r) => traffic.push(r.url()));
  await page.goto(url + hash);
  if (options.javaScriptEnabled !== false) await page.waitForSelector(".hall[data-ready=true]");
  return { page, traffic };
}
async function inspect(page, what) {
  await page.evaluate(axe.source);
  const result = await page.evaluate(async () => {
    const r = await window.axe.run();
    return {
      violations: r.violations.map((v) => [v.id, v.nodes.length, v.nodes[0].target]),
      incomplete: r.incomplete.map((i) => i.id),
    };
  });
  console.log(what, result);
  assert.deepEqual(result.violations, []);
}
const requests = (list) => list.filter((t) => t.includes("/watch/edition"));
try {
  for (const [w, h] of [
    [390, 844],
    [1440, 900],
  ]) {
    const { page: p, traffic } = await open(w, h);
    await p.waitForFunction(() => document.activeElement?.tagName === "H1");
    assert.equal(await p.locator(".art").getAttribute("data-live"), "false");
    assert.equal(await p.locator(".stage h1").evaluate((el) => getComputedStyle(el).outlineStyle), "none");
    await p.keyboard.press("Tab");
    assert(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== "none"));
    await p.locator(".stage h1").focus();
    assert.equal(requests(traffic).length, 0);
    await inspect(p, "Opening " + w);
    await p.locator(".mast [aria-label='Режим просмотра']").click();
    assert.equal(await p.locator(".settings .forward").count(), 0);
    await p.keyboard.press("Escape");
    await p.locator(".deck .forward").click();
    await p.locator(".deck .back").click();
    await p.locator(".words").click();
    const close = () => p.keyboard.press("Escape");
    await p.keyboard.press("ArrowRight");
    await p.waitForSelector('.art[data-look="1"]');
    await p.locator(".options button").first().click();
    await p.locator(".cut .look").last().click();
    assert.match(await p.locator("dialog").innerText(), /субтитр/);
    await close();
    assert.equal(await p.evaluate(() => document.activeElement.innerText), "Проверить версию");
    await p.keyboard.press("ArrowLeft");
    const from = await p.evaluate(() => scrollY);
    await p.locator(".options button").first().click();
    assert.equal(await p.locator(".note img").count(), Number(rights));
    assert.equal(await p.locator(".stillDetail").count(), Number(rights));
    if (rights) {
      const image = p.locator(".stillWindow img");
      const original = await image.getAttribute("src");
      await p.locator(".stillDetail").click();
      assert.equal(await image.getAttribute("src"), original);
      assert((await image.evaluate((el) => el.getBoundingClientRect().width / el.offsetWidth)) > 2);
      await p.locator(".stillDetail").click();
      assert(
        await image.evaluate((el) => Math.abs(el.getBoundingClientRect().width - el.offsetWidth) <= 0.5),
      );
    }
    await close();
    assert.equal(await p.evaluate(() => scrollY), from);
    const read = p.locator(".options button").last();
    await read.click();
    await p.locator(".readingText .look").last().click();
    await p.locator(".inlineNote summary").first().click();
    await inspect(p, "Full chapter " + w);
    const offset = await p.locator("dialog").evaluate((node) => {
      node.scrollTop = 370;
      return node.scrollTop;
    });
    assert(offset > 100);
    await close();
    await read.click();
    await p.waitForSelector("dialog[open] [data-length=full]");
    assert(
      await p
        .locator("dialog details")
        .first()
        .evaluate((e) => e.open),
    );
    assert(Math.abs((await p.locator("dialog").evaluate((e) => e.scrollTop)) - offset) < 2);
    await close();
    await p.locator(".mast .menu").click();
    await p.locator(".contents button").nth(4).click();
    await p.waitForSelector(".gate");
    await close();
    assert.equal(requests(traffic).length, 0);
    let pairs = 0,
      extra = 0;
    for (const [i, s] of full.stops.entries()) {
      await p.waitForSelector('[data-part="' + i + '"]');
      for (const [j, c] of s.cues.entries()) {
        await p.waitForSelector('.art[data-look="' + j + '"]');
        const dims = await p.evaluate(() => [
          document.body.scrollWidth - innerWidth,
          document.body.scrollHeight - innerHeight,
        ]);
        assert(dims[0] <= 0, "width " + w + " scene " + i);
        extra = Math.max(extra, dims[1]);
        assert.equal(
          await p.locator(".words p").textContent(),
          s.afterthoughts && j === 0 ? s.afterthoughts[0] : c.words,
        );
        if (j === 0 && s.pair) {
          await p.locator(".pairAction").click();
          await p.locator(".cut .look").last().click();
          const selected = full.records[s.pair.ids[1]];
          assert.equal(await p.locator(".note > h3").innerText(), selected.caption?.title ?? selected.title);
          if (!pairs) await inspect(p, "Paired stills " + w);
          if (i === 8) {
            assert.match(await p.locator(".interpretation").innerText(), /Псалом 138/);
            await p.locator(".stillDetail").click();
            await p.locator(".cut .look").first().click();
            assert.equal(await p.locator(".stillDetail").getAttribute("aria-pressed"), "false");
          }
          await close();
          pairs++;
        }
        if (s.prompt?.view === j) {
          for (const k of [1, 0]) {
            await p.locator(".answers button").nth(k).click();
            assert.equal(await p.locator(".words p").textContent(), s.prompt.answers[k].response);
          }
        }
        if (i === 5 && j === 1) {
          await p.locator(".options button").last().click();
          assert.equal(
            await p.locator(".chapterLink").getAttribute("href"),
            "/films/the-truman-show?spoilers=ending#truman-article-craft",
          );
          await close();
        }
        await p.locator(".deck .forward").click();
        if (j === 2 && [0, 1, 3, 8].includes(i)) await p.locator(".gate .forward").click();
      }
    }
    await p.waitForSelector("dialog.end");
    await inspect(p, "Montage " + w);
    assert.equal(pairs, rights ? 6 : 0);
    assert.deepEqual(
      requests(traffic),
      levels.slice(1).map((l) => url + "/edition?spoilers=" + l),
    );
    if (!rights) assert(!traffic.some((t) => t.includes("/film-stills/")));
    await p.locator(".end .stay").click();
    await p.waitForSelector('[data-part="0"]');
    await p.goBack();
    await p.waitForSelector(".gate");
    assert.equal(await p.locator(".hall").getAttribute("data-part"), "0");
    console.log("Reading position, choices, reset and navigation OK", { w, views: 30, pairs, extra });
    await p.close();
  }
  for (const [w, h] of [
    [320, 568],
    [844, 390],
    [768, 1024],
    [1280, 720],
  ]) {
    const { page: p, traffic } = await open(w, h, "#scene-10-2");
    await p.waitForSelector(".gate");
    assert.equal(requests(traffic).length, 0);
    await p.locator(".gate .forward").click();
    await p.waitForSelector('[data-part="9"] [data-look="1"]');
    assert(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await p.close();
  }
  const old = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await old.addInitScript(() => {
    delete HTMLDialogElement.prototype.showModal;
  });
  await old.goto(url + "#scene-8-2");
  await old.waitForLoadState("networkidle");
  assert(await old.locator(".fallbackLink").isVisible());
  assert(!(await old.locator(".mast .menu").isVisible()));
  assert(!(await old.locator(".gate").count()));
  await old.close();
  const { page: plain } = await open(390, 844, "", { javaScriptEnabled: false });
  assert.match(await plain.innerText("body"), /Труман/);
  assert.doesNotMatch(await plain.innerText("body"), /Фиджи/);
  await plain.locator(".fallbackLink").click();
  assert.equal(plain.url(), film + "#truman-article-method");
  await plain.waitForSelector("#truman-article-method");
  await plain.close();
  const { page: p } = await open(390, 844, "#scene-5-2");
  await p.route("**/watch/edition?*", (route) => route.fulfill({ status: 503 }), { times: 1 });
  await p.locator(".gate .forward").click();
  await p.locator(".gate [role=alert]").waitFor();
  assert.equal(await p.locator(".hall").getAttribute("data-part"), "0");
  await p.locator(".gate .forward").click();
  await p.waitForSelector('[data-part="4"] [data-look="1"]');
  await p.locator(".options button").last().click();
  await p.locator(".reading .chapterLink").click();
  await p.waitForSelector("#truman-article-props");
  assert.equal(p.url(), film + "?spoilers=ending#truman-article-props");
  await p.close();
  assert.deepEqual(errors, []);
  console.log("Deep links, no JS, failed edition retry and canonical reading OK");
} finally {
  await browser.close();
}
