// W41 — structural accessibility census. Objective, DOM-only checks that cause
// real assistive-technology failures and that no visual probe can see:
//   1. duplicate element IDs (IDREF resolution becomes ambiguous)
//   2. aria-labelledby / describedby / controls / owns / activedescendant /
//      errormessage / details / flowto pointing at IDs that do not exist
//   3. interactive content nested inside interactive content
//   4. images with no alt attribute at all (not alt="")
//   5. controls with no accessible name
//   6. heading level skips
// Run with every <details> open and at several spoiler levels, because gating
// removes nodes that IDREFs may still point at.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const LEVELS = ["NONE", "FULL"];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of ROUTES) {
  for (const level of LEVELS) {
    const page = await br.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const url = path.startsWith("/films/") && !path.endsWith("/making") ? `${path}?spoilers=${level}` : path;
    await page.goto(`http://127.0.0.1:${PORT}${url}`, { waitUntil: "load" });
    await page.waitForTimeout(1700);
    await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await page.waitForTimeout(600);
    const r = await page.evaluate(({ route, level }) => {
      const out = { route, level, dupIds: [], brokenRefs: [], nested: [], noAlt: [], noName: [], headingSkips: [] };
      const seen = new Map();
      for (const el of document.querySelectorAll("[id]")) {
        const id = el.id;
        if (!id) continue;
        if (seen.has(id)) out.dupIds.push({ id, first: seen.get(id), second: el.tagName + "." + String(el.className || "").slice(0, 30) });
        else seen.set(id, el.tagName + "." + String(el.className || "").slice(0, 30));
      }
      const REF = ["aria-labelledby", "aria-describedby", "aria-controls", "aria-owns",
                   "aria-activedescendant", "aria-errormessage", "aria-details", "aria-flowto"];
      for (const el of document.querySelectorAll("*")) {
        for (const a of REF) {
          const v = el.getAttribute(a);
          if (!v) continue;
          for (const id of v.trim().split(/\s+/)) {
            if (!id) continue;
            if (!document.getElementById(id)) {
              out.brokenRefs.push({ attr: a, id, tag: el.tagName,
                cls: String(el.className || "").slice(0, 40),
                text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 44),
                visible: el.checkVisibility({ checkVisibilityCSS: true }) });
            }
          }
        }
      }
      const INTERACTIVE = "a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex='-1'])";
      for (const el of document.querySelectorAll(INTERACTIVE)) {
        const p = el.parentElement?.closest(INTERACTIVE);
        if (p) out.nested.push({ inner: el.tagName + "." + String(el.className || "").slice(0, 26),
                                 outer: p.tagName + "." + String(p.className || "").slice(0, 26) });
      }
      for (const img of document.querySelectorAll("img")) {
        if (!img.hasAttribute("alt")) out.noAlt.push({ src: (img.getAttribute("src") || "").slice(0, 60),
                                                       cls: String(img.className || "").slice(0, 30) });
      }
      const name = (el) => {
        const al = el.getAttribute("aria-label");
        if (al && al.trim()) return al.trim();
        const lb = el.getAttribute("aria-labelledby");
        if (lb && lb.trim().split(/\s+/).some((id) => document.getElementById(id)?.textContent?.trim())) return "labelledby";
        if ((el.textContent || "").trim()) return "text";
        const t = el.getAttribute("title");
        if (t && t.trim()) return t;
        if (el.tagName === "INPUT" && el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) return "label";
        if (el.closest("label")) return "wrapping label";
        if (el.tagName === "IMG" && el.getAttribute("alt")?.trim()) return "alt";
        if (el.tagName === "INPUT" && ["submit", "button"].includes(el.type) && el.value) return el.value;
        return "";
      };
      for (const el of document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        if (!name(el)) out.noName.push({ tag: el.tagName, type: el.getAttribute("type") || "",
                                         cls: String(el.className || "").slice(0, 40),
                                         html: el.outerHTML.slice(0, 110) });
      }
      let prev = 0;
      for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
        if (!h.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const n = Number(h.tagName[1]);
        if (prev && n > prev + 1) out.headingSkips.push({ from: prev, to: n,
          text: (h.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50) });
        prev = n;
      }
      return out;
    }, { route, level });
    rows.push(r);
    const n = (k) => r[k].length;
    console.log(`${route.padEnd(14)} ${level.padEnd(5)} dup=${n("dupIds")} brokenRefs=${n("brokenRefs")} nested=${n("nested")} noAlt=${n("noAlt")} noName=${n("noName")} headingSkips=${n("headingSkips")}`);
    await page.close();
  }
}
writeFileSync(`${OUT}/a11y-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const tot = (k) => rows.reduce((a, r) => a + r[k].length, 0);
console.log(`\nTOTALS: dupIds=${tot("dupIds")} brokenRefs=${tot("brokenRefs")} nested=${tot("nested")} noAlt=${tot("noAlt")} noName=${tot("noName")} headingSkips=${tot("headingSkips")}`);
for (const k of ["dupIds", "brokenRefs", "nested", "noAlt", "noName", "headingSkips"]) {
  const hits = rows.flatMap((r) => r[k].map((x) => ({ route: r.route, level: r.level, ...x })));
  if (!hits.length) continue;
  console.log(`\n--- ${k} (${hits.length}) ---`);
  for (const h of hits.slice(0, 12)) console.log("  " + JSON.stringify(h));
}
await br.close();
