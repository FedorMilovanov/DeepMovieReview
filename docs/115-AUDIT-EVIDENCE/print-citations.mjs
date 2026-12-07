// What the printed sheet keeps of the essay's citations and of the dossier, and
// what the dossier costs in DOM nodes. No disclosure is opened: printing must
// not change the screen state.
//
//   BASE_URL=http://127.0.0.1:3212 CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/print-citations.mjs
//
// PDF_DIR (default /tmp/print-cand) receives <level>.pdf and summary.json;
// `python3 docs/115-AUDIT-EVIDENCE/print-citations-pdf.py` then resolves every
// named-destination link in those PDFs.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const pdfDir = process.env.PDF_DIR ?? "/tmp/print-cand";
mkdirSync(pdfDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const summary = {};
for (const level of ["none", "minor", "full"]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}/films/the-truman-show?spoilers=${level}`, { waitUntil: "load" });
  const stats = await page.evaluate(() => {
    const appendix = document.querySelector(".filmReadingAppendix");
    const anchors = [...document.querySelectorAll(".articleShell a[href^='#']")];
    const targetOf = a => {
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      return id ? document.getElementById(id) : null;
    };
    const toAppendix = anchors.filter(a => { const t = targetOf(a); return t && appendix.contains(t); });
    const toOther = anchors.filter(a => { const t = targetOf(a); return t && !appendix.contains(t); });
    return {
      anchors: anchors.length,
      toAppendix: toAppendix.length,
      distinctAppendixTargets: new Set(toAppendix.map(a => a.getAttribute("href"))).size,
      toOther: toOther.length,
      distinctOtherTargets: new Set(toOther.map(a => a.getAttribute("href"))).size,
      nodes: document.querySelectorAll("*").length,
      appendixNodes: appendix.querySelectorAll("*").length,
      evidenceMapNodes: document.querySelector(".filmEvidenceMap")?.querySelectorAll("*").length ?? 0,
      appendixOpen: appendix.open,
    };
  });
  await page.emulateMedia({ media: "print" });
  stats.appendixDisplayInPrint = await page.locator(".filmReadingAppendix").evaluate(el => getComputedStyle(el).display);
  await page.emulateMedia({ media: "screen" });
  await page.pdf({ path: `${pdfDir}/${level}.pdf`, format: "A4", preferCSSPageSize: true, printBackground: false });
  summary[level] = stats;
  await page.close();
}
writeFileSync(`${pdfDir}/summary.json`, JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
await browser.close();
