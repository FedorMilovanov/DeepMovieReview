// W38 — screen A/B for the carrier. The provenance cell spills past the viewport
// between 721px and ~900px and `.appShell{overflow-x:clip}` cuts it with no
// scrollbar, so the tail is unreachable. Measure, per width: does the token's
// right edge stay inside the shell's clip box, and does anything ELSE move?
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3] || "base";
const CSS = process.argv[4] ? readFileSync(process.argv[4], "utf8") : "";
const HASH = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const WIDTHS = [360, 390, 600, 720, 721, 768, 820, 900, 1024, 1440];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [route, path] of ROUTES) {
  for (const width of WIDTHS) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(1900);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      document.querySelectorAll("img[loading=lazy]").forEach((i) => i.loading = "eager");
      const st = document.createElement("style");
      st.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}";
      document.head.append(st);
    });
    if (CSS) await page.addStyleTag({ content: CSS });
    await page.waitForTimeout(1100);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(300);
    const r = await page.evaluate(({ route, width, HASH }) => {
      const shell = document.querySelector(".appShell");
      const clipRight = shell.getBoundingClientRect().right;
      // geometry fingerprint of every visible text-bearing element
      const geo = [];
      let spill = 0;
      for (const el of document.querySelectorAll("*")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        if (b.width < 1 || b.height < 1) continue;
        const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (!txt) continue;
        if ([...el.children].some((c) => (c.textContent || "").trim().length > 0)) continue;
        geo.push([el.tagName, Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10,
                  Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10, txt.slice(0, 40)]);
        if (b.right > clipRight + 0.6) spill++;
      }
      let token = null;
      const el = [...document.querySelectorAll("p, strong")].find((e) => e.textContent.includes(HASH) && e.closest("li"));
      if (el) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const nd = walker.currentNode;
          const k = (nd.textContent || "").indexOf(HASH);
          if (k >= 0) {
            const rg = document.createRange();
            rg.setStart(nd, k); rg.setEnd(nd, k + HASH.length);
            const rects = [...rg.getClientRects()];
            token = { lines: rects.length,
                      right: Math.round(Math.max(...rects.map((x) => x.right)) * 10) / 10,
                      wrap: getComputedStyle(el).overflowWrap,
                      over: el.scrollWidth - el.clientWidth };
            break;
          }
        }
      }
      return { route, width, geo, spill, token, clipRight: Math.round(clipRight * 10) / 10,
               docSpill: document.documentElement.scrollWidth - document.documentElement.clientWidth,
               printMQ: matchMedia("print").matches };
    }, { route, width, HASH });
    out.push(r);
    await page.close();
  }
  const mine = out.filter((x) => x.route === route);
  const bad = mine.filter((x) => x.token && x.token.right > x.clipRight + 0.6);
  console.log(`${route.padEnd(14)} widths ${mine.length}  token past clip ${bad.length}  ${bad.map((b) => b.width).join(",")}`);
}
writeFileSync(`/tmp/w38/screen-${TAG}.json`, JSON.stringify(out, null, 1));
await br.close();
