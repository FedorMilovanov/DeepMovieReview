// W38 — the screen half of the same defect. The guard in responsive.css sits
// inside `@media (max-width:720px)`, but the checksum needs ~555px of column and
// the provenance column is narrower than that well above 720px. Does the page
// itself scroll sideways, and is any text actually clipped?
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const HASH = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const width of [360, 390, 600, 720, 721, 768, 820, 900, 1000, 1024, 1100, 1280, 1440]) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(300);
  const r = await page.evaluate(({ HASH, width }) => {
    const de = document.documentElement;
    const el = [...document.querySelectorAll("p")].find((e) => e.textContent.includes(HASH));
    const li = el.closest("li");
    const shell = document.querySelector(".appShell");
    const cs = getComputedStyle(el);
    // does any ancestor clip the spill?
    const clippers = [];
    for (let n = el.parentElement; n && n !== de; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.overflowX !== "visible") {
        clippers.push({ tag: n.tagName, cls: String(n.className || "").slice(0, 40),
                        overflowX: s.overflowX, clientW: n.clientWidth, scrollW: n.scrollWidth });
      }
    }
    // the token's own rendered rect
    let tokenRight = null, tokenLines = null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const nd = walker.currentNode;
      const k = (nd.textContent || "").indexOf(HASH);
      if (k >= 0) {
        const rg = document.createRange();
        rg.setStart(nd, k); rg.setEnd(nd, k + HASH.length);
        const rects = [...rg.getClientRects()];
        tokenLines = rects.length;
        tokenRight = Math.round(Math.max(...rects.map((x) => x.right)) * 10) / 10;
        break;
      }
    }
    return {
      width,
      docScrollW: de.scrollWidth, docClientW: de.clientWidth,
      pageSpill: de.scrollWidth - de.clientWidth,
      bodySpill: document.body.scrollWidth - de.clientWidth,
      shellOverflowX: shell ? getComputedStyle(shell).overflowX : null,
      wrap: cs.overflowWrap,
      pClientW: el.clientWidth, pScrollW: el.scrollWidth,
      liCols: getComputedStyle(li).gridTemplateColumns,
      tokenLines, tokenRight,
      viewportRight: window.innerWidth,
      clippers,
    };
  }, { HASH, width });
  out.push(r);
  console.log(`${String(width).padStart(4)}  pageSpill=${String(r.pageSpill).padStart(3)}  wrap=${r.wrap.padEnd(8)} p=${r.pScrollW}/${r.pClientW}  tokenLines=${r.tokenLines} tokenRight=${r.tokenRight} vw=${r.viewportRight}  clippers=${r.clippers.length}`);
  await page.close();
}
writeFileSync("/tmp/w38/screen.json", JSON.stringify(out, null, 1));
await br.close();
