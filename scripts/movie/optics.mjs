/** Observe the real compositor in both directions. Never force a production
 * clock or mock the renderers. Only the test takes these contact prints. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const output = resolve(process.argv[2] || ".audit-build/movie", "optics");
await mkdir(output, { recursive: true });
const base = process.env.BASE_URL ?? "http://127.0.0.1:3181";
const portable = base.startsWith("file:");
const path = portable ? base + "#scene-1-1" : base + "/films/the-truman-show/watch";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({ viewport: { width: 430, height: 890 }, hasTouch: true });
  page.setDefaultTimeout(25000);
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  page.on("request", (r) => {
    if (r.url().includes("/watch/edition?")) requests.push(new URL(r.url()).searchParams.get("spoilers"));
    if (/^https?:/.test(r.url()) && !r.url().startsWith(base)) errors.push(r.url().slice(0, 170));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url().slice(0, 150)]);
  });
  await page.addInitScript(() => {
    window.roll = [];
    new MutationObserver((list) => {
      for (const row of list)
        for (const n of row.addedNodes) {
          if (!n.classList?.contains("exposureLight")) continue;
          const entry = {
            edge: n.dataset.edge,
            reverse: n.dataset.reverse === "true",
            frames: [],
            complete: false,
          };
          window.roll.push(entry);
          const begin = performance.now();
          function record() {
            if (!n.isConnected) {
              entry.complete = true;
              entry.elapsed = performance.now() - begin;
              return;
            }
            if (!entry.reverse && entry.frames.length < 100) {
              const frame = document.createElement("canvas");
              frame.width = 198;
              frame.height = 130;
              const c = frame.getContext("2d");
              c.fillStyle = "#101e24";
              c.fillRect(0, 0, 198, 130);
              c.drawImage(n, 0, 0, 198, 130);
              entry.frames.push(frame);
            }
            requestAnimationFrame(record);
          }
          record();
        }
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto(path);
  const forwards = ["lamp", "rain", "globe", "kitchen", "theatre", "projector", null, "seat", "mirror"];
  const count = () => page.evaluate(() => window.roll.length);
  const wait = async (part, view) => {
    await page
      .locator('.hall[data-ready=true][data-part="' + part + '"] .art[data-look="' + view + '"]')
      .waitFor();
    await page.locator(".volume .print").evaluate((n) => n.decode());
  };
  const button = (name) => page.locator(".deck ." + name).click();
  const live = () => page.waitForSelector(".art[data-live=true]");
  await wait(0, 0);
  await live();
  await page.locator(".script .look").last().click();
  await wait(0, 2);
  await button("forward");
  await page.locator(".gate").waitFor();
  assert.equal(await count(), 0);
  assert.deepEqual(requests, []);
  for (const [part, edge] of forwards.entries()) {
    if (part > 0) {
      await page.locator(".script .look").last().click();
      await wait(part, 2);
    }
    const before = await count();
    if (part) await button("forward");
    else await page.locator(".allowFilm").click();
    await wait(part + 1, 0);
    assert.equal(await count(), before + (edge ? 1 : 0), String(edge));
    if (edge) {
      await page.waitForFunction(() => window.roll.at(-1)?.complete);
      const stamp = await page.evaluate(() => {
        const e = window.roll.at(-1);
        return [e.edge, e.reverse, e.frames.length, Math.round(e.elapsed)];
      });
      console.log(...stamp);
      assert.equal(stamp[0], edge);
      assert.equal(stamp[1], false);
      assert(stamp[2] > 2 && stamp[3] > 380, "visible exposure " + edge);
    }
    await live();
    assert.equal(await page.locator(".exposureLight").count(), 0);
  }
  if (!portable) assert.deepEqual(requests, ["full"]);
  const strip = await page.evaluate(() => {
    const sheet = document.createElement("canvas");
    sheet.width = 1000;
    sheet.height = window.roll.length * 132;
    const c = sheet.getContext("2d");
    c.fillStyle = "#030609";
    c.fillRect(0, 0, sheet.width, sheet.height);
    window.roll.forEach(({ frames }, i) => {
      [0.09, 0.34, 0.51, 0.68, 0.91].forEach((at, j) =>
        c.drawImage(frames[Math.round(at * (frames.length - 1))], 200 * j, 132 * i),
      );
      frames.length = 0;
    });
    return sheet.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  await writeFile(join(output, "strip.jpg"), Buffer.from(strip, "base64"));
  for (let part = 8; part >= 0; --part) {
    const before = await count();
    await button("back");
    await wait(part, 2);
    const edge = forwards[part];
    assert.equal(await count(), before + (edge ? 1 : 0));
    if (edge)
      assert(await page.evaluate((e) => window.roll.at(-1).edge === e && window.roll.at(-1).reverse, edge));
    // Interrupt the reverse exposure. No delayed model may replace this pose.
    await page.keyboard.press("ArrowLeft");
    await wait(part, 1);
    assert.equal(await page.locator(".exposureLight").count(), 0);
    await page.keyboard.press("ArrowLeft");
    await wait(part, 0);
  }
  await live();
  assert.equal(await count(), 16);
  await page.goBack();
  await wait(1, 0);
  await page.goForward();
  await wait(0, 0);
  await page.locator(".menu").click();
  await page.locator(".contents button").nth(7).click();
  await wait(7, 0);
  await live();
  await page.locator(".script .look").last().click();
  await wait(7, 2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForSelector('.hall[data-motion="false"]');
  await button("forward");
  await wait(8, 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await live();
  assert.equal(await count(), 16);
  assert.deepEqual(errors, []);
  console.log("8 forward, 8 reverse, hard cut, interruption, disclosure, history, resume OK");
} finally {
  await browser.close();
}
