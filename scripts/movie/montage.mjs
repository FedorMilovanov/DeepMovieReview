/** Walk the actual clapper, disclosure and paired-illustration paths.
 * Run against next start. A file URL points at an optional local reading copy. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const output = resolve(process.argv[2] || ".audit-build/movie", "montage");
await mkdir(output, { recursive: true });
const base = process.env.BASE_URL ?? "http://127.0.0.1:3181";
const portable = base.startsWith("file:");
const errors = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl", "--disable-dev-shm-usage"],
});
try {
  for (const [width, height] of [
    [390, 844],
    [320, 480],
    [844, 390],
    [1440, 900],
    [568, 320],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(15500);
    const requests = [];
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    p.on("response", (response) => {
      if (response.url().includes("/watch/edition?"))
        requests.push(new URL(response.url()).searchParams.get("spoilers"));
      if (response.status() >= 400) errors.push([response.status(), response.url().slice(0, 135)]);
    });
    if (portable)
      p.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url().slice(0, 100));
      });
    const shot = async (n) => {
      assert.equal(await p.locator(".exposureLight").count(), 0);
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll("dialog img,.volume img,.boothPrint")].map((el) => el.decode()),
        );
      });
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth === innerWidth &&
            [...document.querySelectorAll("dialog[open]")].every((d) => d.scrollWidth <= d.clientWidth + 1),
        ),
        n + " width " + width,
      );
      await p.screenshot({ path: join(output, n + "-" + width + ".jpg"), quality: 90 });
    };
    const at = async (scene, look) => {
      await p.waitForSelector(
        '.hall[data-ready=true][data-part="' + (scene - 1) + '"] .art[data-look="' + (look - 1) + '"]',
      );
      await p.waitForSelector("dialog[open]", { state: "detached" });
    };
    const menu = p.locator(".mast .menu");
    const open = async (n) => {
      await menu.click();
      await p
        .locator(".contents button")
        .nth(n - 1)
        .click();
    };
    const look = p.locator(".script .look");
    await p.goto(base, { waitUntil: "domcontentloaded" });
    await p.locator(".boothChoice").last().click();
    await p.locator(".boothAction").click();
    const link = p.locator(".observatoryHero .movieWatchLink");
    assert.match(await link.getAttribute("href"), /#scene-4-1$/);
    await shot("clap");
    await link.click();
    await p.locator("dialog.gate").waitFor();
    assert.equal(await p.locator(".hall").getAttribute("data-part"), "0");
    assert.equal(requests.length, 0);
    await shot("consent");
    await p.locator(".allowFilm").click();
    await at(4, 1);
    assert(
      await p.evaluate(() => {
        const title = document.querySelector(".intro h1").getBoundingClientRect();
        const film = document.querySelector(".by").getBoundingClientRect();
        return title.top >= film.bottom + 5;
      }),
      "film and scene title separated at " + width,
    );
    if (!portable) assert.deepEqual(requests, ["full"]);
    for (const name of ["table", "cocoa", "lens"]) {
      await shot(name);
      await p.locator(".kitchen .inspect:not(.pairAction)").click();
    }
    await open(7);
    await at(7, 1);
    await shot("vessel");
    await look.nth(1).click();
    await shot("voice");
    const answer = p.locator(".answers button").last();
    await answer.focus();
    await p.keyboard.press("Enter");
    await p.keyboard.press("ArrowRight");
    await at(7, 3);
    await shot("sea");
    await p.waitForSelector(".look[aria-pressed=true]:focus");
    await p.locator(".deck .forward").click();
    await at(8, 1);
    assert.match(await p.locator(".words").innerText(), /советовали/);
    await shot("advice");
    await look.nth(1).click();
    const mark = await p.evaluate(() => [location.hash, history.length]);
    await menu.click();
    const active = p.locator(".contents .sceneName").nth(7);
    assert(
      await active.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          panel = el.closest("dialog");
        return (
          el.parentElement === document.activeElement &&
          r.top >= panel.querySelector(".panelHead").getBoundingClientRect().bottom &&
          r.bottom <= panel.getBoundingClientRect().bottom
        );
      }),
      "selected scene in view " + width,
    );
    await shot("here");
    assert(
      await p.locator(".pairShortcut").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.top >= 0 &&
          r.bottom <= innerHeight &&
          r.right <= el.nextElementSibling.getBoundingClientRect().left
        );
      }),
      "index shortcut reachable beside close " + width,
    );
    await active.click();
    await at(8, 2);
    if (await p.locator(".strip").isVisible()) await p.locator(".strip .frame").nth(7).click();
    assert.deepEqual(await p.evaluate(() => [location.hash, history.length]), mark);
    await shot("neighbor");
    await p.locator(".deck .forward").click();
    await at(8, 3);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    await shot("ticket");
    if (width >= 520 && width <= 610 && height < width)
      assert(
        await p.locator(".seat .volume").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        }),
        "seat and ticket stay in view at " + width,
      );
    await menu.click();
    await p.locator(".pairShortcut").click();
    const title = p.locator(".splice h2");
    const pair = p.locator(".exposure");
    assert.equal(await p.getByRole("button", { name: "04 Третий на кухне", exact: true }).count(), 1);
    assert.match(
      await pair
        .first()
        .evaluate((button) => document.getElementById(button.getAttribute("aria-describedby"))?.textContent),
      /Публика/,
    );
    assert.equal(await title.innerText(), "Лишний стул");
    for (const [name, text] of [
      ["chair", "Лишний стул"],
      ["choice", "Право советовать"],
      ["night", "Погасить свет"],
      ["sky", "Личное небо"],
      ["wall", "Край земли"],
    ]) {
      assert.equal(await title.innerText(), text);
      assert(
        await p.locator(".shuttle").evaluate((el) => el.offsetHeight <= 52),
        "transport wrapped at " + width,
      );
      await shot(name);
      await p.keyboard.press("ArrowRight");
    }
    await pair.first().click();
    await at(4, 2);
    assert.match(p.url(), /#scene-4-2$/);
    await shot("return");
    await p.locator(".returnToPair").click();
    assert.equal(await title.innerText(), "Лишний стул");
    await pair.last().click();
    await at(8, 1);
    assert.match(await p.locator(".words").innerText(), /[Кк]ухн[ею]/);
    await open(6);
    await at(6, 1);
    await open(8);
    await at(8, 1);
    assert.equal(await p.locator(".returnToPair").count(), 0);
    await p.goBack();
    await at(6, 1);
    await p.goBack();
    await at(8, 1);
    await p.locator(".returnToPair").click();
    await p.locator(".shuttle button").first().click();
    assert.equal(await title.innerText(), "Край земли");
    await p.locator(".shuttle button").last().click();
    const rect = await pair.first().boundingBox();
    const x = rect.x + rect.width * 0.78,
      y = rect.y + rect.height * 0.5;
    if (width < 900) {
      // Exercise Chromium's native pan arbitration and synthetic click after touch.
      const input = await p.context().newCDPSession(p);
      for (let i = 0; i <= 5; i++)
        await input.send("Input.dispatchTouchEvent", {
          type: i ? "touchMove" : "touchStart",
          touchPoints: [{ x: x - (rect.width * 0.55 * i) / 5, y }],
        });
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await input.detach();
    } else {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x - rect.width * 0.55, y, { steps: 5 });
      await p.mouse.up();
    }
    await p.waitForFunction(() => document.querySelector(".splice h2")?.innerText === "Право советовать");
    await pair.last().click();
    await at(9, 1);
    for (const [view, name] of ["mirror", "storyboard", "hall"].entries()) {
      await look.nth(view).click();
      await shot(name);
    }
    await p.locator(".returnToPair").click();
    assert.equal(await title.innerText(), "Право советовать");
    await p.locator(".shuttle button").last().click();
    assert.equal(await title.innerText(), "Погасить свет");
    await pair.last().click();
    await at(10, 3);
    await p.locator(".deck .forward").click();
    await p.locator("dialog.end").waitFor();
    assert.equal(await title.innerText(), "Погасить свет");
    await p.locator(".end .stay").click();
    await at(1, 1);
    await menu.click();
    assert.equal(await p.locator(".pairShortcut").count(), 0);
    assert.equal(await p.locator(".thumb").count(), 1);
    await p.locator(".contents button").nth(1).click();
    await p.locator(".gate .forward").click();
    await at(2, 1);
    await menu.click();
    await p.locator(".pairShortcut").click();
    assert.equal(await p.locator(".shuttle button").count(), 0);
    assert.equal(await title.innerText(), "Личное небо");
    if (!portable) assert.deepEqual(requests, ["full", "minor"]);
    assert.deepEqual(errors, []);
    console.log(width, "clapper, choice, revisit, five pairs, swipe, keyboard, reset OK");
    await p.close();
  }
} finally {
  await browser.close();
}
