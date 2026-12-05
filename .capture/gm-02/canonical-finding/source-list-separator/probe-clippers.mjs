// W39 — the print sheet has no scrollbar.
//
// Every earlier census deliberately SKIPPED elements whose overflow-x was not
// `visible` ("ignore scroll containers"). On screen that is right: the reader can
// drag. On paper it is exactly wrong — a scroll container clips its content and
// the sheet offers no way to reach it. This census looks ONLY at those skipped
// elements, under print media, and asks: does the box hide ink the DOM owes?
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w39"; mkdirSync(OUT, { recursive: true });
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
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  // the faithful paper box: MQ at 794, content 680 (proved in РЕД.110)
  await page.addStyleTag({ content: "html { width: 680px !important; }" });
  await page.waitForTimeout(1600);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
  const rows = await page.evaluate((route) => {
    const out = [];
    const chainOf = (el) => {
      const parts = [];
      let n = el;
      for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) {
        const cls = (typeof n.className === "string" ? n.className : "").trim().split(/\s+/).filter(Boolean);
        parts.push(n.tagName.toLowerCase() + (cls.length ? "." + cls[0] : ""));
      }
      return parts.join(" < ");
    };
    for (const el of document.querySelectorAll("*")) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const cs = getComputedStyle(el);
      const clipX = cs.overflowX !== "visible";
      const clipY = cs.overflowY !== "visible";
      if (!clipX && !clipY) continue;
      const overX = el.scrollWidth - el.clientWidth;
      const overY = el.scrollHeight - el.clientHeight;
      if (overX <= 2 && overY <= 2) continue;
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt) continue;
      out.push({
        route, tag: el.tagName, cls: String(el.className || "").slice(0, 60),
        chain: chainOf(el),
        overflowX: cs.overflowX, overflowY: cs.overflowY,
        overX, overY, clientW: el.clientWidth, scrollW: el.scrollWidth,
        clientH: el.clientHeight, scrollH: el.scrollHeight,
        textLen: txt.length, text: txt.slice(0, 90),
      });
    }
    return out;
  }, route);
  all.push(...rows);
  console.log(`${route.padEnd(14)} clipping containers with hidden ink ${rows.length}`);
  await page.close();
}
writeFileSync(`${OUT}/clippers.json`, JSON.stringify(all, null, 1));
console.log("TOTAL", all.length);
await br.close();
