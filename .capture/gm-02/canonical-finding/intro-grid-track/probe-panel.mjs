import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("/tmp/w42/shots", { recursive: true });
const CASES = [
  ["observatory", "/labs/relationship-observatory", 320, 2, "obs"],
  ["six-lenses", "/labs/six-lenses", 320, 2, "six"],
  ["scene-autopsy", "/labs/scene-autopsy", 320, 2, "sa"],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [port, tag] of [[3239, "base"], [3238, "fixed"]]) {
  for (const [name, path, width, zoom, short] of CASES) {
    const page = await br.newPage({ viewport: { width, height: 1000 }, reducedMotion: "reduce", deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(1700);
    const info = await page.evaluate(async (z) => {
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
      const s = document.createElement("style");
      s.textContent = "*{content-visibility:visible !important;}";
      document.head.appendChild(s);
      document.documentElement.style.fontSize = (16 * z) + "px";
      void document.body.offsetHeight;
      await new Promise((r) => setTimeout(r, 400));
      const intro = [...document.querySelectorAll("header")].find((h) => /_intro$/.test(String(h.className || "")));
      intro.scrollIntoView({ block: "start" });
      window.scrollBy(0, -16);
      await new Promise((r) => setTimeout(r, 300));
      const b = intro.getBoundingClientRect();
      return { y: Math.max(0, b.y), h: b.height, track: getComputedStyle(intro).gridTemplateColumns,
               introW: b.width, docW: document.documentElement.clientWidth };
    }, zoom);
    await page.screenshot({ path: `/tmp/w42/shots/${short}-${tag}.png`,
      clip: { x: 0, y: info.y, width, height: Math.min(info.h + 24, 1000 - info.y) } });
    console.log(`${short}-${tag}: ${width}/z${zoom} track=${info.track} introW=${info.introW.toFixed(1)} docW=${info.docW}`);
    await page.close();
  }
}
await br.close();
