// W39 / РЕД.111 — a source list with zero items still draws its separator.
// `sources-method` projection fails closed: at a low spoiler level every source
// can be filtered out. The <ol class="filmSourceList"> is rendered
// unconditionally, so its border-top plus clamp(2rem,5vw,4rem) top margin print
// a full-width rule with nothing under it.
// Measures, per route and per spoiler level, on screen AND under a faithful
// paper box: item count, the rule's geometry, and the empty gap it opens.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w39"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3225";
const TAG = process.argv[3] || "base";
const EXTRA = process.argv[4] || "";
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
const rows = [];
for (const [route, path] of ROUTES) {
  for (const media of ["screen", "print"]) {
    const page = await br.newPage({ viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2100);
    await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    if (media === "print") {
      await page.emulateMedia({ media: "print" });
      await page.addStyleTag({ content: "html { width: 680px !important; }" });
    }
    if (EXTRA) await page.addStyleTag({ content: EXTRA });
    await page.waitForTimeout(1600);
    await page.evaluate(() => { void document.body.offsetHeight; });
    await page.waitForTimeout(400);
    const r = await page.evaluate(({ route, media }) => {
      const out = [];
      for (const ol of document.querySelectorAll('ol[class*="filmSourceList"]')) {
        const cs = getComputedStyle(ol);
        const b = ol.getBoundingClientRect();
        const sec = ol.closest("section");
        const sb = sec?.getBoundingClientRect();
        // the next painted thing after the list, to prove nothing follows it
        let next = ol.nextElementSibling;
        while (next && next.getBoundingClientRect().height === 0) next = next.nextElementSibling;
        out.push({
          route, media, items: ol.children.length,
          x: +b.x.toFixed(2), y: +b.y.toFixed(2), w: +b.width.toFixed(2), h: +b.height.toFixed(2),
          borderTopWidth: cs.borderTopWidth, borderTopStyle: cs.borderTopStyle,
          borderTopColor: cs.borderTopColor, marginTop: cs.marginTop,
          display: cs.display, visibility: cs.visibility,
          sectionBottom: sb ? +sb.bottom.toFixed(2) : null,
          listIsLastInSection: !next,
          trailingGap: sb ? +(sb.bottom - b.bottom).toFixed(2) : null,
          note: sec ? [...sec.querySelectorAll('p[class*="sectionIntro"]')].length : 0,
        });
      }
      return out;
    }, { route, media });
    rows.push(...r);
    await page.close();
  }
  const s = rows.filter((x) => x.route === route && x.media === "screen");
  const p = rows.filter((x) => x.route === route && x.media === "print");
  const f = (a) => a.map((x) => `${x.items}it h${x.h} bt${x.borderTopWidth} mt${x.marginTop} last=${x.listIsLastInSection}`).join(" | ") || "—";
  console.log(`${route.padEnd(14)} screen: ${f(s)}   print: ${f(p)}`);
}
const empty = rows.filter((r) => r.items === 0 && parseFloat(r.borderTopWidth) > 0);
writeFileSync(`${OUT}/emptyrule-${TAG}.json`, JSON.stringify({ tag: TAG, rows, empty }, null, 1));
console.log(`\nEMPTY LISTS WITH A PAINTED RULE: ${empty.length}`);
for (const e of empty) console.log(`  ${e.route.padEnd(12)} ${e.media.padEnd(6)} rule ${e.w}x${e.borderTopWidth} at y=${e.y} marginTop=${e.marginTop} lastInSection=${e.listIsLastInSection}`);
await br.close();
