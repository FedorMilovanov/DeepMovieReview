// Gradient backdrops and layered artwork leave axe with unresolved text.
// Measure those ranges on the rendered page, including the pressed + hover
// state that can make a selected reply illegible after a touch.
import { chromium } from "playwright-core";
import axe from "axe-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { renderedContrast } from "../lib/rendered-contrast.mjs";
const out = resolve(process.argv[2] || ".audit-build/movie", "contrast");
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--disable-gpu", "--disable-webgl"],
});
const failures = [];
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [320, 568],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    await p.goto(base + "/films/the-truman-show/watch");
    await p.waitForSelector(".hall[data-ready=true]");
    await p.evaluate(axe.source);
    await p.locator(".mast .menu").click();
    await p.locator(".contents .all").first().click();
    await p.locator(".gate .forward").click();
    await p.waitForSelector("dialog", { state: "detached" });
    for (const [scene, look] of [
      [0, 0],
      [1, 1],
      [2, 1],
      [3, 0],
      [4, 0],
      [5, 0],
      [6, 1],
      [7, 0],
      [8, 0],
      [9, 0],
    ]) {
      if (scene) {
        await p.locator(".mast .menu").click();
        await p.locator(".contents button").nth(scene).click();
      }
      if (look) await p.locator(".script .look").nth(look).click();
      if (scene === 6) {
        const choice = p.locator(".answers button").last();
        await choice.click();
        await choice.hover();
        assert.equal(await choice.getAttribute("aria-pressed"), "true");
      }
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll(".hall img")].map((el) => el.decode()));
      });
      const nodes = await p.evaluate(async () => {
        const r = await window.axe.run({ runOnly: ["color-contrast"] });
        return [...r.incomplete, ...r.violations]
          .flatMap((f) => f.nodes)
          .map((n) => ({ target: n.target }));
      });
      if (scene === 6) nodes.push({ target: [".answers [aria-pressed=true]"] });
      if (!nodes.length) continue;
      const id = width + "-" + scene;
      const result = await renderedContrast(p, nodes, out, id);
      const failuresInView = result.ranges
        .filter((r) => !r.pass)
        .map(({ id, minimum, threshold, issues }) => ({ id, minimum, threshold, issues }));
      if (!result.pass) failures.push({ id, failuresInView, missing: result.missing });
      console.log(id, result.pass ? "OK" : "FAIL", result.ranges.length);
    }
    await p.close();
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
