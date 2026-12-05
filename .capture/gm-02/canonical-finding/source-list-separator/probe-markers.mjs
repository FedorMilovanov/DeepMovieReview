// W39 — controls that mean nothing on a sheet of paper.
// A forced-open <details> still paints its disclosure triangle; a numbered list
// may lose its counter; a summary may print a chevron. Measure what the DOM
// actually renders under print media: marker boxes, ::before/::after content,
// list-style, and the counters of ordered lists.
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
const all = { summaries: [], lists: [], pseudos: [] };
for (const [route, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.addStyleTag({ content: "html { width: 680px !important; }" });
  await page.waitForTimeout(1600);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
  const r = await page.evaluate((route) => {
    const out = { summaries: [], lists: [], pseudos: [] };
    const cls = (el) => String(el.className || "").slice(0, 50);
    for (const s of document.querySelectorAll("summary")) {
      if (!s.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const cs = getComputedStyle(s);
      const before = getComputedStyle(s, "::before");
      const after = getComputedStyle(s, "::after");
      const marker = getComputedStyle(s, "::marker");
      out.summaries.push({
        route, cls: cls(s), display: cs.display, listStyle: cs.listStyleType,
        listStyleDisplay: marker.display, markerContent: marker.content,
        beforeContent: before.content, beforeDisplay: before.display,
        afterContent: after.content, afterDisplay: after.display,
        text: s.textContent.replace(/\s+/g, " ").trim().slice(0, 60),
      });
    }
    for (const l of document.querySelectorAll("ol, ul")) {
      if (!l.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const cs = getComputedStyle(l);
      const li = l.querySelector(":scope > li");
      const lcs = li ? getComputedStyle(li) : null;
      const mk = li ? getComputedStyle(li, "::marker") : null;
      out.lists.push({
        route, tag: l.tagName, cls: cls(l), listStyleType: cs.listStyleType,
        listStylePosition: cs.listStylePosition, paddingInlineStart: cs.paddingInlineStart,
        liDisplay: lcs?.display, liListStyle: lcs?.listStyleType,
        markerDisplay: mk?.display, markerContent: mk?.content,
        childCount: l.querySelectorAll(":scope > li").length,
        firstItem: li?.textContent.replace(/\s+/g, " ").trim().slice(0, 50) || "",
      });
    }
    // pseudo-elements that paint a glyph on paper
    for (const el of document.querySelectorAll("*")) {
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      for (const pe of ["::before", "::after"]) {
        const cs = getComputedStyle(el, pe);
        const c = cs.content;
        if (!c || c === "none" || c === "normal" || c === '""') continue;
        if (/^attr\(/.test(c)) continue;   // РЕД.106 addresses, already governed
        out.pseudos.push({ route, tag: el.tagName, cls: cls(el), pe,
                           content: c.slice(0, 60), display: cs.display,
                           text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) });
      }
    }
    return out;
  }, route);
  all.summaries.push(...r.summaries);
  all.lists.push(...r.lists);
  all.pseudos.push(...r.pseudos);
  console.log(`${route.padEnd(14)} summaries ${r.summaries.length}  lists ${r.lists.length}  pseudos ${r.pseudos.length}`);
  await page.close();
}
writeFileSync(`${OUT}/markers.json`, JSON.stringify(all, null, 1));
await br.close();
