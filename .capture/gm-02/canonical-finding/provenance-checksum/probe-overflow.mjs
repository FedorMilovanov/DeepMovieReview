// W38 — census of horizontal overflow: which element's content is wider than its
// box, on screen at several widths and under print media. An element that
// overflows on screen spills over its neighbour; on paper the sheet has no
// neighbour, so the ink is clipped at the page edge and the words are lost.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w38"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3225";
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const CASES = [["screen", 360], ["screen", 390], ["screen", 600], ["screen", 720],
               ["screen", 768], ["screen", 1024], ["screen", 1440], ["print", 680], ["print", 794]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [route, path] of ROUTES) {
  for (const [media, width] of CASES) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(1900);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      document.querySelectorAll("img[loading=lazy]").forEach((i) => i.loading = "eager");
    });
    await page.emulateMedia({ media });
    await page.waitForTimeout(1100);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(250);
    const rows = await page.evaluate(({ route, media, width }) => {
      const out = [];
      for (const el of document.querySelectorAll("*")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const cs = getComputedStyle(el);
        if (cs.overflowX !== "visible" || cs.display === "none") continue;
        const over = el.scrollWidth - el.clientWidth;
        if (over <= 2 || el.clientWidth < 20) continue;
        // ignore scroll containers and elements whose child is intentionally wide
        const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (!txt) continue;
        out.push({ route, media, width, over,
                   tag: el.tagName, cls: String(el.className || "").slice(0, 46),
                   clientW: el.clientWidth, scrollW: el.scrollWidth,
                   overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak,
                   text: txt.slice(0, 70) });
      }
      return out;
    }, { route, media, width });
    all.push(...rows);
    await page.close();
  }
  const mine = all.filter((r) => r.route === route);
  console.log(`${route.padEnd(14)} overflowing elements ${mine.length}`);
}
writeFileSync(`${OUT}/overflow.json`, JSON.stringify(all, null, 1));
console.log("TOTAL", all.length);
await br.close();
