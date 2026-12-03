// W31: collect the text of TAIL labels — small uppercase meta that closes a
// finished card/CTA. Those are not headings: when one ends a page the block it
// belongs to is already complete, so it is not a stranded heading.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const PORT = process.argv[2] || "3247";
const ROUTES = [["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["methodology", "/methodology"], ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"]];

const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = {};
for (const [name, path] of ROUTES) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 } });
  const r = await page.goto("http://127.0.0.1:" + PORT + path, { waitUntil: "load" });
  if (!r || r.status() >= 400) { out[name] = []; await page.close(); continue; }
  await page.waitForTimeout(1600);
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(300);
  out[name] = await page.evaluate(() => {
    const norm = (s) => s.toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, "");
    const HEAD = /^(SUMMARY|H1|H2|H3|H4|H5|H6)$/;
    const res = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.children.length > 3) continue;
      const t = (el.textContent || "").trim();
      if (!t || t.length > 60) continue;
      if (HEAD.test(el.tagName)) continue;
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      const cs = getComputedStyle(el);
      const upper = cs.textTransform === "uppercase" || t === t.toUpperCase();
      if (!upper) continue;
      if (parseFloat(cs.fontSize) > 14) continue;
      const p = el.parentElement;
      if (!p || HEAD.test(p.tagName)) continue;
      if (p.lastElementChild !== el) continue;
      res.push(norm(t));
    }
    return [...new Set(res)];
  });
  await page.close();
}
writeFileSync("/tmp/w31/tails.json", JSON.stringify(out, null, 1));
console.log("tails:", Object.entries(out).map(([k, v]) => k + ":" + v.length).join(" "));
await br.close();
