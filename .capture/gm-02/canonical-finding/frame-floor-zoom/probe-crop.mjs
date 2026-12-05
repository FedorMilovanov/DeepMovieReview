import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("/tmp/w41/crops", { recursive: true });
const CASES = [
  ["home", "/", 320, 1022.5, "coverreel"],
  ["living-frame", "/labs/living-frame", 1440, 963.4, "lf-kicker1"],
  ["living-frame", "/labs/living-frame", 1440, 2639.3, "lf-kicker2"],
  ["scene-autopsy", "/labs/scene-autopsy", 1440, 1136.1, "sa-kicker"],
  ["narrative", "/labs/narrative-permission", 1440, 1136.1, "np-kicker"],
  ["observatory", "/labs/relationship-observatory", 1440, 1252.7, "ob-kicker"],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [name, path, width, y, tag] of CASES) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:3230${path}`, { waitUntil: "load" });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details")) d.open = true;
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
    const s = document.createElement("style");
    s.textContent = "*{content-visibility:visible !important;}";
    document.head.appendChild(s);
  });
  await page.waitForTimeout(700);
  await page.evaluate((yy) => window.scrollTo(0, Math.max(0, yy - 300)), y);
  await page.waitForTimeout(400);
  const sy = await page.evaluate(() => window.scrollY);
  await page.screenshot({ path: `/tmp/w41/crops/${tag}.png`,
    clip: { x: 0, y: Math.max(0, y - sy - 70), width: Math.min(width, 900), height: 190 } });
  // also report the ink bands via canvas metrics
  const info = await page.evaluate((yy) => {
    const near = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = (n.textContent || "").trim(); if (!t) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        const by = b.y + window.scrollY;
        if (Math.abs(by - yy) < 40 && b.width > 2) {
          const cs = getComputedStyle(n.parentElement);
          near.push({ tag: n.parentElement.tagName, cls: String(n.parentElement.className||"").slice(0,30),
                      text: t.slice(0, 34), y: +by.toFixed(1), h: +b.height.toFixed(1),
                      fontSize: cs.fontSize, lineHeight: cs.lineHeight, fontFamily: cs.fontFamily.slice(0,26),
                      marginTop: cs.marginTop, marginBottom: cs.marginBottom });
          break;
        }
      }
    }
    return near;
  }, y);
  console.log(`--- ${tag} (${name}@${width}) ---`);
  for (const i of info) console.log("   " + JSON.stringify(i));
  await page.close();
}
await br.close();
