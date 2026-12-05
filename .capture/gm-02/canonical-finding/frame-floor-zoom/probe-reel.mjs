import { chromium } from "playwright-core";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const width of [320, 360, 390, 480, 640, 768, 1024, 1440]) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3230/", { waitUntil: "load" });
  await page.waitForTimeout(1600);
  const r = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".coverReelLink")];
    return cards.map((c) => {
      const b = c.getBoundingClientRect();
      const cs = getComputedStyle(c);
      return { tag: c.tagName, w: +b.width.toFixed(2), h: +b.height.toFixed(2),
               ar: cs.aspectRatio, minH: cs.minHeight, scrollH: c.scrollHeight, clientH: c.clientHeight };
    });
  });
  const hs = r.map((x) => x.h);
  console.log(`${String(width).padStart(5)} cards=${r.length} heights=${JSON.stringify(hs)} minH=${r[0]?.minH} ar=${r[0]?.ar}`);
  await page.close();
}
await br.close();
