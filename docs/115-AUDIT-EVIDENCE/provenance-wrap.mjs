// РЕД.110, screen: what does each provenance cell compute, and where does the
// checksum end, at every width? Run against a server of the tree you want to
// measure: the committed output `provenance-wrap-34daf42a.txt` was taken on the
// candidate head, `provenance-wrap-32934484.txt` on this branch.
//
//   BASE_URL=http://127.0.0.1:3212 CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/provenance-wrap.mjs
import { chromium } from "playwright-core";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const digest = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const widths = [390, 680, 720, 721, 768, 820, 900, 901, 1024, 1280, 1440];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const rows = [];
for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "load" });
  await page.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
  const found = await page.evaluate(digest => {
    const shell = document.querySelector(".appShell").getBoundingClientRect();
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.includes(digest)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()];
      const cell = node.parentElement.closest(".filmMethodMeta > div, .filmSourceList li > div");
      if (!cell) continue;
      const cellRect = cell.getBoundingClientRect();
      out.push({
        cell: cell.matches(".filmSourceList li > div") ? "source" : "method",
        wrap: getComputedStyle(cell).overflowWrap,
        lines: rects.length,
        right: +Math.max(...rects.map(r => r.right)).toFixed(1),
        cellRight: +cellRect.right.toFixed(1),
        cellScrollW: cell.scrollWidth,
        cellClientW: cell.clientWidth,
        shellRight: +shell.right.toFixed(1),
        innerWidth,
        overflowsViewport: Math.max(...rects.map(r => r.right)) > innerWidth,
        overflowsCell: cell.scrollWidth > cell.clientWidth,
      });
    }
    return out;
  }, digest);
  for (const row of found) rows.push({ width, ...row });
  await page.close();
}
await browser.close();
console.log("width cell   wrap      lines right   cellRight scrollW/clientW overflowsViewport overflowsCell");
for (const r of rows) {
  console.log(
    String(r.width).padEnd(5), r.cell.padEnd(6), r.wrap.padEnd(9), String(r.lines).padEnd(5),
    String(r.right).padEnd(7), String(r.cellRight).padEnd(9), `${r.cellScrollW}/${r.cellClientW}`.padEnd(15),
    String(r.overflowsViewport).padEnd(17), r.overflowsCell,
  );
}
console.log(JSON.stringify({ rows: rows.length, clipped: rows.filter(r => r.overflowsViewport).map(r => `${r.width}:${r.cell}`) }));
