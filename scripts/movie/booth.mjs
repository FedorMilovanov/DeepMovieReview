/** Exercise the real GPU layer, the fallback when the context is lost, and
 * the hand-off from the prop to the already available spoiler-free reading. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { renderedContrast } from "../lib/rendered-contrast.mjs";
const dir = resolve(process.argv[2] || ".audit-build/movie", "studio");
await mkdir(dir, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:3181";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"],
});
const issues = [];
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 500,
      reducedMotion: "no-preference",
    });
    page.setDefaultTimeout(28000);
    page.on("pageerror", (error) => issues.push(error.message.slice(0, 200)));
    page.on("response", (response) => {
      if (response.status() >= 400) issues.push([response.status(), response.url()]);
    });
    const capture = async (name, wait = 200) => {
      await page.waitForTimeout(wait);
      await page.screenshot({ path: join(dir, name + "-" + width + ".jpg"), quality: 90 });
    };
    await page.goto(base + "#studio", { waitUntil: "domcontentloaded" });
    const canvas = page.locator(".boothCanvas[data-ready=true]");
    await canvas.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const shot = async () => {
      const pixels = PNG.sync.read(await page.locator(".boothTable").screenshot());
      return pixels.data;
    };
    const changed = (a, b) => {
      assert.equal(a.length, b.length);
      let delta = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 85)
          delta++;
      }
      return (delta * 4) / a.length;
    };
    assert.equal(await page.locator(".observatoryHero video").count(), 0);
    const views = page.locator(".boothChoice"),
      action = page.locator(".boothAction");
    const ready = async () => {
      await page.waitForFunction(() => document.querySelector(".boothCanvas")?.dataset.settled === "true");
    };
    await ready();
    const face = await shot();
    const bounds = await canvas.boundingBox();
    const x = bounds.x + bounds.width / 2,
      y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + bounds.width * 0.43, y, { steps: 5 });
    await ready();
    await capture("reverse");
    assert(changed(face, await shot()) > 0.04, "drag turns the whole model");
    await page.mouse.up();
    await ready();
    assert(changed(face, await shot()) < 0.015, "return to the camera");
    for (const [i, name] of ["camera", "lamp", "slate"].entries()) {
      await views.nth(i).click();
      await ready();
      assert.equal(await views.nth(i).getAttribute("aria-pressed"), "true");
      await capture(name);
      const open = await shot();
      await action.click();
      await ready();
      assert.equal(await action.getAttribute("aria-pressed"), "true");
      await capture(name + "-detail");
      const fraction = changed(open, await shot());
      assert(fraction > 0.035, "action must change real foreground pixels");
      console.log("3D", width, name, Math.round(fraction * 100) + "%");
    }
    await views.nth(1).click();
    await action.click();
    await ready();
    await canvas.evaluate((el) => {
      const gl = el.getContext("webgl2");
      const loss = gl?.getExtension("WEBGL_lose_context");
      if (!loss) throw Error("Cannot test loss of WebGL");
      loss.loseContext();
    });
    await page.waitForSelector(".boothCanvas[data-ready]", { state: "detached" });
    await page.locator(".boothPrint").evaluate((img) => img.decode());
    assert.deepEqual(
      await page
        .locator(".boothPrint")
        .evaluate((img) => [img.alt.includes("Sirius"), getComputedStyle(img).opacity]),
      [true, "1"],
    );
    await capture("fallback");
    await page.locator(".observatoryHero .movieWatchLink").click();
    await page.waitForSelector('.hall[data-ready=true][data-part="0"] [data-look="1"]');
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.match(await page.locator(".words").innerText(), /Sirius/);
    await capture("version");
    console.log("Loss of WebGL and scene continuity OK", width);
    await page.close();
  }
  for (const [width, height] of [
    [320, 480],
    [390, 844],
    [568, 320],
    [844, 390],
    [1440, 900],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    p.setDefaultTimeout(14000);
    await p.goto(base + "#studio", { waitUntil: "domcontentloaded" });
    await p.locator(".boothAction").waitFor();
    if (process.env.DMR_PREVIEW_CONTENT_ENABLED === "true") await p.locator(".filmPicker button").nth(1).waitFor();
    await p.evaluate(() => document.fonts.ready.then(() => true));
    const targets = [
      ".observatoryKicker",
      "#studio-title",
      ".observatoryPromise",
      ".observatoryIntro",
      ".observatoryActions",
      ".boothAction",
      ".boothSwitch",
    ];
    const nodes = await p.evaluate(
      (selectors) =>
        selectors
          .filter((s) => document.querySelector(s)?.getClientRects().length)
          .map((s) => ({ target: [s] })),
      targets,
    );
    const c = await renderedContrast(p, nodes, dir, "studio-" + width, { restrictToTargetBounds: true });
    if (!c.pass)
      issues.push([
        width,
        c.missing,
        c.ranges.filter((r) => !r.pass).map((r) => [r.id, r.minimum, r.threshold, r.issues]),
      ]);
    console.log("contrast", width, c.pass, c.ranges.length);
    for (const selector of [".observatoryHero .movieWatchLink", ".observatoryCta"]) {
      assert(
        await p.locator(selector).evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.height >= 44 &&
            r.top > 0 &&
            r.bottom <= innerHeight + 1 &&
            el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          );
        }),
        selector + " at " + width,
      );
    }
    const link = p.locator(".observatoryCta");
    for (let i = 0; i < 2; i++) {
      await link.click();
      await p.waitForFunction(() => location.hash === "#films" && document.activeElement?.id === "films");
      await p.waitForFunction(() => document.querySelector("#films").getBoundingClientRect().top < 115);
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    }
    // Exercise a low tap, then a change of question. Closing its predecessor
    // changes the scroll position even when the new summary was fully visible.
    const questions = p.locator(".sixLensCard summary");
    assert.equal(await questions.count(), 6);
    for (const index of [5, 0, 1, 2, 3, 4, 5]) {
      const question = questions.nth(index);
      await question.evaluate((el) => {
        window.scrollBy({ top: el.getBoundingClientRect().bottom + 10 - innerHeight, behavior: "instant" });
      });
      await question.click();
      await p.waitForFunction((i) => {
        const open = document.querySelectorAll(".sixLensCard details")[i];
        if (!open.open) return false;
        const box = open.getBoundingClientRect();
        const head = document.querySelector(".siteHeader").getBoundingClientRect();
        const art = document.querySelector(".lensStreet").getBoundingClientRect();
        const start = art.right > box.left ? Math.max(head.bottom, art.bottom) : head.bottom;
        return box.top >= start - 1 && box.bottom <= innerHeight + 1;
      }, index);
    }
    console.log("Six questions and answers in view", width);
    await p.close();
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
