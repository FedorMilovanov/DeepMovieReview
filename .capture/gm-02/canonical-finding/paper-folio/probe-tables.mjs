// РЕД.107 probe: a table that continues on the next sheet must still name its columns.
// usage: node w35-tables.mjs PORT TAG
// The DOM says which tables exist and what their header cells say; the PDF says
// which sheets each table's rows landed on. A continuation sheet without the
// header text is a sheet of unlabelled numbers.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w35"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"], ["home", "/"],
  ["films", "/films"], ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const [port, tag] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [name, path] of ROUTES) {
  const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  const res = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  // open every disclosure the paper is supposed to print
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(500);
  const tables = await page.evaluate(() => {
    const chain = (el) => {
      const out = [];
      for (let n = el; n && n !== document.body && out.length < 5; n = n.parentElement) {
        out.push(n.tagName.toLowerCase() + (n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
      }
      return out.join(" < ");
    };
    return [...document.querySelectorAll("table")].map((t, i) => {
      const head = t.querySelector("thead");
      const headCells = head ? [...head.querySelectorAll("th,td")].map((c) => (c.textContent || "").trim().replace(/\s+/g, " ")) : [];
      const rows = [...t.querySelectorAll("tbody tr")];
      const cs = head ? getComputedStyle(head) : null;
      const visible = t.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
      return {
        i, chain: chain(t), visible,
        headDisplay: cs ? cs.display : null,
        headVisibility: cs ? cs.visibility : null,
        headClip: cs ? cs.clip : null,
        headText: headCells.join(" | "),
        headCells,
        rowCount: rows.length,
        rowKeys: rows.map((r) => {
          const c = r.querySelector("th,td");
          if (!c) return "";
          // the first cell stacks several elements; textContent glues them without
          // spaces and the PDF puts a line break between them, so take the first
          // text-bearing child alone
          const lead = c.querySelector("strong,b,span,div,p") || c;
          const own = [...lead.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(" ").trim();
          return (own || lead.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
        }).filter(Boolean),
        tableWidth: Math.round(t.getBoundingClientRect().width),
      };
    });
  });
  await page.pdf({ path: `${OUT}/pdf/${tag}-${name}.pdf`, format: "A4", printBackground: false, preferCSSPageSize: false });
  for (const t of tables) all.push({ route: name, status: res.status(), ...t });
  const wide = tables.filter((t) => t.visible && t.rowCount > 3);
  console.log(`${name.padEnd(14)} tables ${String(tables.length).padStart(2)}  visible ${tables.filter((t) => t.visible).length}  with rows>3 ${wide.length}  heads ${wide.map((t) => t.headDisplay).join(",")}`);
  await page.close();
}
writeFileSync(`${OUT}/tables-${tag}.json`, JSON.stringify(all, null, 1));
console.log("TOTAL tables in the print DOM:", all.length, " visible:", all.filter((t) => t.visible).length);
await browser.close();
