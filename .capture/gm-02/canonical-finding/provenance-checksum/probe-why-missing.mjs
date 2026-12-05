// W38 — for each screen block absent from the sheet, name the ancestor that
// hides it under print media. «Absent» is only a defect if nothing explains it.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const missing = JSON.parse(readFileSync("/tmp/w38/missing.json", "utf8"));
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const route of [...new Set(missing.map((m) => m.route))]) {
  const path = route === "films" ? "/films" : "/films/the-truman-show";
  const page = await br.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2400);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(400);
  const texts = missing.filter((m) => m.route === route).map((m) => m.text);
  const res = await page.evaluate((texts) => {
    const norm = (s) => s.replace(/\s+/g, " ").trim();
    const found = [];
    for (const t of texts) {
      const el = [...document.querySelectorAll("p,h1,h2,h3,h4,a,span,strong,summary,div")]
        .find((e) => norm(e.textContent) === t && ![...e.children].some((c) => (c.textContent || "").trim()));
      if (!el) { found.push({ text: t, status: "not-found-in-dom" }); continue; }
      // walk up and find the first ancestor that is not rendered under print
      let n = el, culprit = null, chain = [];
      while (n && n !== document.documentElement) {
        const cs = getComputedStyle(n);
        const cls = String(n.className || "").slice(0, 44);
        chain.push(`${n.tagName}${cls ? "." + cls.split(/\s+/)[0] : ""}:${cs.display}`);
        if (cs.display === "none" || cs.visibility === "hidden" || cs.contentVisibility === "hidden") {
          culprit = { tag: n.tagName, cls, display: cs.display,
                      visibility: cs.visibility, contentVisibility: cs.contentVisibility };
          break;
        }
        n = n.parentElement;
      }
      found.push({ text: t.slice(0, 70), culprit, chain: chain.slice(0, 6),
                   visible: el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true }) });
    }
    return found;
  }, texts);
  out.push({ route, res });
  await page.close();
}
writeFileSync("/tmp/w38/why-missing.json", JSON.stringify(out, null, 1));
for (const g of out) {
  console.log(`\n=== ${g.route}`);
  for (const r of g.res) {
    const c = r.culprit ? `${r.culprit.tag}.${r.culprit.cls.split(/\s+/)[0]} display=${r.culprit.display}` : "NOTHING HIDES IT";
    console.log(`  ${r.visible ? "vis" : "hid"}  ${c.padEnd(46)} :: ${(r.text || "").slice(0, 56)}`);
  }
}
await br.close();
