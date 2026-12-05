// W40 / РЕД.112 — before/after screenshots of the living frame at 320px.
// Shoots the whole viewport width so the cut is visible against the page edge,
// and crops to the frame plus its caption.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [tag, port] of [["base", process.argv[2] || "3231"], ["fixed", process.argv[3] || "3230"]]) {
  for (const width of [320, 768]) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${port}/labs/living-frame`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
    });
    await page.waitForTimeout(1000);
    const box = await page.evaluate(() => {
      const f = [...document.querySelectorAll("*")].find((e) => /_frame$/.test(String(e.className || "")));
      f.scrollIntoView({ block: "center", behavior: "instant" });
      return null;
    });
    await page.waitForTimeout(700);
    const clip = await page.evaluate((width) => {
      const f = [...document.querySelectorAll("*")].find((e) => /_frame$/.test(String(e.className || "")));
      const b = f.getBoundingClientRect();
      return { x: 0, y: Math.max(0, b.y - 12), width, height: Math.min(b.height + 24, 900 - Math.max(0, b.y - 12)) };
    }, width);
    await page.screenshot({ path: `${OUT}/shot-${tag}-${width}.png`, clip });
    console.log(`${tag} ${width}: shot written (clip y=${clip.y.toFixed(0)} h=${clip.height.toFixed(0)})`);
    await page.close();
  }
}
await br.close();
