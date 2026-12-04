// РЕД.108 — why does ONE source row still split under container-only avoid?
// Dump that row's box tree at print width, with the carrier applied.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const CSS = readFileSync("/tmp/w36/cand/c-avoidonly.css", "utf8");
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 794, height: 1000 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
await page.waitForTimeout(2000);
await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
await page.emulateMedia({ media: "print" });
await page.addStyleTag({ content: CSS });
await page.waitForTimeout(400);
const info = await page.evaluate(() => {
  const rows = [...document.querySelectorAll(".filmSourceList > li")];
  return rows.map((li, i) => {
    const cs = getComputedStyle(li);
    const kids = [...li.children].map((k) => {
      const ks = getComputedStyle(k);
      return { tag: k.tagName, cls: k.className, h: Math.round(k.getBoundingClientRect().height),
               display: ks.display, breakInside: ks.breakInside, cols: ks.gridTemplateColumns };
    });
    return { i, head: li.textContent.slice(0, 40), h: Math.round(li.getBoundingClientRect().height),
             display: cs.display, breakInside: cs.breakInside, cols: cs.gridTemplateColumns,
             rows: cs.gridTemplateRows, kidCount: li.children.length, kids };
  });
});
writeFileSync("/tmp/w36/note.json", JSON.stringify(info, null, 1));
for (const r of info) console.log(`${r.i} h=${r.h} ${r.breakInside} kids=${r.kidCount} rows=${r.rows} :: ${r.head}`);
const note = info.find((r) => r.head.startsWith("редакционная"));
console.log("\nEDITORIAL NOTE ROW:", JSON.stringify(note, null, 1));
await br.close();
