// W41 — evidence shots: the same frame, same lens, same zoom, base vs fixed.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("/tmp/w41/shots", { recursive: true });
const CASES = [[768, 2, 5, "craft"], [1024, 2, 2, "choice"], [768, 3, 5, "craft-z3"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [port, tag] of [[3235, "base"], [3234, "fixed"]]) {
  for (const [width, zoom, lens, name] of CASES) {
    const page = await br.newPage({ viewport: { width, height: 1400 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${port}/labs/six-lenses`, { waitUntil: "load" });
    await page.waitForTimeout(1700);
    await page.evaluate(({ z, lens }) => {
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
      const s = document.createElement("style");
      s.textContent = "*{content-visibility:visible !important;}";
      document.head.appendChild(s);
      document.documentElement.style.fontSize = (16 * z) + "px";
      const tabs = [...document.querySelectorAll('[role="tab"]')];
      if (tabs[lens]) tabs[lens].click();
    }, { z: zoom, lens });
    await page.waitForTimeout(900);
    const box = await page.evaluate(() => {
      const fr = [...document.querySelectorAll("div")].find((d) => /_frame$/.test(String(d.className || "")));
      fr.scrollIntoView({ block: "start" });
      window.scrollBy(0, -20);
      const b = fr.getBoundingClientRect();
      return { x: Math.max(0, b.x), y: Math.max(0, b.y), w: b.width, h: b.height,
               usedH: b.height, scrollH: fr.scrollHeight, minH: getComputedStyle(fr).minHeight };
    });
    await page.waitForTimeout(400);
    const b2 = await page.evaluate(() => {
      const fr = [...document.querySelectorAll("div")].find((d) => /_frame$/.test(String(d.className || "")));
      const b = fr.getBoundingClientRect();
      return { x: Math.max(0, b.x), y: Math.max(0, b.y), w: b.width, h: b.height };
    });
    await page.screenshot({ path: `/tmp/w41/shots/${name}-${tag}.png`,
      clip: { x: b2.x, y: b2.y, width: b2.w, height: Math.min(b2.h, 1400 - b2.y) } });
    console.log(`${name}-${tag}: ${width}@z${zoom} minH=${box.minH} usedH=${box.usedH.toFixed(1)} scrollH=${box.scrollH}`);
    await page.close();
  }
}
await br.close();
