// РЕД.108 probe: does a record survive the sheet boundary?
// usage: node w36-records.mjs PORT TAG
// A record is one unit of meaning: a bibliography entry, an evidence card, a
// fact, a timeline step, a captioned figure. The DOM says where each record
// starts and ends; the PDF says which sheet each end landed on. Keys are compared
// with ALL whitespace removed — letter spacing makes get_text() insert spaces
// between glyphs (the W35 lesson).
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w36"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"], ["home", "/"],
  ["films", "/films"], ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
// CSS-module class names are hashed and lower-cased, so the family test is a
// case-insensitive match on the class attribute rather than a fixed selector list.
const SELECTOR = "li,figure,blockquote,dl > div,dd,tr,[class]";
const FAMILY = /card|entry|item|record|fact|lens|claim|plate|step|row|myth|verdict|correction/i;
const [port, tag] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [name, path] of ROUTES) {
  const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  const res = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(500);
  const records = await page.evaluate(({ SELECTOR, FAMILY }) => {
    const family = new RegExp(FAMILY, "i");
    const norm = (s) => s.replace(/\s+/g, "").toLowerCase();
    const chain = (el) => {
      const out = [];
      for (let n = el; n && n !== document.body && out.length < 4; n = n.parentElement) {
        out.push(n.tagName.toLowerCase() + (typeof n.className === "string" && n.className.trim() ? "." + n.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
      }
      return out.join(" < ");
    };
    // РЕД.106 prints citation addresses with ::after. They are ink on the sheet
    // but absent from textContent, so a record holding a link never matched the
    // PDF. The walker puts generated content back where it is painted.
    const unquote = (v) => {
      if (!v || v === "none" || v === "normal") return "";
      return v.replace(/^"|"$/g, "").replace(/\\"/g, '"');
    };
    const textOf = (el) => {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") return "";
      let out = unquote(getComputedStyle(el, "::before").content);
      for (const n of el.childNodes) {
        if (n.nodeType === 3) out += n.nodeValue;
        else if (n.nodeType === 1) out += textOf(n);
      }
      return out + unquote(getComputedStyle(el, "::after").content);
    };
    const out = [];
    const seen = new Set();
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (seen.has(el)) continue;
      seen.add(el);
      const structural = /^(LI|FIGURE|BLOCKQUOTE|DD|TR)$/.test(el.tagName) || el.matches("dl > div");
      if (!structural && !family.test(el.getAttribute("class") || "")) continue;
      if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
      if (el.closest(".visuallyHidden")) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 18 || r.width < 40) continue;
      const text = textOf(el).trim();
      if (text.length < 45) continue;
      // A record that contains another record is a group, not a record. Only
      // block-level descendants count: an inline span with a matching class name
      // does not turn its parent into a group (that mistake hid 284 records).
      let group = false;
      for (const kid of el.querySelectorAll(SELECTOR)) {
        const structuralKid = /^(LI|FIGURE|BLOCKQUOTE|DD|TR)$/.test(kid.tagName) || kid.matches("dl > div");
        if (!structuralKid && !family.test(kid.getAttribute("class") || "")) continue;
        const ks = getComputedStyle(kid);
        if (!/^(block|flex|grid|list-item|table|table-row)$/.test(ks.display)) continue;
        if (kid.getBoundingClientRect().height < 18) continue;
        group = true; break;
      }
      if (group) continue;
      const n = norm(text);
      if (n.length < 40) continue;
      const s = getComputedStyle(el);
      out.push({
        chain: chain(el), height: Math.round(r.height), chars: text.length,
        head: n.slice(0, 62), tail: n.slice(-62), full: n,
        breakInside: s.breakInside, display: s.display,
        text: text.replace(/\s+/g, " ").slice(0, 70),
      });
    }
    return out;
  }, { SELECTOR, FAMILY: FAMILY.source });
  await page.pdf({ path: `${OUT}/pdf/${tag}-${name}.pdf`, format: "A4", printBackground: false });
  for (const r of records) all.push({ route: name, status: res.status(), ...r });
  console.log(`${name.padEnd(14)} records ${String(records.length).padStart(3)}  avoid ${records.filter((r) => r.breakInside === "avoid").length}`);
  await page.close();
}
writeFileSync(`${OUT}/records-${tag}.json`, JSON.stringify(all, null, 1));
console.log("TOTAL candidate records:", all.length);
await browser.close();
