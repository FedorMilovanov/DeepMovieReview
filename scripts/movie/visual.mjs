import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { mkdir } from "node:fs/promises";
import { resolve, join } from "node:path";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
import assert from "node:assert/strict";
const dir = resolve(process.argv[2] || ".audit-build/movie");
const out = join(dir, "visual");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
});
try {
  const errors = [];
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: width === 390 });
    p.setDefaultTimeout(45000);
    p.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(base)) errors.push(r.url());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    await p.goto(base + "/films/the-truman-show/watch");
    const shot = async (n) => {
      await p.evaluate(() => document.fonts.ready.then(() => 0));
      await p.waitForTimeout(920);
      const dims = await p.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]);
      assert.equal(dims[0], width);
      await p.screenshot({ path: join(out, n + width + ".jpg"), quality: 90 });
      console.log(n, dims);
    };
    const close = () => p.keyboard.press("Escape");
    const turnAndRelease = async (name) => {
      const canvas = p.locator(".art." + name + "[data-live=true] canvas");
      const pixels = async () => PNG.sync.read(await canvas.screenshot()).data;
      const first = await pixels();
      const delta = async () => {
        const next = await pixels();
        assert.equal(next.length, first.length);
        let changed = 0;
        for (let i = 0; i < first.length; i += 4) {
          if (Math.abs(first[i] - next[i]) > 25) changed++;
        }
        return (4 * changed) / first.length;
      };
      const r = await canvas.boundingBox();
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + r.width * 0.32, y, { steps: 5 });
      assert((await delta()) > 0.035, name + " rotates under the pointer");
      await p.mouse.up();
      await p.waitForTimeout(1400);
      assert.equal(await p.locator(".art").getAttribute("data-look"), "0");
      assert((await delta()) < 0.015, name + " returns to the reading angle after dragging");
    };
    const choose = async (i) => {
      await p.locator(".menu").click();
      await p.locator(".contents button").nth(i).click();
      if ([1, 2, 4, 9].includes(i)) await p.locator(".gate .forward").click();
      await p.locator('[data-part="' + i + '"]').waitFor();
      await p.waitForSelector(".art[data-live=true]");
    };
    await p.waitForSelector(".art[data-live=true]");
    await shot("new");
    await p.locator(".options button").last().click();
    await shot("deep");
    await close();
    await p.locator(".inspect").click();
    await shot("label");
    await p.locator(".options button").first().click();
    await shot("evidence");
    await close();
    await choose(1);
    await shot("rain");
    await choose(2);
    await shot("globe");
    await p.locator(".inspect").click();
    await shot("fiji");
    await choose(3);
    await shot("kitchen");
    await turnAndRelease("kitchen");
    for (const n of ["cocoa", "lens"]) {
      await p.locator(".kitchen .inspect:not(.pairAction)").click();
      await p.waitForTimeout(900);
      await shot(n);
    }
    await p.locator(".pairAction").click();
    await shot("pair");
    await close();
    await choose(4);
    await shot("sky");
    for (const n of ["backstage", "curtain"]) {
      await p.locator(".inspect:not(.pairAction)").click();
      await p.waitForTimeout(900);
      await shot(n);
    }
    await choose(5);
    await shot("projector");
    for (const n of ["motion", "pause"]) {
      await p.locator(".inspect:not(.pairAction)").click();
      await p.waitForTimeout(900);
      await shot(n);
    }
    await choose(6);
    await shot("decision");
    await turnAndRelease("vessel");
    await p.locator(".vessel .inspect:not(.pairAction)").click();
    await p.locator(".answers button").last().click();
    await shot("reply");
    await p.locator(".script .look").last().click();
    await p.waitForTimeout(1400);
    await shot("atSea");
    await choose(7);
    await shot("seats");
    await turnAndRelease("seat");
    for (const n of ["neighbor", "ticket"]) {
      await p.locator(".seat .inspect:not(.pairAction)").click();
      await p.waitForTimeout(900);
      await shot(n);
    }
    await choose(8);
    await shot("study");
    await turnAndRelease("mirror");
    for (const n of ["storyboard", "reflection"]) {
      await p.locator(".mirror .inspect:not(.pairAction)").click();
      await p.waitForTimeout(900);
      await shot(n);
    }
    await p.locator(".pairAction").click();
    await p.locator(".cut .look").last().click();
    await p.locator(".stillDetail").click();
    await shot("sail");
    await close();
    await choose(9);
    await shot("tv");
    await p.locator(".menu").click();
    await shot("list");
    await close();
    await p.locator(".inspect").click();
    await p.locator(".inspect").click();
    await shot("off");
    await p.locator(".options button").last().click();
    await p.locator(".readingText .look").last().click();
    assert.match(await p.locator("dialog").innerText(), /Оценка редакции/);
    await close();
    await p.locator('[aria-label="Режим просмотра"]').click();
    await p.locator(".settings .forward").click();
    await close();
    await p.waitForSelector(".art[data-live=false]");
    await shot("lite");
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log("WebGL, reading, poster fallback, local resources OK");
} finally {
  await browser.close();
}
