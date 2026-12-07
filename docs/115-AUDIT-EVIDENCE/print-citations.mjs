// What the printed sheet keeps of the essay's citations and of the dossier, and
// what the dossier costs in DOM nodes. No disclosure is opened: printing must
// not change the screen state.
//
//   BASE_URL=http://127.0.0.1:3212 CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/print-citations.mjs
//
// PDF_DIR (default /tmp/print-cand) receives <level>.pdf and summary.json;
// `python3 docs/115-AUDIT-EVIDENCE/print-citations-pdf.py [PDF_DIR]` then
// resolves every named-destination link in those PDFs.
//
// Two traps this script had to learn the hard way:
//   * page.pdf() renders with whatever media is emulated at that moment. With
//     "screen" emulated it prints the screen sheet, appendix rules and all.
//     Print media stays emulated for the PDF.
//   * a citation is not `a[href^="#"]`. The article links to
//     `/films/<slug>?spoilers=<level>#evidence-<id>`, so the fragment has to be
//     read from the URL, not from the attribute prefix.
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
    const fragmentOf = a => {
      const href = a.getAttribute("href") ?? "";
      const hash = href.indexOf("#");
      return hash < 0 ? "" : decodeURIComponent(href.slice(hash + 1));
    };
    const targetOf = a => { const id = fragmentOf(a); return id ? document.getElementById(id) : null; };
    const anchors = [...document.querySelectorAll(".articleShell a[href]")].filter(a => fragmentOf(a));
    const inAppendix = a => appendix.contains(a);
    const toAppendix = anchors.filter(a => { const t = targetOf(a); return t && appendix.contains(t); });
    const toOther = anchors.filter(a => { const t = targetOf(a); return t && !appendix.contains(t); });
    const citations = anchors.filter(a => !inAppendix(a) && fragmentOf(a).startsWith("evidence-"));
    return {
      anchors: anchors.length,
      toAppendix: toAppendix.length,
      distinctAppendixTargets: new Set(toAppendix.map(fragmentOf)).size,
      toOther: toOther.length,
      distinctOtherTargets: new Set(toOther.map(fragmentOf)).size,
      citationsFromArticle: citations.length,
      distinctCitations: new Set(citations.map(fragmentOf)).size,
      citationsTargetInAppendix: citations.filter(a => { const t = targetOf(a); return Boolean(t && appendix.contains(t)); }).length,
      bareHashAnchors: anchors.filter(a => (a.getAttribute("href") ?? "").startsWith("#")).length,
      nodes: document.querySelectorAll("*").length,
      appendixNodes: appendix.querySelectorAll("*").length,
      evidenceMapNodes: document.querySelector(".filmEvidenceMap")?.querySelectorAll("*").length ?? 0,
      appendixOpen: appendix.open,
    };
  });
  await page.emulateMedia({ media: "print" });
  stats.appendixDisplayInPrint = await page.locator(".filmReadingAppendix").evaluate(el => getComputedStyle(el).display);
  // Print media stays emulated for the PDF: page.pdf() renders with whatever
  // media is emulated at that moment.
  await page.pdf({ path: `${pdfDir}/${level}.pdf`, format: "A4", preferCSSPageSize: true, printBackground: false });
  summary[level] = stats;
  await page.close();
}
writeFileSync(`${pdfDir}/summary.json`, JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
await browser.close();
