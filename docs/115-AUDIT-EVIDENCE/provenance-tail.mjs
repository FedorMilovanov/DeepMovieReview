// РЕД.110, screen: are the last six characters of the edition checksum reachable?
//
// A/B inside one build. "Before" is the real 34daf42a state above 720px: the
// source cell's `overflow-wrap: anywhere` grant lives inside
// `@media (max-width:720px)`, so overriding it to `normal` above 720px
// reproduces the candidate exactly. "After" is the tree as shipped
// (`src/styles/modules/provenance.css`).
//
//   BASE_URL=http://127.0.0.1:3212 CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/provenance-tail.mjs
//
// SHOT_DIR=<dir> additionally saves provenance-768-before.png and
// provenance-768-after.png (a 768x150 crop above the source cell).
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const shotDir = process.env.SHOT_DIR;
const digest = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const tail = digest.slice(-6);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

const probe = ({ digest, tail }) => {
  const root = document.documentElement;
  // The site scrolls smoothly; a smooth scrollIntoView has not moved yet when
  // the rects are read, so every measurement would be taken off-screen.
  root.style.scrollBehavior = "auto";
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.tagName === "SCRIPT") continue;
    const start = node.textContent.indexOf(digest);
    if (start < 0) continue;
    const cell = node.parentElement.closest(".filmSourceList li > div");
    if (!cell) continue;
    cell.scrollIntoView({ block: "center", behavior: "instant" });
    const range = document.createRange();
    range.setStart(node, start + digest.length - tail.length);
    range.setEnd(node, start + digest.length);
    const rects = [...range.getClientRects()];
    const r = rects.at(-1);
    const x = (r.left + r.right) / 2;
    const y = (r.top + r.bottom) / 2;
    const hit = document.elementFromPoint(x, y);
    const cellRect = cell.getBoundingClientRect();
    out.push({
      wrap: getComputedStyle(cell).overflowWrap,
      left: +r.left.toFixed(1),
      right: +r.right.toFixed(1),
      innerWidth,
      cellRight: +cellRect.right.toFixed(1),
      tailInViewport: r.left >= 0 && r.right <= innerWidth,
      tailInCell: r.right <= cellRect.right + 0.5,
      tailHit: hit ? cell.contains(hit) : false,
      hit: hit ? `${hit.tagName}.${hit.className}` : null,
    });
  }
  scrollTo({ top: 0, left: 0, behavior: "instant" });
  return out;
};

const crop = async (page, file) => {
  if (!shotDir) return;
  const cell = page.locator(".filmSourceList li > div").filter({ hasText: digest }).first();
  await cell.scrollIntoViewIfNeeded();
  const box = await cell.boundingBox();
  await page.screenshot({ path: `${shotDir}/${file}`, clip: { x: 0, y: Math.max(0, box.y - 20), width: 768, height: 150 } });
};

if (shotDir) mkdirSync(shotDir, { recursive: true });
const show = t => `${t.wrap} tail x ${t.left}–${t.right} (viewport ${t.innerWidth}, cell right ${t.cellRight}) inViewport ${t.tailInViewport} inCell ${t.tailInCell} hit ${t.tailHit} ${t.hit ?? "null"}`;
for (const width of [721, 768, 820, 900, 901, 1024]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "load" });
  await page.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
  await page.waitForTimeout(200);
  const after = await page.evaluate(probe, { digest, tail });
  if (width === 768) await crop(page, "provenance-768-after.png");
  const style = await page.addStyleTag({ content: ".filmSourceList li > div { overflow-wrap: normal !important; }" });
  await page.waitForTimeout(100);
  const before = await page.evaluate(probe, { digest, tail });
  if (width === 768) await crop(page, "provenance-768-before.png");
  await style.evaluate(el => el.remove());
  console.log(`${width}px\n  before: ${before.map(show).join(" | ")}\n  after:  ${after.map(show).join(" | ")}`);
  await page.close();
}
await browser.close();
